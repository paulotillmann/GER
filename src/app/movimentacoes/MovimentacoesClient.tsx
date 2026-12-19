'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Lock,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'
import {
  formatAnimalCode,
  formatCategoriaLabel,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  getTodayIsoDate,
  mapMovimentacaoError,
  matchesAnimalCodeQuery,
  validateMovimentacaoInput,
} from '@/lib/movimentacoes/validation'
import { MovimentacaoVisualBoard } from '@/components/movimentacoes/MovimentacaoVisualBoard'

type MovimentacaoRow = Tables<'movimentacoes'>
type AnimalRow = Tables<'animais'>
type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_movimentacoes']['Returns'][number]
type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_movimentacoes']['Returns'][number]
type OperadorOption =
  Database['public']['Functions']['ger_listar_operadores_seletor_movimentacoes']['Returns'][number]

interface MovimentacoesClientProps {
  initialMovimentacoes: MovimentacaoRow[]
  initialAnimais: AnimalRow[]
  initialPastos: PastoOption[]
  initialRacas: RacaOption[]
  initialOperadores: OperadorOption[]
  initialError?: string | null
}

type ActiveTab = 'visual' | 'animais' | 'historico'
type CategoriaFilter = 'TODAS' | 'MATRIZ' | 'SOLTEIRO' | 'BEZERRO_AO_PE'
type SexoFilter = 'TODOS' | 'F' | 'M'
type VinculoFilter = 'TODOS' | 'PRINCIPAIS' | 'ACOMPANHANTES'
type HistoricoSortField = 'data_movimentacao' | 'created_at'
type SortDirection = 'asc' | 'desc'

type ModalState = { kind: 'transferir'; preselectedAnimalId?: string } | null
type DrawerState =
  | { kind: 'animal'; animalId: string }
  | { kind: 'operacao'; operacaoId: string }
  | null

const PAGE_SIZE = 10

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16)
    const val = char === 'x' ? rand : (rand & 0x3) | 0x8
    return val.toString(16)
  })
}

export function MovimentacoesClient({
  initialMovimentacoes,
  initialAnimais,
  initialPastos,
  initialRacas,
  initialOperadores,
  initialError = null,
}: MovimentacoesClientProps) {
  const router = useRouter()

  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoRow[]>(
    initialMovimentacoes
  )
  const [animais, setAnimais] = useState<AnimalRow[]>(initialAnimais)
  const [pastos, setPastos] = useState<PastoOption[]>(initialPastos)
  const [racas, setRacas] = useState<RacaOption[]>(initialRacas)
  const [operadores, setOperadores] =
    useState<OperadorOption[]>(initialOperadores)

  const [activeTab, setActiveTab] = useState<ActiveTab>('visual')
  const [visualSyncVersion, setVisualSyncVersion] = useState(0)
  const [categoriaFilter, setCategoriaFilter] =
    useState<CategoriaFilter>('TODAS')
  const [sexoFilter, setSexoFilter] = useState<SexoFilter>('TODOS')
  const [pastoAtualFilter, setPastoAtualFilter] = useState<string>('TODOS')

  const [vinculoFilter, setVinculoFilter] = useState<VinculoFilter>('TODOS')
  const [origemFilter, setOrigemFilter] = useState<string>('TODOS')
  const [destinoFilter, setDestinoFilter] = useState<string>('TODOS')
  const [sortField, setSortField] =
    useState<HistoricoSortField>('data_movimentacao')
  const [sortDir, setSortDir] = useState<SortDirection>('desc')

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [drawer, setDrawer] = useState<DrawerState>(null)
  const [copiedId, setCopiedId] = useState(false)

  const [modal, setModal] = useState<ModalState>(null)
  const [formAnimalId, setFormAnimalId] = useState('')
  const [formDestinoId, setFormDestinoId] = useState('')
  const [formIdemKey, setFormIdemKey] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError)
  const [modalError, setModalError] = useState<string | null>(null)

  const pastoMap = useMemo(() => {
    const map = new Map<string, PastoOption>()
    for (const p of pastos) map.set(p.id, p)
    return map
  }, [pastos])

  const racaMap = useMemo(() => {
    const map = new Map<string, RacaOption>()
    for (const r of racas) map.set(r.id, r)
    return map
  }, [racas])

  const operadorMap = useMemo(() => {
    const map = new Map<string, OperadorOption>()
    for (const o of operadores) map.set(o.id, o)
    return map
  }, [operadores])

  const animalMap = useMemo(() => {
    const map = new Map<string, AnimalRow>()
    for (const a of animais) map.set(a.id, a)
    return map
  }, [animais])

  const criasAoPeByMaeId = useMemo(() => {
    const map = new Map<string, AnimalRow[]>()
    for (const a of animais) {
      if (a.categoria === 'BEZERRO_AO_PE' && a.mae_id) {
        const list = map.get(a.mae_id) ?? []
        list.push(a)
        map.set(a.mae_id, list)
      }
    }
    return map
  }, [animais])

  const movimentacoesByAnimalId = useMemo(() => {
    const map = new Map<string, MovimentacaoRow[]>()
    for (const m of movimentacoes) {
      const list = map.get(m.animal_id) ?? []
      list.push(m)
      map.set(m.animal_id, list)
    }
    return map
  }, [movimentacoes])

  const movimentacoesByOperacaoId = useMemo(() => {
    const map = new Map<string, MovimentacaoRow[]>()
    for (const m of movimentacoes) {
      const list = map.get(m.operacao_id) ?? []
      list.push(m)
      map.set(m.operacao_id, list)
    }
    return map
  }, [movimentacoes])

  const activePastos = useMemo(() => pastos.filter((p) => p.ativo), [pastos])

  const eligibleTransferAnimals = useMemo(
    () =>
      animais.filter(
        (a) => a.categoria === 'MATRIZ' || a.categoria === 'SOLTEIRO'
      ),
    [animais]
  )

  const metrics = useMemo(() => {
    const elegiveis = eligibleTransferAnimals.length
    const criasAoPe = animais.filter(
      (a) => a.categoria === 'BEZERRO_AO_PE'
    ).length
    const operacoes = movimentacoes.filter(
      (m) => m.acompanhando_mae_id === null
    ).length
    const totalRegistros = movimentacoes.length
    return { elegiveis, criasAoPe, operacoes, totalRegistros }
  }, [eligibleTransferAnimals, animais, movimentacoes])

  const selectedModalAnimal = useMemo(
    () =>
      formAnimalId
        ? (eligibleTransferAnimals.find((a) => a.id === formAnimalId) ?? null)
        : null,
    [formAnimalId, eligibleTransferAnimals]
  )

  const selectedModalAccompanyingCalves = useMemo(() => {
    if (!selectedModalAnimal || selectedModalAnimal.categoria !== 'MATRIZ') {
      return []
    }
    return criasAoPeByMaeId.get(selectedModalAnimal.id) ?? []
  }, [selectedModalAnimal, criasAoPeByMaeId])

  const availableTargetPastures = useMemo(() => {
    if (!selectedModalAnimal) return activePastos
    return activePastos.filter((p) => p.id !== selectedModalAnimal.pasto_id)
  }, [activePastos, selectedModalAnimal])

  function getPastoNameAndFarm(pastoId: string): {
    nome: string
    fazenda: string
    ativo: boolean
  } | null {
    return pastoMap.get(pastoId) ?? null
  }

  function getPastoFullLabel(pastoId: string): string {
    const p = pastoMap.get(pastoId)
    if (!p) return 'Pasto não localizado'
    return p.ativo
      ? `${p.nome} · ${p.fazenda}`
      : `${p.nome} · ${p.fazenda} (Inativo)`
  }

  function getRacaName(racaId: string): string {
    const r = racaMap.get(racaId)
    if (!r) return 'Raça não localizada'
    return r.ativo ? r.nome : `${r.nome} (Inativa)`
  }

  function getAnimalDisplayTitle(animal: AnimalRow | null | undefined, fallbackId?: string): string {
    if (!animal) {
      return fallbackId ? formatAnimalCode(fallbackId) : 'Animal não localizado'
    }
    if (animal.categoria === 'MATRIZ' && animal.numero_matriz != null) {
      return `Matriz nº ${animal.numero_matriz} · ${formatAnimalCode(animal)}`
    }
    return formatAnimalCode(animal)
  }

  function getMaeLabel(maeId: string | null): string {
    if (!maeId) return 'Sem referência materna'
    const mae = animalMap.get(maeId)
    if (!mae) return formatAnimalCode(maeId)
    return getAnimalDisplayTitle(mae)
  }

  function getOperadorName(operadorId: string): string {
    return operadorMap.get(operadorId)?.nome ?? formatShortEventId(operadorId)
  }

  const filteredAnimais = useMemo(() => {
    const q = search.trim().toLowerCase()
    return animais.filter((a) => {
      if (categoriaFilter !== 'TODAS' && a.categoria !== categoriaFilter) {
        return false
      }
      if (sexoFilter !== 'TODOS' && a.sexo !== sexoFilter) {
        return false
      }
      if (pastoAtualFilter !== 'TODOS' && a.pasto_id !== pastoAtualFilter) {
        return false
      }
      if (!q) return true
      const pastoObj = pastoMap.get(a.pasto_id)
      const pasto = pastoObj
        ? `${pastoObj.nome} · ${pastoObj.fazenda}`.toLowerCase()
        : ''
      const raca = (racaMap.get(a.raca_id)?.nome ?? '').toLowerCase()
      const matrizNum =
        a.numero_matriz != null
          ? `matriz ${a.numero_matriz} nº ${a.numero_matriz} matriz nº ${a.numero_matriz}`
          : ''
      const mae = a.mae_id ? animalMap.get(a.mae_id) : null
      const maeLabel = mae
        ? (mae.categoria === 'MATRIZ' && mae.numero_matriz != null
            ? `matriz nº ${mae.numero_matriz} · ${formatAnimalCode(mae)}`
            : formatAnimalCode(mae)
          ).toLowerCase()
        : ''
      return (
        matchesAnimalCodeQuery(a.codigo_identificacao, q) ||
        matrizNum.includes(q) ||
        pasto.includes(q) ||
        raca.includes(q) ||
        maeLabel.includes(q) ||
        (mae != null && matchesAnimalCodeQuery(mae.codigo_identificacao, q))
      )
    })
  }, [
    animais,
    categoriaFilter,
    sexoFilter,
    pastoAtualFilter,
    search,
    pastoMap,
    racaMap,
    animalMap,
  ])

  const filteredHistorico = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = movimentacoes.filter((m) => {
      if (vinculoFilter === 'PRINCIPAIS' && m.acompanhando_mae_id !== null) {
        return false
      }
      if (vinculoFilter === 'ACOMPANHANTES' && m.acompanhando_mae_id === null) {
        return false
      }
      if (origemFilter !== 'TODOS' && m.pasto_origem_id !== origemFilter) {
        return false
      }
      if (destinoFilter !== 'TODOS' && m.pasto_destino_id !== destinoFilter) {
        return false
      }
      if (!q) return true
      const opShort = formatShortEventId(m.operacao_id).toLowerCase()
      const animal = animalMap.get(m.animal_id)
      const animalLabel = animal
        ? (animal.categoria === 'MATRIZ' && animal.numero_matriz != null
            ? `matriz nº ${animal.numero_matriz} · ${formatAnimalCode(animal)}`
            : formatAnimalCode(animal)
          ).toLowerCase()
        : formatAnimalCode(m.animal_id).toLowerCase()
      const pOrigem = pastoMap.get(m.pasto_origem_id)
      const origemLabel = pOrigem
        ? `${pOrigem.nome} · ${pOrigem.fazenda}`.toLowerCase()
        : ''
      const pDestino = pastoMap.get(m.pasto_destino_id)
      const destinoLabel = pDestino
        ? `${pDestino.nome} · ${pDestino.fazenda}`.toLowerCase()
        : ''
      const opNome = (
        operadorMap.get(m.operador_id)?.nome ??
        formatShortEventId(m.operador_id)
      ).toLowerCase()
      return (
        opShort.includes(q) ||
        m.operacao_id.toLowerCase().includes(q) ||
        animalLabel.includes(q) ||
        (animal != null &&
          matchesAnimalCodeQuery(animal.codigo_identificacao, q)) ||
        origemLabel.includes(q) ||
        destinoLabel.includes(q) ||
        opNome.includes(q) ||
        formatIsoDatePtBr(m.data_movimentacao).includes(q)
      )
    })

    return [...list].sort((a, b) => {
      const aVal = a[sortField] ?? ''
      const bVal = b[sortField] ?? ''
      const cmp =
        sortDir === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal)
      if (cmp !== 0) return cmp
      return b.created_at.localeCompare(a.created_at)
    })
  }, [
    movimentacoes,
    vinculoFilter,
    origemFilter,
    destinoFilter,
    search,
    sortField,
    sortDir,
    animalMap,
    pastoMap,
    operadorMap,
  ])

  const activeListLength =
    activeTab === 'animais' ? filteredAnimais.length : filteredHistorico.length
  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const paginatedAnimais = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredAnimais.slice(start, start + PAGE_SIZE)
  }, [filteredAnimais, safePage])

  const paginatedHistorico = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredHistorico.slice(start, start + PAGE_SIZE)
  }, [filteredHistorico, safePage])

  const selectedDrawerAnimal = useMemo(
    () =>
      drawer?.kind === 'animal'
        ? (animalMap.get(drawer.animalId) ?? null)
        : null,
    [drawer, animalMap]
  )

  const selectedDrawerOperacaoRows = useMemo(() => {
    if (drawer?.kind !== 'operacao') return []
    const rows = movimentacoesByOperacaoId.get(drawer.operacaoId) ?? []
    return [...rows].sort((a, b) => {
      if (a.acompanhando_mae_id === null && b.acompanhando_mae_id !== null) {
        return -1
      }
      if (a.acompanhando_mae_id !== null && b.acompanhando_mae_id === null) {
        return 1
      }
      return a.created_at.localeCompare(b.created_at)
    })
  }, [drawer, movimentacoesByOperacaoId])

  async function reloadData(options?: { syncVisual?: boolean }) {
    const syncVisual = options?.syncVisual ?? true
    setRefreshing(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const [movRes, aniRes, pasRes, racRes, opeRes] = await Promise.all([
        supabase
          .from('movimentacoes')
          .select('*')
          .order('data_movimentacao', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('animais')
          .select('*')
          .order('numero_matriz', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: false }),
        supabase.rpc('ger_listar_pastos_seletor_movimentacoes'),
        supabase.rpc('ger_listar_racas_seletor_movimentacoes'),
        supabase.rpc('ger_listar_operadores_seletor_movimentacoes'),
      ])

      const firstErr =
        movRes.error ??
        aniRes.error ??
        pasRes.error ??
        racRes.error ??
        opeRes.error
      if (firstErr) {
        if (firstErr.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setErrorMsg(firstErr.message)
        return
      }

      setMovimentacoes(movRes.data ?? [])
      setAnimais(aniRes.data ?? [])
      setPastos(pasRes.data ?? [])
      setRacas(racRes.data ?? [])
      setOperadores(opeRes.data ?? [])
      if (syncVisual) {
        setVisualSyncVersion((v) => v + 1)
      }
      router.refresh()
    } finally {
      setRefreshing(false)
    }
  }

  async function handleVisualTransferCompleted(summary: {
    operacaoId?: string
    message: string
  }) {
    setFeedback(summary.message)
    await reloadData({ syncVisual: false })
  }

  function handleTabChange(nextTab: ActiveTab) {
    setActiveTab(nextTab)
    setPage(1)
  }

  function handleToggleSort(field: HistoricoSortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortField(field)
      setSortDir('desc')
    }
    setPage(1)
  }

  function renderSortIcon(field: HistoricoSortField) {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
    )
  }

  async function handleCopyId(id: string) {
    try {
      await navigator.clipboard.writeText(id)
      setCopiedId(true)
      setTimeout(() => setCopiedId(false), 1800)
    } catch {
      setCopiedId(false)
    }
  }

  function openTransferModal(preselectedAnimalId?: string) {
    const initialAnimal =
      preselectedAnimalId ?? eligibleTransferAnimals[0]?.id ?? ''
    const animalObj = eligibleTransferAnimals.find((a) => a.id === initialAnimal)
    const firstTarget = animalObj
      ? (activePastos.find((p) => p.id !== animalObj.pasto_id)?.id ?? '')
      : ''

    setFormAnimalId(initialAnimal)
    setFormDestinoId(firstTarget)
    setFormIdemKey(generateIdempotencyKey())
    setModalError(null)
    setModal({ kind: 'transferir', preselectedAnimalId })
  }

  function handleChangeModalAnimal(nextAnimalId: string) {
    setFormAnimalId(nextAnimalId)
    setModalError(null)
    const nextAnimal = eligibleTransferAnimals.find((a) => a.id === nextAnimalId)
    if (nextAnimal) {
      const nextTarget =
        activePastos.find((p) => p.id !== nextAnimal.pasto_id)?.id ?? ''
      setFormDestinoId(nextTarget)
    } else {
      setFormDestinoId('')
    }
  }

  function closeModal() {
    if (submitting) return
    setModalError(null)
    setModal(null)
  }

  async function handleSubmitMovimentacao(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setModalError(null)

    const targetPasture = pastoMap.get(formDestinoId) ?? null
    const clientErr = validateMovimentacaoInput({
      animalId: formAnimalId,
      categoria: selectedModalAnimal?.categoria,
      pastoOrigemId: selectedModalAnimal?.pasto_id,
      pastoDestinoId: formDestinoId,
      destinoAtivo: targetPasture?.ativo ?? null,
    })

    if (clientErr || !selectedModalAnimal) {
      setModalError(clientErr ?? 'Dados inválidos para movimentação.')
      return
    }

    setSubmitting(true)
    try {
      const supabase = createClient()
      const todayIso = getTodayIsoDate()
      const { data, error } = await supabase.rpc('ger_registrar_movimentacao', {
        p_animal_id: formAnimalId,
        p_pasto_destino_id: formDestinoId,
        p_chave_idempotencia: formIdemKey,
        p_data_movimentacao: todayIso,
        p_pasto_origem_esperado_id: selectedModalAnimal.pasto_id,
      })

      if (error) {
        if (error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setModalError(
          mapMovimentacaoError(
            error,
            'Não foi possível registrar a movimentação entre pastos.'
          )
        )
        return
      }

      const payload =
        data && typeof data === 'object' && !Array.isArray(data)
          ? (data as {
              operacao_id?: string
              quantidade_animais?: number
              crias_acompanhantes_ids?: string[]
              idempotente?: boolean
            })
          : null

      const criasCount = payload?.crias_acompanhantes_ids?.length ?? 0
      const origemNome = getPastoFullLabel(selectedModalAnimal.pasto_id)
      const destinoNome = getPastoFullLabel(formDestinoId)

      setModal(null)
      await reloadData()
      setActiveTab('historico')
      setPage(1)

      if (payload?.operacao_id) {
        setDrawer({ kind: 'operacao', operacaoId: payload.operacao_id })
      }

      setFeedback(
        payload?.idempotente
          ? `Movimentação já processada anteriormente (reenvio protegido): ${getAnimalDisplayTitle(selectedModalAnimal)} mantido em ${destinoNome}.`
          : criasCount > 0
            ? `Transferência concluída: ${getAnimalDisplayTitle(selectedModalAnimal)} e ${criasCount} cria(s) ao pé movidos atomicamente de ${origemNome} para ${destinoNome} (${payload?.quantidade_animais ?? criasCount + 1} históricos gerados).`
            : `Transferência concluída: ${getAnimalDisplayTitle(selectedModalAnimal)} movido individualmente de ${origemNome} para ${destinoNome}.`
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho Tendra */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <p className="eyebrow mb-0.5">
            MOVIMENTAÇÃO ENTRE PASTOS · HISTÓRICO RASTREÁVEL (SPEC-07)
          </p>
          <h1 className="font-display text-[28px] leading-[1.1] font-extrabold text-[var(--ink-primary)] xl:text-[32px]">
            Movimentação entre Pastos
          </h1>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)] xl:text-sm">
            Transfira matrizes e gado solteiro entre pastos preservando o
            histórico individual e movendo automaticamente todas as crias ao pé
            junto à mãe.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void reloadData()}
            disabled={refreshing}
            className="btn-outline inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-xs"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            onClick={() => openTransferModal()}
            disabled={eligibleTransferAnimals.length === 0}
            className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5"
            title={
              eligibleTransferAnimals.length === 0
                ? 'Não há matrizes ou animais solteiros elegíveis para transferência'
                : 'Registrar transferência individual entre pastos'
            }
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>Nova movimentação</span>
          </button>
        </div>
      </section>

      {/* Banners */}
      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[18px] border border-[rgba(22,121,78,0.28)] bg-[var(--tile-mint)] px-4 py-3 text-sm font-medium text-[var(--status-success)]"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer rounded-full p-1 hover:bg-black/5"
            aria-label="Fechar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[18px] border border-[rgba(180,35,24,0.28)] bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="cursor-pointer rounded-full p-1 hover:bg-black/5"
            aria-label="Fechar erro"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPIs */}
      <section className="grid grid-cols-4 gap-4">
        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sky)' }}
        >
          <span className="eyebrow">ANIMAIS ELEGÍVEIS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.elegiveis}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Matrizes e solteiros transferíveis
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-butter)' }}
        >
          <span className="eyebrow">CRIAS ACOMPANHANTES</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.criasAoPe}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Movem somente junto à matriz
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-mint)' }}
        >
          <span className="eyebrow">OPERAÇÕES REGISTRADAS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.operacoes}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Transferências unitárias auditadas
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sand)' }}
        >
          <span className="eyebrow">HISTÓRICOS INDIVIDUAIS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.totalRegistros}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Eventos gravados por animal
          </p>
        </article>
      </section>

      {/* Card Principal Bento */}
      <section className="bento-card space-y-4 p-5">
        {/* Sub-abas */}
        <nav
          aria-label="Sections"
          className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-1"
        >
          <div className="flex shrink-0 items-center gap-5">
            <button
              type="button"
              data-testid="tab-visual"
              onClick={() => handleTabChange('visual')}
              className={`cursor-pointer border-b-2 pb-2 text-sm font-bold whitespace-nowrap transition ${
                activeTab === 'visual'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Movimentação visual entre pastos
            </button>
            <button
              type="button"
              data-testid="tab-animais"
              onClick={() => handleTabChange('animais')}
              className={`cursor-pointer border-b-2 pb-2 text-sm font-bold whitespace-nowrap transition ${
                activeTab === 'animais'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Animais e localização atual ({animais.length})
            </button>
            <button
              type="button"
              data-testid="tab-historico"
              onClick={() => handleTabChange('historico')}
              className={`cursor-pointer border-b-2 pb-2 text-sm font-bold whitespace-nowrap transition ${
                activeTab === 'historico'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Histórico de movimentações ({movimentacoes.length})
            </button>
          </div>

          <span className="font-mono-meta hidden truncate text-[11px] text-[var(--ink-muted)] xl:inline">
            Unitária · Bezerro ao pé acompanha a mãe
          </span>
        </nav>

        {/* ABA 0: Movimentação visual entre pastos (Kanban Drag and Drop) */}
        {activeTab === 'visual' && (
          <MovimentacaoVisualBoard
            pastos={pastos}
            racaMap={racaMap}
            syncVersion={visualSyncVersion}
            onTransferCompleted={handleVisualTransferCompleted}
          />
        )}

        {/* Barra de pesquisa e filtros (abas tabulares existentes) */}
        {activeTab !== 'visual' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
          {activeTab === 'animais' ? (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { value: 'TODAS', label: 'Todas categorias' },
                  { value: 'MATRIZ', label: 'Matrizes' },
                  { value: 'SOLTEIRO', label: 'Solteiros' },
                  { value: 'BEZERRO_AO_PE', label: 'Crias ao pé' },
                ] as const
              ).map((opt) => {
                const active = categoriaFilter === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setCategoriaFilter(opt.value)
                      setPage(1)
                    }}
                    className="inline-flex h-8 cursor-pointer items-center rounded-full px-3 text-xs font-semibold transition"
                    style={
                      active
                        ? {
                            background: 'var(--brasa-verde-pinho)',
                            color: 'var(--brasa-areia-fina)',
                          }
                        : {
                            background: 'var(--surface-subtle)',
                            color: 'var(--ink-secondary)',
                          }
                    }
                  >
                    {opt.label}
                  </button>
                )
              })}

              <select
                aria-label="Filtrar por sexo"
                value={sexoFilter}
                onChange={(e) => {
                  setSexoFilter(e.target.value as SexoFilter)
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODOS">Todos os sexos</option>
                <option value="F">Fêmeas</option>
                <option value="M">Machos</option>
              </select>

              <select
                aria-label="Filtrar por pasto atual"
                value={pastoAtualFilter}
                onChange={(e) => {
                  setPastoAtualFilter(e.target.value)
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODOS">Todos os pastos atuais</option>
                {pastos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.ativo
                      ? `${p.nome} · ${p.fazenda}`
                      : `${p.nome} · ${p.fazenda} (Inativo)`}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { value: 'TODOS', label: 'Todos registros' },
                  { value: 'PRINCIPAIS', label: 'Movimento principal' },
                  { value: 'ACOMPANHANTES', label: 'Crias acompanhantes' },
                ] as const
              ).map((opt) => {
                const active = vinculoFilter === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setVinculoFilter(opt.value)
                      setPage(1)
                    }}
                    className="inline-flex h-8 cursor-pointer items-center rounded-full px-3 text-xs font-semibold transition"
                    style={
                      active
                        ? {
                            background: 'var(--brasa-verde-pinho)',
                            color: 'var(--brasa-areia-fina)',
                          }
                        : {
                            background: 'var(--surface-subtle)',
                            color: 'var(--ink-secondary)',
                          }
                    }
                  >
                    {opt.label}
                  </button>
                )
              })}

              <select
                aria-label="Filtrar por pasto de origem"
                value={origemFilter}
                onChange={(e) => {
                  setOrigemFilter(e.target.value)
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODOS">Todas as origens</option>
                {pastos.map((p) => (
                  <option key={p.id} value={p.id}>
                    De: {p.nome} ({p.fazenda})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por pasto de destino"
                value={destinoFilter}
                onChange={(e) => {
                  setDestinoFilter(e.target.value)
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODOS">Todos os destinos</option>
                {pastos.map((p) => (
                  <option key={p.id} value={p.id}>
                    Para: {p.nome} ({p.fazenda})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Buscar por matriz, ID (#M00001), pasto ou operador..."
              className="h-9 w-full rounded-full border border-[rgba(30,74,61,0.16)] bg-white pr-3.5 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
        </div>
        )}

        {/* ABA 1: Animais e localização atual */}
        {activeTab === 'animais' &&
          (paginatedAnimais.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[rgba(30,74,61,0.2)] bg-[var(--tile-sand)] p-10 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum animal encontrado
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Ajuste os filtros ou a busca para localizar outro animal.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                    <th className="py-3 pr-3">Animal (ID / Matriz)</th>
                    <th className="py-3 pr-3">Categoria / Sexo</th>
                    <th className="py-3 pr-3">Raça</th>
                    <th className="py-3 pr-3">Acompanhamento</th>
                    <th className="py-3 pr-3">Pasto atual</th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(30,74,61,0.08)]">
                  {paginatedAnimais.map((a) => {
                    const pastoInfo = getPastoNameAndFarm(a.pasto_id)
                    const acompanhantes =
                      a.categoria === 'MATRIZ'
                        ? (criasAoPeByMaeId.get(a.id) ?? [])
                        : []
                    const movCount = (movimentacoesByAnimalId.get(a.id) ?? [])
                      .length
                    return (
                      <tr
                        key={a.id}
                        className="hover:bg-[rgba(239,232,220,0.45)]"
                      >
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono-meta text-sm font-bold text-[var(--ink-primary)]">
                              {a.categoria === 'MATRIZ' &&
                              a.numero_matriz != null
                                ? `Matriz nº ${a.numero_matriz}`
                                : formatAnimalCode(a)}
                            </span>
                            <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              {a.categoria === 'MATRIZ' &&
                              a.numero_matriz != null
                                ? `ID ${formatAnimalCode(a)}`
                                : `${formatOrigemLabel(a.origem_cadastro)} · ${movCount} mov.`}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="status-pill"
                              style={
                                a.categoria === 'MATRIZ'
                                  ? {
                                      background: 'var(--tile-mint)',
                                      color: 'var(--status-success)',
                                    }
                                  : a.categoria === 'BEZERRO_AO_PE'
                                    ? {
                                        background: 'var(--tile-butter)',
                                        color: 'var(--accent-hover)',
                                      }
                                    : {
                                        background: 'var(--tile-sand)',
                                        color: 'var(--ink-primary)',
                                      }
                              }
                            >
                              {formatCategoriaLabel(a.categoria)}
                            </span>
                            <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]">
                              {formatSexoLabel(a.sexo)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {getRacaName(a.raca_id)}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          {a.categoria === 'MATRIZ' ? (
                            acompanhantes.length > 0 ? (
                              <span className="font-mono-meta inline-flex items-center rounded-full bg-[var(--tile-peach)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]">
                                Leva {acompanhantes.length} cria(s) ao pé
                              </span>
                            ) : (
                              <span className="text-[var(--ink-secondary)]">
                                Move sozinha (0 ao pé)
                              </span>
                            )
                          ) : a.categoria === 'BEZERRO_AO_PE' ? (
                            <span className="font-mono-meta text-[11px] text-[var(--accent-hover)]">
                              Acompanha {getMaeLabel(a.mae_id)}
                            </span>
                          ) : (
                            <span className="text-[var(--ink-secondary)]">
                              Independente
                              {a.mae_id ? ` · Mãe ${getMaeLabel(a.mae_id)}` : ''}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          {pastoInfo ? (
                            <div className="inline-flex flex-col rounded-[12px] bg-[var(--tile-sand)] px-2.5 py-1 text-[11px] leading-tight">
                              <span className="font-semibold text-[var(--ink-primary)]">
                                {pastoInfo.nome}
                                {!pastoInfo.ativo ? ' (Inativo)' : ''}
                              </span>
                              <span className="text-[10px] text-[var(--ink-secondary)]">
                                {pastoInfo.fazenda}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[var(--ink-muted)]">
                              Pasto não localizado
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {a.categoria === 'BEZERRO_AO_PE' ? (
                              <span
                                className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 text-[11px] font-semibold text-[var(--ink-muted)]"
                                title="Crias ao pé não podem ser movidas isoladamente; movimente a matriz ou registre o desmame antes."
                              >
                                <Lock className="h-3 w-3" />
                                <span>Move com a mãe</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openTransferModal(a.id)}
                                className="btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                              >
                                <ArrowLeftRight className="h-3.5 w-3.5" />
                                <span>Transferir</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setDrawer({ kind: 'animal', animalId: a.id })
                              }
                              className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-2.5 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Ficha</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {/* ABA 2: Histórico de movimentações */}
        {activeTab === 'historico' &&
          (paginatedHistorico.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[rgba(30,74,61,0.2)] bg-[var(--tile-sand)] p-10 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhuma movimentação registrada
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {movimentacoes.length === 0
                  ? 'Quando houver transferências entre pastos, cada animal movido receberá seu registro histórico individual aqui.'
                  : 'Ajuste os filtros ou a busca para localizar outro registro.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                    <th className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('data_movimentacao')}
                        className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-[var(--ink-primary)]"
                      >
                        <span>Data / Operação</span>
                        {renderSortIcon('data_movimentacao')}
                      </button>
                    </th>
                    <th className="py-3 pr-3">Animal</th>
                    <th className="py-3 pr-3">Trajeto (Origem → Destino)</th>
                    <th className="py-3 pr-3">Vínculo</th>
                    <th className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('created_at')}
                        className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-[var(--ink-primary)]"
                      >
                        <span>Operador / Registro</span>
                        {renderSortIcon('created_at')}
                      </button>
                    </th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(30,74,61,0.08)]">
                  {paginatedHistorico.map((m) => {
                    const animal = animalMap.get(m.animal_id) ?? null
                    const mae = m.acompanhando_mae_id
                      ? (animalMap.get(m.acompanhando_mae_id) ?? null)
                      : null
                    return (
                      <tr
                        key={m.id}
                        className="hover:bg-[rgba(239,232,220,0.45)]"
                      >
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                              {formatIsoDatePtBr(m.data_movimentacao)}
                            </span>
                            <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              Op. {formatShortEventId(m.operacao_id)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                              {getAnimalDisplayTitle(animal, m.animal_id)}
                            </span>
                            <span className="text-[11px] text-[var(--ink-secondary)]">
                              {animal
                                ? `${formatCategoriaLabel(animal.categoria)} · ${getRacaName(animal.raca_id)}`
                                : 'Cadastro preservado'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="rounded-[10px] bg-[var(--tile-sand)] px-2 py-0.5 font-medium text-[var(--ink-primary)]">
                              {getPastoFullLabel(m.pasto_origem_id)}
                            </span>
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
                              aria-hidden="true"
                            />
                            <span className="rounded-[10px] bg-[var(--tile-mint)] px-2 py-0.5 font-semibold text-[var(--status-success)]">
                              {getPastoFullLabel(m.pasto_destino_id)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          {m.acompanhando_mae_id ? (
                            <span className="status-pill bg-[var(--tile-butter)] text-[var(--accent-hover)]">
                              Acompanhando {getAnimalDisplayTitle(mae, m.acompanhando_mae_id)}
                            </span>
                          ) : (
                            <span className="status-pill bg-[var(--tile-sky)] text-[var(--ink-primary)]">
                              Principal
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-semibold text-[var(--ink-primary)]">
                              {getOperadorName(m.operador_id)}
                            </span>
                            <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              {formatDateTimePtBr(m.created_at)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setDrawer({
                                kind: 'operacao',
                                operacaoId: m.operacao_id,
                              })
                            }
                            className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Detalhes</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {/* Paginação compartilhada (abas tabulares) */}
        {activeTab !== 'visual' && activeListLength > 0 && (
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
            <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
              Exibindo {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, activeListLength)} de{' '}
              {activeListLength} registro(s)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Anterior</span>
              </button>
              <span className="font-mono-meta px-2 text-xs font-semibold text-[var(--ink-primary)]">
                Página {safePage} de {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs"
              >
                <span>Próxima</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Drawer Lateral Direito — Ficha e Histórico do Animal */}
      {selectedDrawerAnimal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-animal-mov-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[520px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
              <div>
                <p className="eyebrow">LOCALIZAÇÃO E HISTÓRICO · SPEC-07</p>
                <h2
                  id="drawer-animal-mov-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {getAnimalDisplayTitle(selectedDrawerAnimal)}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
                    {formatCategoriaLabel(selectedDrawerAnimal.categoria)}
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                    {formatSexoLabel(selectedDrawerAnimal.sexo)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="rbtn h-9 w-9 shrink-0 cursor-pointer"
                aria-label="Fechar ficha"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="bento-card space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">ID PERMANENTE DO ANIMAL</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyId(formatAnimalCode(selectedDrawerAnimal))
                    }
                    className="btn-outline inline-flex h-7 cursor-pointer items-center gap-1.5 px-2.5 text-xs"
                  >
                    {copiedId ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar ID</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="font-mono-meta text-sm font-bold text-[var(--ink-primary)]">
                  {formatAnimalCode(selectedDrawerAnimal)}
                </p>
              </div>

              <div className="bento-card grid grid-cols-2 gap-4 p-5 text-sm">
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">PASTO ATUAL</span>
                  <p className="mt-1 font-bold text-[var(--ink-primary)]">
                    {getPastoFullLabel(selectedDrawerAnimal.pasto_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">RAÇA</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getRacaName(selectedDrawerAnimal.raca_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">VÍNCULO MATERNO</span>
                  <p className="font-mono-meta mt-1 font-semibold text-[var(--ink-primary)]">
                    {getMaeLabel(selectedDrawerAnimal.mae_id)}
                  </p>
                </div>
              </div>

              {selectedDrawerAnimal.categoria === 'MATRIZ' && (
                <div className="bento-card space-y-2 p-4 text-xs">
                  <span className="eyebrow">CRIAS AO PÉ ACOMPANHANTES</span>
                  {(criasAoPeByMaeId.get(selectedDrawerAnimal.id) ?? []).length ===
                  0 ? (
                    <p className="text-[var(--ink-secondary)]">
                      Nenhuma cria ao pé vinculada no momento. Transferências
                      desta matriz ocorrem individualmente.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 pt-1">
                      {(
                        criasAoPeByMaeId.get(selectedDrawerAnimal.id) ?? []
                      ).map((c) => (
                        <li
                          key={c.id}
                          className="flex items-center justify-between rounded-[12px] bg-[var(--tile-butter)] px-3 py-2"
                        >
                          <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                            {formatAnimalCode(c)} ·{' '}
                            {formatSexoLabel(c.sexo)} ·{' '}
                            {getRacaName(c.raca_id)}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--accent-hover)]">
                            Acompanha a mãe
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="bento-card space-y-3 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">
                    HISTÓRICO DE TRANSFERÊNCIAS (
                    {(movimentacoesByAnimalId.get(selectedDrawerAnimal.id) ?? [])
                      .length}
                    )
                  </span>
                  {selectedDrawerAnimal.categoria !== 'BEZERRO_AO_PE' && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = selectedDrawerAnimal.id
                        setDrawer(null)
                        openTransferModal(targetId)
                      }}
                      className="btn-primary inline-flex h-7 cursor-pointer items-center gap-1 px-3 text-[11px]"
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                      <span>Transferir</span>
                    </button>
                  )}
                </div>

                {(movimentacoesByAnimalId.get(selectedDrawerAnimal.id) ?? [])
                  .length === 0 ? (
                  <p className="text-[var(--ink-secondary)]">
                    Nenhuma movimentação registrada até o momento.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {(
                      movimentacoesByAnimalId.get(selectedDrawerAnimal.id) ?? []
                    ).map((m) => (
                      <li
                        key={m.id}
                        className="rounded-[12px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-sand)] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                            {formatIsoDatePtBr(m.data_movimentacao)} · Op.{' '}
                            {formatShortEventId(m.operacao_id)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDrawer({
                                kind: 'operacao',
                                operacaoId: m.operacao_id,
                              })
                            }
                            className="font-semibold text-[var(--accent-primary)] underline"
                          >
                            Ver operação
                          </button>
                        </div>
                        <p className="mt-1 text-[var(--ink-primary)]">
                          {getPastoFullLabel(m.pasto_origem_id)} →{' '}
                          <strong>
                            {getPastoFullLabel(m.pasto_destino_id)}
                          </strong>
                        </p>
                        <p className="font-mono-meta mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          {m.acompanhando_mae_id
                            ? `Acompanhou ${getMaeLabel(m.acompanhando_mae_id)} · `
                            : 'Movimentação principal · '}
                          Operador: {getOperadorName(m.operador_id)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Drawer Lateral Direito — Detalhes da Operação de Movimentação */}
      {drawer?.kind === 'operacao' && selectedDrawerOperacaoRows.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-operacao-mov-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[540px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            {(() => {
              const principal = selectedDrawerOperacaoRows[0]
              const acompanhantes = selectedDrawerOperacaoRows.slice(1)
              const animalPrincipal = animalMap.get(principal.animal_id) ?? null
              return (
                <>
                  <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
                    <div>
                      <p className="eyebrow">OPERAÇÃO DE TRANSFERÊNCIA · SPEC-07</p>
                      <h2
                        id="drawer-operacao-mov-titulo"
                        className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                      >
                        Operação {formatShortEventId(principal.operacao_id)}
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
                          {selectedDrawerOperacaoRows.length} registro(s)
                          individual(is)
                        </span>
                        <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                          {formatIsoDatePtBr(principal.data_movimentacao)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawer(null)}
                      className="rbtn h-9 w-9 shrink-0 cursor-pointer"
                      aria-label="Fechar detalhes da operação"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto p-6">
                    <div className="bento-card space-y-2 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="eyebrow">ID COMUM DA OPERAÇÃO</span>
                        <button
                          type="button"
                          onClick={() => handleCopyId(principal.operacao_id)}
                          className="btn-outline inline-flex h-7 cursor-pointer items-center gap-1.5 px-2.5 text-xs"
                        >
                          {copiedId ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copiar UUID</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="font-mono-meta text-xs break-all text-[var(--ink-primary)]">
                        {principal.operacao_id}
                      </p>
                    </div>

                    <div className="bento-card grid grid-cols-2 gap-4 p-5 text-sm">
                      <div className="col-span-2">
                        <span className="eyebrow text-[11px]">
                          ANIMAL SELECIONADO (PRINCIPAL)
                        </span>
                        <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                          {getAnimalDisplayTitle(
                            animalPrincipal,
                            principal.animal_id
                          )}{' '}
                          ·{' '}
                          {animalPrincipal
                            ? formatCategoriaLabel(animalPrincipal.categoria)
                            : '—'}
                        </p>
                      </div>
                      <div>
                        <span className="eyebrow text-[11px]">
                          PASTO DE ORIGEM
                        </span>
                        <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                          {getPastoFullLabel(principal.pasto_origem_id)}
                        </p>
                      </div>
                      <div>
                        <span className="eyebrow text-[11px]">
                          PASTO DE DESTINO
                        </span>
                        <p className="mt-1 font-bold text-[var(--status-success)]">
                          {getPastoFullLabel(principal.pasto_destino_id)}
                        </p>
                      </div>
                      <div>
                        <span className="eyebrow text-[11px]">OPERADOR</span>
                        <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                          {getOperadorName(principal.operador_id)}
                        </p>
                      </div>
                      <div>
                        <span className="eyebrow text-[11px]">
                          REGISTRADO EM
                        </span>
                        <p className="font-mono-meta mt-1 text-xs text-[var(--ink-secondary)]">
                          {formatDateTimePtBr(principal.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="bento-card space-y-3 p-4 text-xs">
                      <span className="eyebrow">
                        CRIAS AO PÉ ACOMPANHANTES ({acompanhantes.length})
                      </span>
                      {acompanhantes.length === 0 ? (
                        <p className="text-[var(--ink-secondary)]">
                          Operação unitária sem crias ao pé acompanhantes.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {acompanhantes.map((row) => {
                            const criaObj = animalMap.get(row.animal_id) ?? null
                            return (
                              <li
                                key={row.id}
                                className="flex items-center justify-between rounded-[12px] bg-[var(--tile-butter)] px-3 py-2"
                              >
                                <div>
                                  <p className="font-mono-meta font-bold text-[var(--ink-primary)]">
                                    {getAnimalDisplayTitle(
                                      criaObj,
                                      row.animal_id
                                    )}
                                  </p>
                                  <p className="font-mono-meta text-[11px] text-[var(--ink-secondary)]">
                                    Evento individual {formatShortEventId(row.id)}
                                  </p>
                                </div>
                                <span className="text-[11px] font-semibold text-[var(--status-success)]">
                                  Movida com a mãe
                                </span>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </>
              )
            })()}
          </aside>
        </div>
      )}

      {/* Modal: Nova Movimentação entre Pastos */}
      {modal?.kind === 'transferir' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-mov-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card max-h-[90vh] w-full max-w-[620px] overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <p className="eyebrow">
                  TRANSFERÊNCIA INDIVIDUAL ENTRE PASTOS · SPEC-07
                </p>
                <h2
                  id="modal-mov-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Registrar Movimentação
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rbtn h-9 w-9 shrink-0 cursor-pointer"
                aria-label="Fechar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitMovimentacao}
              className="mt-4 space-y-4"
            >
              {modalError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-[14px] border border-[rgba(180,35,24,0.28)] bg-[var(--status-danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="mov-animal"
                  className="eyebrow mb-1.5 block text-[11px]"
                >
                  Animal a transferir (1 matriz ou 1 solteiro) *
                </label>
                <select
                  id="mov-animal"
                  value={formAnimalId}
                  onChange={(e) => handleChangeModalAnimal(e.target.value)}
                  className="h-11 w-full rounded-[14px] border border-[rgba(30,74,61,0.2)] bg-white px-3.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="">Selecione um animal...</option>
                  {eligibleTransferAnimals.map((a) => (
                    <option key={a.id} value={a.id}>
                      {getAnimalDisplayTitle(a)} ·{' '}
                      {formatCategoriaLabel(a.categoria)} ·{' '}
                      {getRacaName(a.raca_id)} · Atual:{' '}
                      {getPastoFullLabel(a.pasto_id)}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  Bezerros ao pé não podem ser transferidos isoladamente: ao
                  transferir a matriz, todas as crias ao pé acompanham
                  automaticamente.
                </p>
              </div>

              {selectedModalAnimal && (
                <div className="space-y-3 rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-sand)] p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                      {getAnimalDisplayTitle(selectedModalAnimal)} ·{' '}
                      {formatCategoriaLabel(selectedModalAnimal.categoria)} ·{' '}
                      {formatSexoLabel(selectedModalAnimal.sexo)}
                    </span>
                    <span className="font-mono-meta text-[var(--ink-secondary)]">
                      {getRacaName(selectedModalAnimal.raca_id)}
                    </span>
                  </div>
                  <p className="text-[var(--ink-primary)]">
                    <strong>Pasto de origem atual:</strong>{' '}
                    {getPastoFullLabel(selectedModalAnimal.pasto_id)}
                  </p>

                  {selectedModalAccompanyingCalves.length > 0 ? (
                    <div className="rounded-[12px] border border-[rgba(240,122,46,0.35)] bg-[var(--tile-peach)] p-3">
                      <p className="font-bold text-[var(--ink-primary)]">
                        Atenção: esta matriz levará{' '}
                        {selectedModalAccompanyingCalves.length} cria(s) ao pé
                        automaticamente na mesma transação:
                      </p>
                      <ul className="mt-1.5 space-y-1">
                        {selectedModalAccompanyingCalves.map((c) => (
                          <li
                            key={c.id}
                            className="font-mono-meta text-[11px] font-semibold text-[var(--ink-primary)]"
                          >
                            • Cria {formatAnimalCode(c)} (
                            {formatSexoLabel(c.sexo)} ·{' '}
                            {getRacaName(c.raca_id)}) — receberá registro
                            individual vinculado a esta operação
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-[var(--ink-secondary)]">
                      {selectedModalAnimal.categoria === 'MATRIZ'
                        ? 'Esta matriz não possui crias ao pé no momento e será movida individualmente.'
                        : 'Animal solteiro será movido individualmente, sem alterar a localização da mãe ou de irmãs.'}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="mov-destino"
                  className="eyebrow mb-1.5 block text-[11px]"
                >
                  Pasto de destino (ativo e distinto da origem) *
                </label>
                {availableTargetPastures.length === 0 ? (
                  <div className="rounded-[14px] border border-[rgba(240,122,46,0.35)] bg-[var(--tile-butter)] px-3.5 py-2.5 text-xs text-[var(--ink-primary)]">
                    Não há outro pasto ativo diferente do pasto de origem atual.
                    Cadastre um novo pasto ativo em{' '}
                    <strong>Pastos</strong> antes de realizar esta transferência.
                  </div>
                ) : (
                  <select
                    id="mov-destino"
                    value={formDestinoId}
                    onChange={(e) => setFormDestinoId(e.target.value)}
                    className="h-11 w-full rounded-[14px] border border-[rgba(30,74,61,0.2)] bg-white px-3.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  >
                    <option value="">Selecione o pasto de destino...</option>
                    {availableTargetPastures.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} · {p.fazenda}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="rounded-[14px] border border-[rgba(30,74,61,0.12)] bg-white px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="eyebrow text-[11px]">
                    DATA DA MOVIMENTAÇÃO
                  </span>
                  <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                    {formatIsoDatePtBr(getTodayIsoDate())} (data atual)
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  Conforme regra da SPEC-07, transferências são registradas na
                  data atual sem reescrita silenciosa do histórico anterior.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="btn-outline h-10 cursor-pointer px-4 text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !formAnimalId ||
                    !formDestinoId ||
                    availableTargetPastures.length === 0
                  }
                  className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5"
                >
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Confirmando transferência...'
                      : 'Confirmar movimentação'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
