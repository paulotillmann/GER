'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  Ban,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  formatAnimalCode,
  getTodayIsoDate,
  mapMovimentacaoError,
} from '@/lib/movimentacoes/validation'
import {
  buildPastureCardGroups,
  filterPastureCardGroups,
  formatPastureDisplayLabel,
  generateTransferIdempotencyKey,
  validateVisualTransferTarget,
  type AnimalRow,
  type ColumnSide,
  type PastoOption,
  type PastureCardGroup,
  type PendingVisualTransfer,
  type RacaOption,
} from '@/lib/movimentacoes/visual'
import {
  executeVisualMovementRpc,
  fetchAnimalsByPasture,
  isUncertainTransportError,
  verifyMovementByIdempotencyKey,
} from '@/lib/movimentacoes/pastureLoader'
import { SearchablePastureCombobox } from '@/components/movimentacoes/SearchablePastureCombobox'
import { VirtualizedAnimalList } from '@/components/movimentacoes/VirtualizedAnimalList'
import { ConfirmTransferModal } from '@/components/movimentacoes/ConfirmTransferModal'

interface MovimentacaoVisualBoardProps {
  pastos: PastoOption[]
  racaMap: Map<string, RacaOption>
  /** Versão de sincronização incrementada quando o usuário clica em "Atualizar" no topo ou conclui movimentação no formulário tradicional */
  syncVersion: number
  onTransferCompleted: (summary: {
    operacaoId?: string
    message: string
  }) => Promise<void> | void
}

interface ColumnState {
  pastoId: string
  animals: AnimalRow[]
  totalCount: number
  motherNumbers: Map<string, number | null>
  motherCodes: Map<string, string | null>
  loading: boolean
  progressLoaded: number
  progressTotal: number
  error: string | null
  elapsedMs: number | null
}

function createInitialColumnState(pastoId: string): ColumnState {
  return {
    pastoId,
    animals: [],
    totalCount: 0,
    motherNumbers: new Map(),
    motherCodes: new Map(),
    loading: Boolean(pastoId),
    progressLoaded: 0,
    progressTotal: 0,
    error: null,
    elapsedMs: null,
  }
}

const SEARCH_DEBOUNCE_MS = 150
const AUTO_SCROLL_EDGE_PX = 56
const AUTO_SCROLL_STEP_PX = 14

export function MovimentacaoVisualBoard({
  pastos,
  racaMap,
  syncVersion,
  onTransferCompleted,
}: MovimentacaoVisualBoardProps) {
  const router = useRouter()

  const activePastos = useMemo(() => pastos.filter((p) => p.ativo), [pastos])

  // Pastos elegíveis: destino somente ativos; origem prioriza ativos (mantém pastos cadastrados para leitura se necessário)
  const originPastos = useMemo(
    () => (activePastos.length > 0 ? activePastos : pastos),
    [activePastos, pastos]
  )
  const destinationPastos = useMemo(() => activePastos, [activePastos])

  const pastoMap = useMemo(() => {
    const map = new Map<string, PastoOption>()
    for (const p of pastos) map.set(p.id, p)
    return map
  }, [pastos])

  const initialLeftId = activePastos[0]?.id ?? pastos[0]?.id ?? ''
  const initialRightId = activePastos[1]?.id ?? ''

  const [leftCol, setLeftCol] = useState<ColumnState>(() =>
    createInitialColumnState(initialLeftId)
  )
  const [rightCol, setRightCol] = useState<ColumnState>(() =>
    createInitialColumnState(initialRightId)
  )

  // Pesquisa independente por coluna (com debounce para grandes volumes)
  const [leftSearchInput, setLeftSearchInput] = useState('')
  const [rightSearchInput, setRightSearchInput] = useState('')
  const [leftSearch, setLeftSearch] = useState('')
  const [rightSearch, setRightSearch] = useState('')

  // Cartões expandidos (para consultar detalhes das crias ao pé)
  const [leftExpandedIds, setLeftExpandedIds] = useState<Set<string>>(
    () => new Set()
  )
  const [rightExpandedIds, setRightExpandedIds] = useState<Set<string>>(
    () => new Set()
  )

  // Estado de Drag and Drop
  const [dragState, setDragState] = useState<{
    group: PastureCardGroup
    sourceSide: ColumnSide
  } | null>(null)
  const [dragOverSide, setDragOverSide] = useState<ColumnSide | null>(null)

  // Aviso inline (ex.: tentativa de mover cria ao pé individualmente)
  const [boardNotice, setBoardNotice] = useState<{
    kind: 'warning' | 'info'
    message: string
  } | null>(null)

  // Modal de confirmação
  const [pendingTransfer, setPendingTransfer] =
    useState<PendingVisualTransfer | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [reconciling, setReconciling] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [inconclusiveState, setInconclusiveState] = useState(false)

  // Refs de controle de concorrência e rolagem independente
  const leftReqSeqRef = useRef(0)
  const rightReqSeqRef = useRef(0)
  const submittingRef = useRef(false)
  const knownMotherNumbersRef = useRef<Map<string, number | null>>(new Map())
  const knownMotherCodesRef = useRef<Map<string, string | null>>(new Map())
  const leftScrollRef = useRef<HTMLDivElement | null>(null)
  const rightScrollRef = useRef<HTMLDivElement | null>(null)

  // Debounce pesquisa esquerda
  useEffect(() => {
    const timer = setTimeout(() => {
      setLeftSearch(leftSearchInput)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [leftSearchInput])

  // Debounce pesquisa direita
  useEffect(() => {
    const timer = setTimeout(() => {
      setRightSearch(rightSearchInput)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [rightSearchInput])

  const fetchColumnFromServer = useCallback(
    async (side: ColumnSide, pastoId: string, requestSeq: number) => {
      const seqRef = side === 'left' ? leftReqSeqRef : rightReqSeqRef
      const setCol = side === 'left' ? setLeftCol : setRightCol

      try {
        const supabase = createClient()
        const result = await fetchAnimalsByPasture(supabase, pastoId, {
          knownMotherNumbers: knownMotherNumbersRef.current,
          knownMotherCodes: knownMotherCodesRef.current,
          isStale: () => seqRef.current !== requestSeq,
          onProgress: (loaded, total) => {
            if (seqRef.current !== requestSeq) return
            setCol((prev) =>
              prev.pastoId === pastoId
                ? { ...prev, progressLoaded: loaded, progressTotal: total }
                : prev
            )
          },
        })

        if (seqRef.current !== requestSeq) return

        // Atualiza cache compartilhado de números e códigos de mães conhecidas
        for (const [maeId, num] of result.motherNumbers.entries()) {
          knownMotherNumbersRef.current.set(maeId, num)
        }
        for (const [maeId, code] of result.motherCodes.entries()) {
          knownMotherCodesRef.current.set(maeId, code)
        }

        setCol({
          pastoId,
          animals: result.animals,
          totalCount: result.totalCount,
          motherNumbers: result.motherNumbers,
          motherCodes: result.motherCodes,
          loading: false,
          progressLoaded: result.animals.length,
          progressTotal: result.totalCount,
          error: null,
          elapsedMs: result.elapsedMs,
        })
      } catch (err) {
        if (seqRef.current !== requestSeq) return
        const errObj = err as { code?: string; message?: string } | null
        if (errObj?.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setCol((prev) => ({
          ...prev,
          loading: false,
          error:
            errObj?.message ||
            'Não foi possível carregar os animais deste pasto. Tente novamente.',
        }))
      }
    },
    [router]
  )

  const loadColumn = useCallback(
    async (side: ColumnSide, pastoId: string) => {
      const seqRef = side === 'left' ? leftReqSeqRef : rightReqSeqRef
      const setCol = side === 'left' ? setLeftCol : setRightCol

      const requestSeq = ++seqRef.current

      if (!pastoId) {
        setCol({
          pastoId: '',
          animals: [],
          totalCount: 0,
          motherNumbers: new Map(),
          motherCodes: new Map(),
          loading: false,
          progressLoaded: 0,
          progressTotal: 0,
          error: null,
          elapsedMs: null,
        })
        return
      }

      setCol((prev) => ({
        ...prev,
        pastoId,
        animals: prev.pastoId === pastoId ? prev.animals : [],
        totalCount: prev.pastoId === pastoId ? prev.totalCount : 0,
        loading: true,
        progressLoaded: 0,
        progressTotal: 0,
        error: null,
      }))

      await fetchColumnFromServer(side, pastoId, requestSeq)
    },
    [fetchColumnFromServer]
  )

  // Carregamento inicial e sincronização externa (ex.: clique em "Atualizar" no cabeçalho ou movimentação pelo modal tradicional)
  const leftPastoIdRef = useRef(leftCol.pastoId)
  const rightPastoIdRef = useRef(rightCol.pastoId)
  useEffect(() => {
    leftPastoIdRef.current = leftCol.pastoId
    rightPastoIdRef.current = rightCol.pastoId
  }, [leftCol.pastoId, rightCol.pastoId])

  useEffect(() => {
    const lId = leftPastoIdRef.current
    const rId = rightPastoIdRef.current
    if (lId) {
      const seq = ++leftReqSeqRef.current
      void fetchColumnFromServer('left', lId, seq)
    }
    if (rId) {
      const seq = ++rightReqSeqRef.current
      void fetchColumnFromServer('right', rId, seq)
    }
  }, [syncVersion, fetchColumnFromServer])

  function handleSelectPasture(side: ColumnSide, nextPastoId: string) {
    setBoardNotice(null)
    if (side === 'left') {
      setLeftSearchInput('')
      setLeftSearch('')
      setLeftExpandedIds(new Set())
      if (leftScrollRef.current) leftScrollRef.current.scrollTop = 0
    } else {
      setRightSearchInput('')
      setRightSearch('')
      setRightExpandedIds(new Set())
      if (rightScrollRef.current) rightScrollRef.current.scrollTop = 0
    }
    void loadColumn(side, nextPastoId)
  }

  function handleSwapPastures() {
    if (!leftCol.pastoId && !rightCol.pastoId) return
    setBoardNotice(null)
    const prevLeft = leftCol
    const prevRight = rightCol
    const prevLeftSearch = leftSearchInput
    const prevRightSearch = rightSearchInput
    const prevLeftExpanded = leftExpandedIds
    const prevRightExpanded = rightExpandedIds

    // Invalida requisições em voo antes da troca
    leftReqSeqRef.current++
    rightReqSeqRef.current++

    setLeftCol(prevRight)
    setRightCol(prevLeft)
    setLeftSearchInput(prevRightSearch)
    setLeftSearch(prevRightSearch)
    setRightSearchInput(prevLeftSearch)
    setRightSearch(prevLeftSearch)
    setLeftExpandedIds(prevRightExpanded)
    setRightExpandedIds(prevLeftExpanded)
  }

  const leftPasture = leftCol.pastoId
    ? (pastoMap.get(leftCol.pastoId) ?? null)
    : null
  const rightPasture = rightCol.pastoId
    ? (pastoMap.get(rightCol.pastoId) ?? null)
    : null

  const samePastureSelected = Boolean(
    leftPasture && rightPasture && leftPasture.id === rightPasture.id
  )

  const canTransferLeftToRight =
    validateVisualTransferTarget({
      sourcePasture: leftPasture,
      targetPasture: rightPasture,
    }) === null

  const canTransferRightToLeft =
    validateVisualTransferTarget({
      sourcePasture: rightPasture,
      targetPasture: leftPasture,
    }) === null

  // Agrupamento de matrizes + crias ao pé e filtros independentes
  const leftGrouped = useMemo(
    () =>
      buildPastureCardGroups(
        leftCol.animals,
        racaMap,
        leftCol.motherNumbers,
        leftCol.motherCodes
      ),
    [leftCol.animals, racaMap, leftCol.motherNumbers, leftCol.motherCodes]
  )

  const rightGrouped = useMemo(
    () =>
      buildPastureCardGroups(
        rightCol.animals,
        racaMap,
        rightCol.motherNumbers,
        rightCol.motherCodes
      ),
    [rightCol.animals, racaMap, rightCol.motherNumbers, rightCol.motherCodes]
  )

  const leftFiltered = useMemo(
    () => filterPastureCardGroups(leftGrouped.groups, leftSearch),
    [leftGrouped.groups, leftSearch]
  )

  const rightFiltered = useMemo(
    () => filterPastureCardGroups(rightGrouped.groups, rightSearch),
    [rightGrouped.groups, rightSearch]
  )

  // Auto-expande temporariamente matrizes cuja cria foi encontrada na pesquisa ativa
  const effectiveLeftExpandedIds = useMemo(() => {
    if (!leftSearch.trim()) return leftExpandedIds
    const merged = new Set(leftExpandedIds)
    for (const item of leftFiltered.items) {
      if (item.matchedCalfIds.length > 0) merged.add(item.group.id)
    }
    return merged
  }, [leftExpandedIds, leftFiltered.items, leftSearch])

  const effectiveRightExpandedIds = useMemo(() => {
    if (!rightSearch.trim()) return rightExpandedIds
    const merged = new Set(rightExpandedIds)
    for (const item of rightFiltered.items) {
      if (item.matchedCalfIds.length > 0) merged.add(item.group.id)
    }
    return merged
  }, [rightExpandedIds, rightFiltered.items, rightSearch])

  const handleToggleExpand = useCallback(
    (side: ColumnSide, animalId: string) => {
      const setter = side === 'left' ? setLeftExpandedIds : setRightExpandedIds
      setter((prev) => {
        const next = new Set(prev)
        if (next.has(animalId)) {
          next.delete(animalId)
        } else {
          next.add(animalId)
        }
        return next
      })
    },
    []
  )

  const handleToggleLeftExpand = useCallback(
    (animalId: string) => handleToggleExpand('left', animalId),
    [handleToggleExpand]
  )

  const handleToggleRightExpand = useCallback(
    (animalId: string) => handleToggleExpand('right', animalId),
    [handleToggleExpand]
  )

  const handleBlockedCalfAttempt = useCallback(
    (calfCode: string, motherOperationalId: string | null) => {
      const calfShort = formatAnimalCode(calfCode)
      const maeMsg = motherOperationalId
        ? `a Matriz ${motherOperationalId}`
        : 'a matriz correspondente'
      setBoardNotice({
        kind: 'warning',
        message: `Crias ao pé não podem ser movimentadas individualmente (${calfShort}). Para transferir esta cria, arraste ou movimente ${maeMsg} — todas as crias ao pé acompanham a mãe automaticamente.`,
      })
    },
    []
  )

  const openConfirmationForTransfer = useCallback(
    (group: PastureCardGroup, sourceSide: ColumnSide) => {
      const targetSide: ColumnSide = sourceSide === 'left' ? 'right' : 'left'
      const sourcePasture = sourceSide === 'left' ? leftPasture : rightPasture
      const targetPasture = targetSide === 'left' ? leftPasture : rightPasture

      const validationErr = validateVisualTransferTarget({
        sourcePasture,
        targetPasture,
        animalCategoria: group.animal.categoria,
      })

      if (validationErr || !sourcePasture || !targetPasture) {
        setBoardNotice({
          kind: 'warning',
          message:
            validationErr ??
            'Selecione dois pastos válidos e diferentes para realizar a movimentação.',
        })
        return
      }

      setBoardNotice(null)
      setModalError(null)
      setInconclusiveState(false)
      setReconciling(false)
      setPendingTransfer({
        group,
        sourceSide,
        targetSide,
        sourcePasture,
        targetPasture,
        idempotencyKey: generateTransferIdempotencyKey(),
        dataMovimentacao: getTodayIsoDate(),
      })
    },
    [leftPasture, rightPasture]
  )

  const handleDragStart = useCallback(
    (
      e: React.DragEvent<HTMLDivElement>,
      group: PastureCardGroup,
      side: ColumnSide
    ) => {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData(
        'application/x-ger-animal',
        JSON.stringify({ animalId: group.id, sourceSide: side })
      )
      e.dataTransfer.setData('text/plain', group.operationalId)
      setDragState({ group, sourceSide: side })
      setDragOverSide(null)
      setBoardNotice(null)
    },
    []
  )

  const handleDragEnd = useCallback(() => {
    setDragState(null)
    setDragOverSide(null)
  }, [])

  function isTargetValidForDrag(targetSide: ColumnSide): boolean {
    if (!dragState) return false
    if (dragState.sourceSide === targetSide) return false
    const sourcePasture =
      dragState.sourceSide === 'left' ? leftPasture : rightPasture
    const targetPasture = targetSide === 'left' ? leftPasture : rightPasture
    return (
      validateVisualTransferTarget({
        sourcePasture,
        targetPasture,
        animalCategoria: dragState.group.animal.categoria,
      }) === null
    )
  }

  function handleColumnDragOver(
    e: React.DragEvent<HTMLElement>,
    targetSide: ColumnSide
  ) {
    if (!dragState) return

    // Rolagem automática ao arrastar próximo às bordas superior/inferior da coluna
    const scrollEl =
      targetSide === 'left' ? leftScrollRef.current : rightScrollRef.current
    if (scrollEl) {
      const rect = scrollEl.getBoundingClientRect()
      if (e.clientY - rect.top < AUTO_SCROLL_EDGE_PX) {
        scrollEl.scrollTop -= AUTO_SCROLL_STEP_PX
      } else if (rect.bottom - e.clientY < AUTO_SCROLL_EDGE_PX) {
        scrollEl.scrollTop += AUTO_SCROLL_STEP_PX
      }
    }

    if (dragState.sourceSide === targetSide) {
      setDragOverSide(null)
      return
    }

    if (isTargetValidForDrag(targetSide)) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      setDragOverSide(targetSide)
    } else {
      e.dataTransfer.dropEffect = 'none'
      setDragOverSide(targetSide)
    }
  }

  function handleColumnDragLeave(
    e: React.DragEvent<HTMLElement>,
    targetSide: ColumnSide
  ) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverSide((prev) => (prev === targetSide ? null : prev))
    }
  }

  function handleColumnDrop(
    e: React.DragEvent<HTMLElement>,
    targetSide: ColumnSide
  ) {
    e.preventDefault()
    setDragOverSide(null)

    let activeGroup = dragState?.group ?? null
    let sourceSide = dragState?.sourceSide ?? null

    // Fallback caso dragState tenha sido limpo ou arraste sintético via dataTransfer em testes
    if (!activeGroup || !sourceSide) {
      const raw = e.dataTransfer.getData('application/x-ger-animal')
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as {
            animalId?: string
            sourceSide?: ColumnSide
          }
          if (parsed.animalId && (parsed.sourceSide === 'left' || parsed.sourceSide === 'right')) {
            sourceSide = parsed.sourceSide
            const sourceGroups =
              sourceSide === 'left' ? leftGrouped.groups : rightGrouped.groups
            activeGroup =
              sourceGroups.find((g) => g.id === parsed.animalId) ?? null
          }
        } catch {
          // ignora payload inválido
        }
      }
    }

    setDragState(null)

    if (!activeGroup || !sourceSide || sourceSide === targetSide) {
      return
    }

    openConfirmationForTransfer(activeGroup, sourceSide)
  }

  async function refreshBothColumnsAndParent(summaryMessage: string, operacaoId?: string) {
    await Promise.all([
      leftCol.pastoId ? loadColumn('left', leftCol.pastoId) : Promise.resolve(),
      rightCol.pastoId
        ? loadColumn('right', rightCol.pastoId)
        : Promise.resolve(),
    ])
    await onTransferCompleted({
      operacaoId,
      message: summaryMessage,
    })
  }

  async function reconcilePendingTransfer(transfer: PendingVisualTransfer) {
    setReconciling(true)
    try {
      const supabase = createClient()
      const check = await verifyMovementByIdempotencyKey(supabase, {
        chaveIdempotencia: transfer.idempotencyKey,
        animalId: transfer.group.animal.id,
        expectedOriginPastureId: transfer.sourcePasture.id,
      })

      if (check.status === 'COMMITTED') {
        const animalLabel =
          transfer.group.animal.categoria === 'MATRIZ'
            ? `Matriz ${transfer.group.operationalId}`
            : transfer.group.operationalId
        const origemLabel = formatPastureDisplayLabel(transfer.sourcePasture)
        const destinoLabel = formatPastureDisplayLabel(transfer.targetPasture)
        const msg =
          check.criasCount > 0
            ? `Movimentação confirmada após reconexão: ${animalLabel} e ${check.criasCount} cria(s) ao pé transferidos de ${origemLabel} para ${destinoLabel} (${check.quantidadeAnimais} animais).`
            : `Movimentação confirmada após reconexão: ${animalLabel} transferido de ${origemLabel} para ${destinoLabel}.`

        setPendingTransfer(null)
        setModalError(null)
        setInconclusiveState(false)
        await refreshBothColumnsAndParent(msg, check.operacaoId)
        return
      }

      if (check.status === 'MOVED_BY_OTHER') {
        const atualPasto = pastoMap.get(check.currentPastoId)
        const atualNome = atualPasto
          ? formatPastureDisplayLabel(atualPasto)
          : 'outro pasto'
        setInconclusiveState(false)
        setModalError(
          `Este animal foi movimentado por outra operação para ${atualNome}. As colunas foram atualizadas com o estado real do servidor.`
        )
        await Promise.all([
          leftCol.pastoId ? loadColumn('left', leftCol.pastoId) : Promise.resolve(),
          rightCol.pastoId ? loadColumn('right', rightCol.pastoId) : Promise.resolve(),
        ])
        return
      }

      if (check.status === 'NOT_COMMITTED') {
        setInconclusiveState(false)
        setModalError(
          'A comunicação falhou e confirmamos no servidor que a movimentação NÃO foi efetivada. Você pode clicar em "Confirmar movimentação" para tentar novamente com segurança.'
        )
        return
      }

      setInconclusiveState(true)
      setModalError(
        `Resposta inconclusiva: ${check.message} Verifique o estado real no servidor antes de tentar novamente para evitar duplicidade.`
      )
    } finally {
      setReconciling(false)
    }
  }

  async function handleConfirmTransfer() {
    if (!pendingTransfer || submittingRef.current || submitting || reconciling) {
      return
    }

    const validationErr = validateVisualTransferTarget({
      sourcePasture: pendingTransfer.sourcePasture,
      targetPasture: pendingTransfer.targetPasture,
      animalCategoria: pendingTransfer.group.animal.categoria,
    })

    if (validationErr) {
      setModalError(validationErr)
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    setModalError(null)

    try {
      const supabase = createClient()
      const { data, error, timedOut } = await executeVisualMovementRpc(
        supabase,
        {
          animalId: pendingTransfer.group.animal.id,
          pastoDestinoId: pendingTransfer.targetPasture.id,
          chaveIdempotencia: pendingTransfer.idempotencyKey,
          dataMovimentacao: pendingTransfer.dataMovimentacao,
          pastoOrigemEsperadoId: pendingTransfer.sourcePasture.id,
        }
      )

      if (error) {
        if (error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }

        if (timedOut || isUncertainTransportError(error)) {
          await reconcilePendingTransfer(pendingTransfer)
          return
        }

        const mapped = mapMovimentacaoError(
          error,
          'Não foi possível concluir a movimentação entre pastos.'
        )
        setModalError(mapped)

        // Se outro operador alterou o pasto do animal em paralelo, reconcilia as colunas imediatamente
        if (
          mapped.toLowerCase().includes('alterado por outra operação') ||
          mapped.toLowerCase().includes('diferente do pasto atual')
        ) {
          await Promise.all([
            leftCol.pastoId
              ? loadColumn('left', leftCol.pastoId)
              : Promise.resolve(),
            rightCol.pastoId
              ? loadColumn('right', rightCol.pastoId)
              : Promise.resolve(),
          ])
        }
        return
      }

      const criasCount =
        data?.crias_acompanhantes_ids?.length ?? pendingTransfer.group.crias.length
      const totalMovidos = data?.quantidade_animais ?? criasCount + 1
      const animalLabel =
        pendingTransfer.group.animal.categoria === 'MATRIZ'
          ? `Matriz ${pendingTransfer.group.operationalId}`
          : pendingTransfer.group.operationalId
      const origemLabel = formatPastureDisplayLabel(pendingTransfer.sourcePasture)
      const destinoLabel = formatPastureDisplayLabel(pendingTransfer.targetPasture)

      const successMessage = data?.idempotente
        ? `Movimentação já processada anteriormente (reenvio protegido): ${animalLabel} mantido em ${destinoLabel}.`
        : criasCount > 0
          ? `Transferência concluída: ${animalLabel} e ${criasCount} cria(s) ao pé movidos atomicamente de ${origemLabel} para ${destinoLabel} (${totalMovidos} históricos individuais gravados).`
          : `Transferência concluída: ${animalLabel} movido individualmente de ${origemLabel} para ${destinoLabel}.`

      setPendingTransfer(null)
      setModalError(null)
      setInconclusiveState(false)

      await refreshBothColumnsAndParent(successMessage, data?.operacao_id)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  function handleCancelModal() {
    if (submitting || reconciling) return
    setPendingTransfer(null)
    setModalError(null)
    setInconclusiveState(false)
  }

  function renderColumn(side: ColumnSide) {
    const isLeft = side === 'left'
    const col = isLeft ? leftCol : rightCol
    const oppositeCol = isLeft ? rightCol : leftCol
    const pasture = isLeft ? leftPasture : rightPasture
    const pastoOptions = isLeft ? originPastos : destinationPastos
    const searchInput = isLeft ? leftSearchInput : rightSearchInput
    const setSearchInput = isLeft ? setLeftSearchInput : setRightSearchInput
    const activeSearch = isLeft ? leftSearch : rightSearch
    const grouped = isLeft ? leftGrouped : rightGrouped
    const filtered = isLeft ? leftFiltered : rightFiltered
    const expandedIds = isLeft
      ? effectiveLeftExpandedIds
      : effectiveRightExpandedIds
    const onToggleExpand = isLeft
      ? handleToggleLeftExpand
      : handleToggleRightExpand
    const canTransferOut = isLeft
      ? canTransferLeftToRight
      : canTransferRightToLeft
    const scrollRef = isLeft ? leftScrollRef : rightScrollRef

    const isDragTarget = dragState !== null && dragState.sourceSide !== side
    const isValidDrop = isDragTarget && isTargetValidForDrag(side)
    const isHoveringTarget = isDragTarget && dragOverSide === side
    const isInvalidHover = isHoveringTarget && !isValidDrop

    const hasSearch = activeSearch.trim().length > 0
    const totalAnimalsInPasture = col.loading
      ? col.totalCount
      : grouped.totalAnimals

    return (
      <section
        data-testid={`pasture-column-${side}`}
        aria-label={isLeft ? 'Pasto de origem' : 'Pasto de destino'}
        onDragOver={(e) => handleColumnDragOver(e, side)}
        onDragLeave={(e) => handleColumnDragLeave(e, side)}
        onDrop={(e) => handleColumnDrop(e, side)}
        className={`flex flex-col overflow-hidden rounded-[20px] border transition-colors ${
          isInvalidHover
            ? 'border-[var(--status-danger)] bg-[var(--status-danger-soft)]'
            : isHoveringTarget && isValidDrop
              ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-ring)]'
              : isDragTarget && isValidDrop
                ? 'border-[rgba(240,122,46,0.45)] bg-[var(--surface-card)]'
                : 'border-[rgba(30,74,61,0.14)] bg-[var(--tile-sand)]'
        }`}
      >
        {/* Cabeçalho fixo da coluna (seletores, contador e pesquisa sempre acessíveis) */}
        <div className="space-y-2 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="eyebrow text-[11px]">
                {isLeft ? 'PASTO DE ORIGEM' : 'PASTO DE DESTINO'}
              </span>
              {pasture && (
                <p className="mt-0.5 truncate text-xs font-semibold text-[var(--ink-secondary)]">
                  {pasture.fazenda} ·{' '}
                  <span className="text-[var(--ink-primary)]">
                    {pasture.nome}
                  </span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Contador total de animais (inclui crias ao pé) */}
              <div
                data-testid={`column-counter-${side}`}
                className="flex items-baseline gap-1.5 rounded-full border border-[rgba(30,74,61,0.12)] bg-[var(--surface-card-pure)] px-3 py-1"
                title="Total de animais no pasto (incluindo matrizes, solteiros e crias ao pé)"
              >
                <span className="font-num text-[22px] text-[var(--ink-primary)]">
                  {totalAnimalsInPasture}
                </span>
                <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  {totalAnimalsInPasture === 1 ? 'animal' : 'animais'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void loadColumn(side, col.pastoId)}
                disabled={!col.pastoId || col.loading}
                aria-label={`Recarregar ${isLeft ? 'pasto de origem' : 'pasto de destino'}`}
                title="Recarregar animais deste pasto"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,74,61,0.14)] bg-white text-[var(--ink-primary)] transition hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${col.loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Searchable Combobox de Pastos */}
          <SearchablePastureCombobox
            id={`visual-pasto-${side}`}
            label={isLeft ? 'Pasto de origem' : 'Pasto de destino'}
            pastos={pastoOptions}
            selectedId={col.pastoId}
            oppositeSelectedId={oppositeCol.pastoId}
            onSelect={(id) => handleSelectPasture(side, id)}
          />

          {/* Campo de pesquisa rápida independente da coluna */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid={`column-search-${side}`}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              disabled={!col.pastoId}
              placeholder="Buscar matriz, ID, mãe, raça, sexo ou cria..."
              aria-label={`Pesquisar animais em ${isLeft ? 'pasto de origem' : 'pasto de destino'}`}
              className="h-9 w-full rounded-full border border-[rgba(30,74,61,0.16)] bg-[var(--surface-card-pure)] pr-8 pl-8.5 text-xs font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('')
                  setLeftSearch((prev) => (isLeft ? '' : prev))
                  setRightSearch((prev) => (!isLeft ? '' : prev))
                }}
                aria-label="Limpar pesquisa da coluna"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Linha compacta de metadados da coluna (cartões, crias agrupadas e resultados de busca) */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-mono-meta text-[var(--ink-muted)]">
              {grouped.groups.length}{' '}
              {grouped.groups.length === 1 ? 'cartão' : 'cartões'}
              {grouped.calvesCount > 0
                ? ` · ${grouped.calvesCount} ${grouped.calvesCount === 1 ? 'cria ao pé agrupada' : 'crias ao pé agrupadas'}`
                : ''}
            </span>

            {hasSearch && (
              <span
                data-testid={`column-search-count-${side}`}
                className="font-mono-meta rounded-full bg-[var(--tile-peach)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--accent-hover)]"
              >
                {filtered.matchedAnimalsCount}{' '}
                {filtered.matchedAnimalsCount === 1
                  ? 'animal encontrado'
                  : 'animais encontrados'}{' '}
                ({filtered.matchedCardsCount}{' '}
                {filtered.matchedCardsCount === 1 ? 'cartão' : 'cartões'})
              </span>
            )}
          </div>
        </div>

        {/* Área de rolagem vertical independente + zona de soltura */}
        <div
          ref={scrollRef}
          data-testid={`column-scroll-${side}`}
          className="relative flex-1 overflow-y-auto p-3"
          style={{ height: '460px', maxHeight: '62vh', minHeight: '360px' }}
        >
          {/* Banner de soltura visível durante o arraste */}
          {isDragTarget && (
            <div
              data-testid={`dropzone-banner-${side}`}
              className={`sticky top-0 z-20 mb-2.5 flex items-center justify-center gap-2 rounded-[14px] border-2 border-dashed px-3 py-2.5 text-xs font-bold transition ${
                isValidDrop
                  ? isHoveringTarget
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-hover)] shadow-sm'
                    : 'border-[rgba(240,122,46,0.55)] bg-[var(--surface-card-pure)] text-[var(--ink-primary)]'
                  : 'border-[var(--status-danger)] bg-[var(--status-danger-soft)] text-[var(--status-danger)]'
              }`}
            >
              {isValidDrop ? (
                <>
                  <ArrowDownToLine
                    className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                    aria-hidden="true"
                  />
                  <span>
                    Solte aqui para mover{' '}
                    {dragState.group.animal.categoria === 'MATRIZ'
                      ? `Matriz ${dragState.group.operationalId}`
                      : dragState.group.operationalId}
                    {dragState.group.crias.length > 0
                      ? ` (+${dragState.group.crias.length} ${dragState.group.crias.length === 1 ? 'cria' : 'crias'})`
                      : ''}{' '}
                    para {pasture?.nome ?? 'este pasto'}
                  </span>
                </>
              ) : (
                <>
                  <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {samePastureSelected
                      ? 'Origem e destino iguais — movimentação bloqueada'
                      : !pasture
                        ? 'Selecione um pasto nesta coluna para receber animais'
                        : 'Pasto inativo — destino inválido'}
                  </span>
                </>
              )}
            </div>
          )}

          {/* Estados da coluna: sem seleção, carregando, erro, vazio ou lista virtualizada */}
          {!col.pastoId ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-[16px] border-2 border-dashed border-[rgba(30,74,61,0.2)] bg-[var(--surface-card)] px-6 text-center">
              <ArrowLeftRight
                className="mb-2 h-6 w-6 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <p className="font-display text-sm font-bold text-[var(--ink-primary)]">
                Selecione {isLeft ? 'o pasto de origem' : 'o pasto de destino'}
              </p>
              <p className="mt-1 max-w-[260px] text-xs text-[var(--ink-secondary)]">
                Escolha um pasto acima para visualizar seus animais e habilitar
                transferências por arraste ou botão.
              </p>
            </div>
          ) : col.loading ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-2 rounded-[16px] bg-[var(--surface-card)] px-6 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
              <p className="text-xs font-bold text-[var(--ink-primary)]">
                Carregando animais de {pasture?.nome ?? 'pasto'}...
              </p>
              {col.progressTotal > 1000 && (
                <div className="w-48 space-y-1">
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((col.progressLoaded / col.progressTotal) * 100))}%`,
                      }}
                    />
                  </div>
                  <p className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                    {col.progressLoaded} / {col.progressTotal} animais
                  </p>
                </div>
              )}
            </div>
          ) : col.error ? (
            <div
              role="alert"
              className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 rounded-[16px] border border-[rgba(180,35,24,0.25)] bg-[var(--status-danger-soft)] px-6 text-center"
            >
              <AlertCircle className="h-6 w-6 text-[var(--status-danger)]" />
              <div>
                <p className="text-xs font-bold text-[var(--status-danger)]">
                  Erro ao carregar animais do pasto
                </p>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  {col.error}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadColumn(side, col.pastoId)}
                className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Tentar novamente</span>
              </button>
            </div>
          ) : filtered.items.length === 0 ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-[16px] border-2 border-dashed border-[rgba(30,74,61,0.22)] bg-[var(--surface-card)] px-6 text-center">
              <p className="font-display text-sm font-bold text-[var(--ink-primary)]">
                {hasSearch
                  ? 'Nenhum animal encontrado na pesquisa'
                  : 'Pasto sem animais no momento'}
              </p>
              <p className="mt-1 max-w-[280px] text-xs text-[var(--ink-secondary)]">
                {hasSearch
                  ? `Nenhum animal ou cria ao pé corresponde a "${activeSearch}".`
                  : 'Você pode arrastar cartões da outra coluna e soltar aqui para transferir animais para este pasto.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <VirtualizedAnimalList
                items={filtered.items}
                side={side}
                racaMap={racaMap}
                expandedIds={expandedIds}
                draggingAnimalId={
                  dragState?.sourceSide === side ? dragState.group.id : null
                }
                canTransfer={canTransferOut}
                onToggleExpand={onToggleExpand}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onQuickTransfer={openConfirmationForTransfer}
                onBlockedCalfAttempt={handleBlockedCalfAttempt}
                scrollContainerRef={scrollRef}
              />

              {/* Área visual discreta de destino (Dropzone estilo Brasa .fdrop__zone) */}
              {!isDragTarget &&
                ((isLeft && canTransferRightToLeft) ||
                  (!isLeft && canTransferLeftToRight)) && (
                  <div className="flex items-center justify-center gap-2 rounded-[14px] border border-dashed border-[rgba(30,74,61,0.24)] bg-[rgba(250,247,242,0.75)] px-3 py-3 text-[11.5px] font-medium text-[var(--ink-muted)]">
                    <ArrowLeftRight
                      className="h-3.5 w-3.5 text-[var(--ink-secondary)]"
                      aria-hidden="true"
                    />
                    <span>Solte o animal aqui</span>
                  </div>
                )}
            </div>
          )}
        </div>
      </section>
    )
  }

  return (
    <div data-testid="movimentacao-visual-board" className="space-y-3.5">
      {/* Cabeçalho compacto da visão visual */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
            Movimentação visual entre pastos
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Selecione os pastos abaixo e arraste cartões em qualquer sentido (ou
            use o botão de seta em cada cartão). Toda transferência exige
            confirmação.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSwapPastures}
          disabled={!leftCol.pastoId && !rightCol.pastoId}
          data-testid="swap-pastures-btn"
          title="Inverter pasto de origem e destino"
          className="btn-outline inline-flex h-9 cursor-pointer items-center gap-2 px-3.5 text-xs"
        >
          <ArrowLeftRight
            className="h-3.5 w-3.5 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <span>Inverter pastos</span>
        </button>
      </div>

      {/* Alerta de bloqueio: mesma origem e destino */}
      {samePastureSelected && (
        <div
          role="alert"
          data-testid="same-pasture-warning"
          className="flex items-center gap-2.5 rounded-[14px] border border-[rgba(240,122,46,0.4)] bg-[var(--tile-butter)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-primary)]"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <span>
            Origem e destino estão apontando para o mesmo pasto (
            <strong>{formatPastureDisplayLabel(leftPasture)}</strong>).
            Movimentações ficam bloqueadas até que pastos diferentes sejam
            selecionados.
          </span>
        </div>
      )}

      {/* Aviso operacional inline (ex.: tentativa de movimentar cria ao pé isoladamente) */}
      {boardNotice && (
        <div
          role={boardNotice.kind === 'warning' ? 'alert' : 'status'}
          data-testid="board-inline-notice"
          className={`flex items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2.5 text-xs font-medium ${
            boardNotice.kind === 'warning'
              ? 'border-[rgba(240,122,46,0.4)] bg-[var(--tile-peach)] text-[var(--ink-primary)]'
              : 'border-[rgba(22,121,78,0.28)] bg-[var(--tile-mint)] text-[var(--status-success)]'
          }`}
        >
          <div className="flex items-center gap-2">
            {boardNotice.kind === 'warning' ? (
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{boardNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBoardNotice(null)}
            aria-label="Fechar aviso"
            className="cursor-pointer rounded-full p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Aviso quando há menos de 2 pastos ativos */}
      {activePastos.length < 2 && (
        <div className="flex items-center gap-2.5 rounded-[14px] border border-[rgba(240,122,46,0.35)] bg-[var(--tile-butter)] px-3.5 py-2.5 text-xs text-[var(--ink-primary)]">
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <span>
            É necessário possuir ao menos dois pastos ativos cadastrados para
            movimentar animais entre colunas.
          </span>
        </div>
      )}

      {/* Grade principal equilibrada em 2 colunas lado a lado */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {renderColumn('left')}
        {renderColumn('right')}
      </div>

      {/* Nota informativa de rodapé (alinhada ao conceito visual da SPEC-07) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--tile-sand)] px-3.5 py-2 text-[11.5px] text-[var(--ink-secondary)]">
        <span>
          As crias ao pé são agrupadas visualmente com suas matrizes e
          acompanham a mãe atomicamente. Os contadores incluem todos os animais.
        </span>
        <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
          Arraste ou use <strong className="text-[var(--ink-primary)]">→ / ←</strong> no cartão · Clique na badge de crias para expandir
        </span>
      </div>

      {/* Modal compacto de confirmação */}
      <ConfirmTransferModal
        pending={pendingTransfer}
        racaMap={racaMap}
        submitting={submitting}
        reconciling={reconciling}
        modalError={modalError}
        inconclusiveState={inconclusiveState}
        onConfirm={() => void handleConfirmTransfer()}
        onVerifyStatus={() => {
          if (pendingTransfer) {
            void reconcilePendingTransfer(pendingTransfer)
          }
        }}
        onCancel={handleCancelModal}
      />
    </div>
  )
}
