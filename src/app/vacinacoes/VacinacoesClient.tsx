'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  History,
  Layers,
  RefreshCw,
  Search,
  ShieldPlus,
  Syringe,
  X,
} from 'lucide-react'
import {
  VacinarLotePastoModal,
  type VacinarLoteSummary,
} from '@/components/vacinacoes/VacinarLotePastoModal'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'
import {
  formatAnimalCode,
  formatBirthDayMonth,
  formatCategoriaLabel,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  getTodayIsoDate,
  isDuplicidadeMesmoDiaError,
  mapVacinacaoError,
  matchesAnimalCodeQuery,
  validateDataAplicacao,
  validateMotivoCorrecao,
} from '@/lib/vacinacoes/validation'

type AplicacaoRow = Tables<'aplicacoes_vacina'>
type AnimalRow = Tables<'animais'>
type VacinaOption =
  Database['public']['Functions']['ger_listar_vacinas_seletor_vacinacoes']['Returns'][number]
type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_vacinacoes']['Returns'][number]
type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_vacinacoes']['Returns'][number]
type OperadorOption =
  Database['public']['Functions']['ger_listar_operadores_seletor_vacinacoes']['Returns'][number]
type OrigemOption =
  Database['public']['Functions']['ger_listar_origens_nascimento_vacinacoes']['Returns'][number]

interface VacinacoesClientProps {
  initialAplicacoes: AplicacaoRow[]
  initialAnimais: AnimalRow[]
  initialVacinas: VacinaOption[]
  initialPastos: PastoOption[]
  initialRacas: RacaOption[]
  initialOperadores: OperadorOption[]
  initialOrigens: OrigemOption[]
  initialError?: string | null
}

type ActiveTab = 'animais' | 'historico'
type CategoriaFilter = 'TODAS' | 'MATRIZ' | 'SOLTEIRO' | 'BEZERRO_AO_PE'
type SexoFilter = 'TODOS' | 'F' | 'M'
type StatusFilter = 'ATIVAS' | 'TODAS' | 'RETIFICADAS'
type HistoricoSortField = 'data_aplicacao' | 'created_at'
type SortDirection = 'asc' | 'desc'

type ModalState =
  | { kind: 'registrar'; preselectedAnimalId?: string }
  | { kind: 'corrigir'; aplicacao: AplicacaoRow }
  | { kind: 'lote' }
  | null

type DrawerState = { kind: 'animal'; animalId: string } | null

const PAGE_SIZE = 10

function generateIdempotencyKey(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16)
    const val = char === 'x' ? rand : (rand & 0x3) | 0x8
    return val.toString(16)
  })
}

export function VacinacoesClient({
  initialAplicacoes,
  initialAnimais,
  initialVacinas,
  initialPastos,
  initialRacas,
  initialOperadores,
  initialOrigens,
  initialError = null,
}: VacinacoesClientProps) {
  const router = useRouter()

  const [aplicacoes, setAplicacoes] =
    useState<AplicacaoRow[]>(initialAplicacoes)
  const [animais, setAnimais] = useState<AnimalRow[]>(initialAnimais)
  const [vacinas, setVacinas] = useState<VacinaOption[]>(initialVacinas)
  const [pastos, setPastos] = useState<PastoOption[]>(initialPastos)
  const [racas, setRacas] = useState<RacaOption[]>(initialRacas)
  const [operadores, setOperadores] =
    useState<OperadorOption[]>(initialOperadores)
  const [origens, setOrigens] = useState<OrigemOption[]>(initialOrigens)

  const [activeTab, setActiveTab] = useState<ActiveTab>('animais')
  const [categoriaFilter, setCategoriaFilter] =
    useState<CategoriaFilter>('TODAS')
  const [sexoFilter, setSexoFilter] = useState<SexoFilter>('TODOS')
  const [pastoFilter, setPastoFilter] = useState<string>('TODOS')

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ATIVAS')
  const [vacinaFilter, setVacinaFilter] = useState<string>('TODAS')
  const [sortField, setSortField] =
    useState<HistoricoSortField>('data_aplicacao')
  const [sortDir, setSortDir] = useState<SortDirection>('desc')

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [drawer, setDrawer] = useState<DrawerState>(null)
  const [showRectifiedInDrawer, setShowRectifiedInDrawer] = useState(true)
  const [copiedId, setCopiedId] = useState(false)

  const [modal, setModal] = useState<ModalState>(null)
  const [formAnimalId, setFormAnimalId] = useState('')
  const [formVacinaId, setFormVacinaId] = useState('')
  const [formDataAplicacao, setFormDataAplicacao] = useState(() =>
    getTodayIsoDate()
  )
  const [formConfirmarDuplicidade, setFormConfirmarDuplicidade] =
    useState(false)
  const [formShowDuplicidadeConfirm, setFormShowDuplicidadeConfirm] =
    useState(false)
  const [formSubstituir, setFormSubstituir] = useState(true)
  const [formMotivoCorrecao, setFormMotivoCorrecao] = useState('')
  const [formIdemKey, setFormIdemKey] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError)
  const [modalError, setModalError] = useState<string | null>(null)

  const todayIso = getTodayIsoDate()

  const vacinaMap = useMemo(() => {
    const map = new Map<string, VacinaOption>()
    for (const v of vacinas) map.set(v.id, v)
    return map
  }, [vacinas])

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

  const origemByCriaId = useMemo(() => {
    const map = new Map<string, OrigemOption>()
    for (const o of origens) map.set(o.cria_id, o)
    return map
  }, [origens])

  const animalMap = useMemo(() => {
    const map = new Map<string, AnimalRow>()
    for (const a of animais) map.set(a.id, a)
    return map
  }, [animais])

  const aplicacoesByAnimalId = useMemo(() => {
    const map = new Map<string, AplicacaoRow[]>()
    for (const ap of aplicacoes) {
      const list = map.get(ap.animal_id) ?? []
      list.push(ap)
      map.set(ap.animal_id, list)
    }
    return map
  }, [aplicacoes])

  const activeVacinas = useMemo(
    () => vacinas.filter((v) => v.ativo),
    [vacinas]
  )

  const metrics = useMemo(() => {
    const ativas = aplicacoes.filter((ap) => ap.status === 'ATIVA')
    const animaisVacinados = new Set(ativas.map((ap) => ap.animal_id)).size
    const retificadas = aplicacoes.length - ativas.length
    return {
      ativas: ativas.length,
      animaisVacinados,
      vacinasAtivas: activeVacinas.length,
      retificadas,
    }
  }, [aplicacoes, activeVacinas])

  const selectedModalAnimal = useMemo(
    () =>
      formAnimalId ? (animalMap.get(formAnimalId) ?? null) : null,
    [formAnimalId, animalMap]
  )

  const selectedModalBirthIso = useMemo(() => {
    const targetId =
      modal?.kind === 'corrigir'
        ? modal.aplicacao.animal_id
        : selectedModalAnimal?.id
    if (!targetId) return null
    return origemByCriaId.get(targetId)?.data_parto ?? null
  }, [modal, selectedModalAnimal, origemByCriaId])

  const sameDayActiveMatch = useMemo(() => {
    const targetAnimalId =
      modal?.kind === 'corrigir'
        ? modal.aplicacao.animal_id
        : formAnimalId
    const excludeId = modal?.kind === 'corrigir' ? modal.aplicacao.id : null
    if (!targetAnimalId || !formVacinaId || !formDataAplicacao) return false
    return aplicacoes.some(
      (ap) =>
        ap.status === 'ATIVA' &&
        ap.id !== excludeId &&
        ap.animal_id === targetAnimalId &&
        ap.vacina_id === formVacinaId &&
        ap.data_aplicacao === formDataAplicacao
    )
  }, [modal, formAnimalId, formVacinaId, formDataAplicacao, aplicacoes])

  function getAnimalDisplayTitle(
    animal: AnimalRow | null | undefined,
    fallbackId?: string
  ): string {
    if (!animal) {
      return fallbackId
        ? formatAnimalCode(fallbackId)
        : 'Animal não localizado'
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

  function getVacinaLabel(vacinaId: string): {
    nome: string
    ativo: boolean
  } {
    const v = vacinaMap.get(vacinaId)
    if (!v) return { nome: 'Vacina não localizada', ativo: false }
    return { nome: v.nome, ativo: v.ativo }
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

  function getOperadorName(operadorId: string | null): string {
    if (!operadorId) return '—'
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
      if (pastoFilter !== 'TODOS' && a.pasto_id !== pastoFilter) {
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
    pastoFilter,
    search,
    pastoMap,
    racaMap,
    animalMap,
  ])

  const filteredHistorico = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = aplicacoes.filter((ap) => {
      if (statusFilter === 'ATIVAS' && ap.status !== 'ATIVA') return false
      if (statusFilter === 'RETIFICADAS' && ap.status !== 'RETIFICADA') {
        return false
      }
      if (vacinaFilter !== 'TODAS' && ap.vacina_id !== vacinaFilter) {
        return false
      }
      const animal = animalMap.get(ap.animal_id)
      if (
        categoriaFilter !== 'TODAS' &&
        animal?.categoria !== categoriaFilter
      ) {
        return false
      }
      if (!q) return true
      const regShort = formatShortEventId(ap.id).toLowerCase()
      const animalLabel = animal
        ? (animal.categoria === 'MATRIZ' && animal.numero_matriz != null
            ? `matriz nº ${animal.numero_matriz} matriz ${animal.numero_matriz} · ${formatAnimalCode(animal)}`
            : formatAnimalCode(animal)
          ).toLowerCase()
        : formatAnimalCode(ap.animal_id).toLowerCase()
      const mae = animal?.mae_id ? animalMap.get(animal.mae_id) : null
      const maeLabel = mae
        ? (mae.categoria === 'MATRIZ' && mae.numero_matriz != null
            ? `matriz nº ${mae.numero_matriz} · ${formatAnimalCode(mae)}`
            : formatAnimalCode(mae)
          ).toLowerCase()
        : ''
      const vacinaNome = (vacinaMap.get(ap.vacina_id)?.nome ?? '').toLowerCase()
      const opNome = (
        operadorMap.get(ap.operador_id)?.nome ??
        formatShortEventId(ap.operador_id)
      ).toLowerCase()
      const motivo = (ap.motivo_correcao ?? '').toLowerCase()
      return (
        regShort.includes(q) ||
        ap.id.toLowerCase().includes(q) ||
        animalLabel.includes(q) ||
        (animal != null &&
          matchesAnimalCodeQuery(animal.codigo_identificacao, q)) ||
        maeLabel.includes(q) ||
        (mae != null && matchesAnimalCodeQuery(mae.codigo_identificacao, q)) ||
        vacinaNome.includes(q) ||
        opNome.includes(q) ||
        motivo.includes(q)
      )
    })

    list.sort((a, b) => {
      const aVal =
        sortField === 'data_aplicacao' ? a.data_aplicacao : a.created_at
      const bVal =
        sortField === 'data_aplicacao' ? b.data_aplicacao : b.created_at
      if (aVal !== bVal) {
        return sortDir === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal)
      }
      return sortDir === 'asc'
        ? a.created_at.localeCompare(b.created_at)
        : b.created_at.localeCompare(a.created_at)
    })

    return list
  }, [
    aplicacoes,
    statusFilter,
    vacinaFilter,
    categoriaFilter,
    search,
    sortField,
    sortDir,
    animalMap,
    vacinaMap,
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

  const drawerAnimal = useMemo(() => {
    if (!drawer) return null
    return animalMap.get(drawer.animalId) ?? null
  }, [drawer, animalMap])

  const drawerTimeline = useMemo(() => {
    if (!drawerAnimal) return []
    const list = [...(aplicacoesByAnimalId.get(drawerAnimal.id) ?? [])]
    list.sort((a, b) => {
      if (a.data_aplicacao !== b.data_aplicacao) {
        return b.data_aplicacao.localeCompare(a.data_aplicacao)
      }
      return b.created_at.localeCompare(a.created_at)
    })
    return showRectifiedInDrawer
      ? list
      : list.filter((ap) => ap.status === 'ATIVA')
  }, [drawerAnimal, aplicacoesByAnimalId, showRectifiedInDrawer])

  async function reloadData() {
    setRefreshing(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const [
        aplicacoesRes,
        animaisRes,
        vacinasRes,
        pastosRes,
        racasRes,
        operadoresRes,
        origensRes,
      ] = await Promise.all([
        supabase
          .from('aplicacoes_vacina')
          .select('*')
          .order('data_aplicacao', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('animais')
          .select('*')
          .eq('ativo', true)
          .order('numero_matriz', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: false }),
        supabase.rpc('ger_listar_vacinas_seletor_vacinacoes'),
        supabase.rpc('ger_listar_pastos_seletor_vacinacoes'),
        supabase.rpc('ger_listar_racas_seletor_vacinacoes'),
        supabase.rpc('ger_listar_operadores_seletor_vacinacoes'),
        supabase.rpc('ger_listar_origens_nascimento_vacinacoes'),
      ])

      const errors = [
        aplicacoesRes.error?.message,
        animaisRes.error?.message,
        vacinasRes.error?.message,
        pastosRes.error?.message,
        racasRes.error?.message,
        operadoresRes.error?.message,
        origensRes.error?.message,
      ].filter(Boolean)

      if (errors.length > 0) {
        setErrorMsg(`Falha ao atualizar os dados: ${errors.join(' | ')}`)
        return
      }

      setAplicacoes(aplicacoesRes.data ?? [])
      setAnimais(animaisRes.data ?? [])
      setVacinas(vacinasRes.data ?? [])
      setPastos(pastosRes.data ?? [])
      setRacas(racasRes.data ?? [])
      setOperadores(operadoresRes.data ?? [])
      setOrigens(origensRes.data ?? [])
      router.refresh()
    } finally {
      setRefreshing(false)
    }
  }

  function handleTabChange(nextTab: ActiveTab) {
    setActiveTab(nextTab)
    setPage(1)
  }

  function toggleSort(field: HistoricoSortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortField(field)
      setSortDir('desc')
    }
    setPage(1)
  }

  async function copyFullId(id: string) {
    try {
      await navigator.clipboard.writeText(id)
      setCopiedId(true)
      setTimeout(() => setCopiedId(false), 1800)
    } catch {
      // ignora erro de clipboard
    }
  }

  function openRegistrarModal(preselectedAnimalId?: string) {
    const initialAnimal =
      preselectedAnimalId ??
      (animais.length > 0 ? animais[0].id : '')
    const initialVacina =
      activeVacinas.length === 1 ? activeVacinas[0].id : ''
    setFormAnimalId(initialAnimal)
    setFormVacinaId(initialVacina)
    setFormDataAplicacao(todayIso)
    setFormConfirmarDuplicidade(false)
    setFormShowDuplicidadeConfirm(false)
    setFormIdemKey(generateIdempotencyKey())
    setModalError(null)
    setModal({ kind: 'registrar', preselectedAnimalId })
  }

  function openCorrigirModal(aplicacao: AplicacaoRow) {
    setFormSubstituir(true)
    setFormVacinaId(aplicacao.vacina_id)
    setFormDataAplicacao(aplicacao.data_aplicacao)
    setFormMotivoCorrecao('')
    setFormConfirmarDuplicidade(false)
    setFormShowDuplicidadeConfirm(false)
    setFormIdemKey(generateIdempotencyKey())
    setModalError(null)
    setModal({ kind: 'corrigir', aplicacao })
  }

  async function handleRegistrarSubmit(e: React.FormEvent) {
    e.preventDefault()
    setModalError(null)

    if (!formAnimalId) {
      setModalError('Selecione o animal que recebeu a vacina.')
      return
    }
    if (!formVacinaId) {
      setModalError('Selecione a vacina aplicada.')
      return
    }
    const vacinaSel = vacinaMap.get(formVacinaId)
    if (vacinaSel && !vacinaSel.ativo) {
      setModalError('Não é permitido registrar nova aplicação com vacina inativa.')
      return
    }

    const { error: dateError, isoDate } = validateDataAplicacao(
      formDataAplicacao,
      selectedModalBirthIso
    )
    if (dateError || !isoDate) {
      setModalError(dateError ?? 'Data da aplicação inválida.')
      return
    }

    if (sameDayActiveMatch && !formConfirmarDuplicidade) {
      setFormShowDuplicidadeConfirm(true)
      setModalError(
        `Já existe aplicação ativa da vacina "${vacinaSel?.nome ?? ''}" para este animal em ${formatIsoDatePtBr(isoDate)}. Marque a confirmação abaixo se esta for uma dose adicional legítima no mesmo dia.`
      )
      return
    }

    const idemKey = formIdemKey || generateIdempotencyKey()
    if (!formIdemKey) setFormIdemKey(idemKey)

    setSubmitting(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.rpc(
        'ger_registrar_aplicacao_vacina',
        {
          p_animal_id: formAnimalId,
          p_vacina_id: formVacinaId,
          p_data_aplicacao: isoDate,
          p_chave_idempotencia: idemKey,
          p_confirmar_duplicidade_mesmo_dia: formConfirmarDuplicidade,
        }
      )

      if (error) {
        if (isDuplicidadeMesmoDiaError(error)) {
          setFormShowDuplicidadeConfirm(true)
        }
        setModalError(
          mapVacinacaoError(
            error,
            'Não foi possível registrar a aplicação da vacina.'
          )
        )
        return
      }

      const payload =
        data && typeof data === 'object' && !Array.isArray(data)
          ? (data as {
              aplicacao_id?: string
              vacina_nome?: string
              idempotente?: boolean
            })
          : null

      const animalObj = animalMap.get(formAnimalId)
      const vacNome = payload?.vacina_nome ?? vacinaSel?.nome ?? 'Vacina'

      setModal(null)
      await reloadData()
      setDrawer({ kind: 'animal', animalId: formAnimalId })
      setPage(1)
      setFeedback(
        payload?.idempotente
          ? `Aplicação já registrada anteriormente (reenvio protegido): ${getAnimalDisplayTitle(animalObj, formAnimalId)} · ${vacNome} em ${formatIsoDatePtBr(isoDate)}.`
          : `Vacinação registrada: ${getAnimalDisplayTitle(animalObj, formAnimalId)} recebeu "${vacNome}" em ${formatIsoDatePtBr(isoDate)}.`
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCorrigirSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (modal?.kind !== 'corrigir') return
    setModalError(null)

    const { error: motivoErr, normalized: motivoNorm } =
      validateMotivoCorrecao(formMotivoCorrecao)
    if (motivoErr) {
      setModalError(motivoErr)
      return
    }

    let isoDateToSend: string | undefined
    if (formSubstituir) {
      if (!formVacinaId) {
        setModalError('Selecione a nova vacina para a retificação.')
        return
      }
      const { error: dateError, isoDate } = validateDataAplicacao(
        formDataAplicacao,
        selectedModalBirthIso
      )
      if (dateError || !isoDate) {
        setModalError(dateError ?? 'Nova data da aplicação inválida.')
        return
      }
      if (
        formVacinaId === modal.aplicacao.vacina_id &&
        isoDate === modal.aplicacao.data_aplicacao
      ) {
        setModalError(
          'Altere a vacina ou a data da aplicação para concluir uma retificação por substituição.'
        )
        return
      }
      if (sameDayActiveMatch && !formConfirmarDuplicidade) {
        setFormShowDuplicidadeConfirm(true)
        setModalError(
          'Já existe outra aplicação ativa com esta mesma vacina nesta data. Confirme abaixo caso deseje manter ambas.'
        )
        return
      }
      isoDateToSend = isoDate
    }

    const idemKey = formIdemKey || generateIdempotencyKey()
    if (!formIdemKey) setFormIdemKey(idemKey)

    setSubmitting(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.rpc('ger_corrigir_aplicacao_vacina', {
        p_aplicacao_id: modal.aplicacao.id,
        p_motivo: motivoNorm,
        p_chave_idempotencia: idemKey,
        p_substituir: formSubstituir,
        p_nova_vacina_id: formSubstituir ? formVacinaId : undefined,
        p_nova_data_aplicacao: formSubstituir ? isoDateToSend : undefined,
        p_confirmar_duplicidade_mesmo_dia: formSubstituir
          ? formConfirmarDuplicidade
          : false,
      })

      if (error) {
        if (isDuplicidadeMesmoDiaError(error)) {
          setFormShowDuplicidadeConfirm(true)
        }
        setModalError(
          mapVacinacaoError(
            error,
            'Não foi possível concluir a correção rastreável.'
          )
        )
        return
      }

      const targetAnimalId = modal.aplicacao.animal_id
      setModal(null)
      await reloadData()
      setDrawer({ kind: 'animal', animalId: targetAnimalId })
      setPage(1)
      setFeedback(
        formSubstituir
          ? `Registro #${modal.aplicacao.id.slice(0, 8).toUpperCase()} retificado com substituição rastreável.`
          : `Registro #${modal.aplicacao.id.slice(0, 8).toUpperCase()} marcado como retificado (estorno rastreável sem exclusão).`
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho Tendra */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">
            HISTÓRICO DE VACINAÇÃO · CONTROLE SANITÁRIO INDIVIDUAL
          </p>
          <h1 className="font-display text-[32px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Histórico de Vacinação
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Registre aplicações individuais para matrizes, bezerros ao pé e
            gado solteiro mantendo a cronologia completa e auditável ao longo
            de toda a vida do animal.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={reloadData}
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
            onClick={() => {
              setModalError(null)
              setFeedback(null)
              setModal({ kind: 'lote' })
            }}
            disabled={animais.length === 0 || activeVacinas.length === 0}
            className="btn-pine inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-xs"
            title={
              animais.length === 0
                ? 'Não há animais ativos para vacinação em lote'
                : activeVacinas.length === 0
                  ? 'Cadastre ou ative ao menos uma vacina em Vacinas antes de registrar aplicações'
                  : 'Vacinar todos os animais ativos de um pasto selecionado'
            }
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span>Vacinar lote por pasto</span>
          </button>

          <button
            type="button"
            onClick={() => openRegistrarModal()}
            disabled={animais.length === 0 || activeVacinas.length === 0}
            className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5"
            title={
              animais.length === 0
                ? 'Não há animais cadastrados para vacinação'
                : activeVacinas.length === 0
                  ? 'Cadastre ou ative ao menos uma vacina em Vacinas antes de registrar aplicações'
                  : 'Registrar aplicação individual de vacina'
            }
          >
            <ShieldPlus className="h-4 w-4" aria-hidden="true" />
            <span>Registrar vacinação</span>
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
          style={{ background: 'var(--tile-blush)' }}
        >
          <span className="eyebrow">APLICAÇÕES ATIVAS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.ativas}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Doses vigentes no histórico
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-mint)' }}
        >
          <span className="eyebrow">ANIMAIS VACINADOS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.animaisVacinados}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            De {animais.length} animal(is) no rebanho
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sky)' }}
        >
          <span className="eyebrow">VACINAS ATIVAS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.vacinasAtivas}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            {vacinas.length} total no catálogo histórico
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sand)' }}
        >
          <span className="eyebrow">RETIFICAÇÕES RASTREÁVEIS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.retificadas}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Correções auditadas sem exclusão
          </p>
        </article>
      </section>

      {/* Card Bento Principal */}
      <section className="bento-card space-y-4 p-5">
        <nav
          aria-label="Sections"
          className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-1"
        >
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleTabChange('animais')}
              className={`cursor-pointer border-b-2 pb-2.5 text-sm font-bold transition ${
                activeTab === 'animais'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Animais do rebanho ({animais.length})
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('historico')}
              className={`cursor-pointer border-b-2 pb-2.5 text-sm font-bold transition ${
                activeTab === 'historico'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Histórico de aplicações ({aplicacoes.length})
            </button>
          </div>

          <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
            Registro individual · Sem agenda ou previsão automática
          </span>
        </nav>

        {/* Filtros e Busca */}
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
                aria-label="Filtrar por pasto"
                value={pastoFilter}
                onChange={(e) => {
                  setPastoFilter(e.target.value)
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODOS">Todos os pastos</option>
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
                  { value: 'ATIVAS', label: 'Aplicações ativas' },
                  { value: 'TODAS', label: 'Ativas + retificadas' },
                  { value: 'RETIFICADAS', label: 'Somente retificadas' },
                ] as const
              ).map((opt) => {
                const active = statusFilter === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setStatusFilter(opt.value)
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
                aria-label="Filtrar por vacina"
                value={vacinaFilter}
                onChange={(e) => {
                  setVacinaFilter(e.target.value)
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODAS">Todas as vacinas</option>
                {vacinas.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.ativo ? v.nome : `${v.nome} (Inativa)`}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar histórico por categoria"
                value={categoriaFilter}
                onChange={(e) => {
                  setCategoriaFilter(e.target.value as CategoriaFilter)
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODAS">Todas categorias</option>
                <option value="MATRIZ">Matrizes</option>
                <option value="SOLTEIRO">Solteiros</option>
                <option value="BEZERRO_AO_PE">Crias ao pé</option>
              </select>
            </div>
          )}

          <div className="relative w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={
                activeTab === 'animais'
                  ? 'Buscar por ID (#M00001), nº matriz, mãe, raça ou pasto...'
                  : 'Buscar por ID (#M00001), matriz, vacina, operador...'
              }
              aria-label="Pesquisar registros de vacinação"
              className="input-well h-9 pl-10 text-xs"
            />
          </div>
        </div>

        {/* Conteúdo das Abas */}
        {activeTab === 'animais' ? (
          filteredAnimais.length === 0 ? (
            <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-8 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum animal encontrado
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Ajuste os filtros ou cadastre animais nos módulos de Animais e
                Matrizes.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs uppercase">
                    <th className="eyebrow py-3 pr-3">Animal / Identificação</th>
                    <th className="eyebrow py-3 pr-3">Categoria &amp; Sexo</th>
                    <th className="eyebrow py-3 pr-3">Ref. Materna</th>
                    <th className="eyebrow py-3 pr-3">Raça &amp; Pasto Atual</th>
                    <th className="eyebrow py-3 pr-3">Histórico Ativo</th>
                    <th className="eyebrow py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {paginatedAnimais.map((animal) => {
                    const apps = (aplicacoesByAnimalId.get(animal.id) ?? []).filter(
                      (ap) => ap.status === 'ATIVA'
                    )
                    const latest = [...apps].sort((a, b) => {
                      if (a.data_aplicacao !== b.data_aplicacao) {
                        return b.data_aplicacao.localeCompare(a.data_aplicacao)
                      }
                      return b.created_at.localeCompare(a.created_at)
                    })[0]
                    return (
                      <tr
                        key={animal.id}
                        className="transition hover:bg-[rgba(230,221,208,0.28)]"
                      >
                        <td className="py-3 pr-3">
                          <div className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                            {getAnimalDisplayTitle(animal)}
                          </div>
                          <div className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                            {formatOrigemLabel(animal.origem_cadastro)}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <span className="status-pill bg-[var(--tile-sand)] text-[var(--ink-primary)]">
                            {formatCategoriaLabel(animal.categoria)}
                          </span>
                          <div className="mt-1 text-xs text-[var(--ink-secondary)]">
                            {formatSexoLabel(animal.sexo)}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-xs text-[var(--ink-secondary)]">
                          <span className="font-mono-meta">
                            {animal.mae_id
                              ? `Mãe: ${getMaeLabel(animal.mae_id)}`
                              : 'Sem referência materna'}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="text-xs font-semibold text-[var(--ink-primary)]">
                            {getRacaName(animal.raca_id)}
                          </div>
                          <div className="text-xs text-[var(--ink-secondary)]">
                            {getPastoFullLabel(animal.pasto_id)}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          {apps.length === 0 ? (
                            <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
                              Nenhuma dose registrada
                            </span>
                          ) : (
                            <div>
                              <span className="font-mono-meta text-xs font-semibold text-[var(--status-success)]">
                                {apps.length} dose(s) ativa(s)
                              </span>
                              {latest && (
                                <div className="font-mono-meta text-[11px] text-[var(--ink-secondary)]">
                                  Última: {getVacinaLabel(latest.vacina_id).nome}{' '}
                                  ({formatIsoDatePtBr(latest.data_aplicacao)})
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setDrawer({ kind: 'animal', animalId: animal.id })
                              }
                              className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Histórico</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openRegistrarModal(animal.id)}
                              disabled={activeVacinas.length === 0}
                              className="btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <Syringe className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Vacinar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredHistorico.length === 0 ? (
          <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-8 text-center">
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              Nenhuma aplicação de vacina registrada
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Selecione um animal na aba anterior ou clique em &ldquo;Registrar
              vacinação&rdquo; para criar o histórico cronológico.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs uppercase">
                  <th className="eyebrow py-3 pr-3">Registro / Status</th>
                  <th className="eyebrow py-3 pr-3">Animal &amp; Ref. Mãe</th>
                  <th className="eyebrow py-3 pr-3">Vacina</th>
                  <th className="eyebrow py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('data_aplicacao')}
                      className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-[var(--accent-primary)]"
                    >
                      <span>Data Aplicação</span>
                      {sortField === 'data_aplicacao' ? (
                        sortDir === 'desc' ? (
                          <ArrowDown className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUp className="h-3.5 w-3.5" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </th>
                  <th className="eyebrow py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('created_at')}
                      className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-[var(--accent-primary)]"
                    >
                      <span>Operador &amp; Registro</span>
                      {sortField === 'created_at' ? (
                        sortDir === 'desc' ? (
                          <ArrowDown className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUp className="h-3.5 w-3.5" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </th>
                  <th className="eyebrow py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {paginatedHistorico.map((ap) => {
                  const animal = animalMap.get(ap.animal_id)
                  const vacinaInfo = getVacinaLabel(ap.vacina_id)
                  const retificada = ap.status === 'RETIFICADA'
                  return (
                    <tr
                      key={ap.id}
                      className={`transition hover:bg-[rgba(230,221,208,0.28)] ${
                        retificada ? 'opacity-75' : ''
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <div className="font-mono-meta text-xs font-semibold text-[var(--ink-primary)]">
                          {formatShortEventId(ap.id)}
                        </div>
                        <span
                          className="status-pill mt-1 text-[10px]"
                          style={
                            retificada
                              ? {
                                  background: 'var(--status-danger-soft)',
                                  color: 'var(--status-danger)',
                                }
                              : {
                                  background: 'var(--tile-mint)',
                                  color: 'var(--status-success)',
                                }
                          }
                        >
                          {retificada ? 'Retificada' : 'Ativa'}
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                          {getAnimalDisplayTitle(animal, ap.animal_id)}
                        </div>
                        <div className="font-mono-meta text-[11px] text-[var(--ink-secondary)]">
                          {animal
                            ? `${formatCategoriaLabel(animal.categoria)} · ${formatSexoLabel(animal.sexo)}${
                                animal.mae_id
                                  ? ` · Mãe: ${getMaeLabel(animal.mae_id)}`
                                  : ''
                              }`
                            : ''}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {vacinaInfo.nome}
                          </span>
                          {!vacinaInfo.ativo && (
                            <span className="font-mono-meta rounded-full bg-[var(--tile-butter)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-primary)]">
                              Inativa
                            </span>
                          )}
                        </div>
                        {ap.confirmou_duplicidade_mesmo_dia && (
                          <div className="font-mono-meta text-[11px] text-[var(--accent-hover)]">
                            Dose adicional confirmada no mesmo dia
                          </div>
                        )}
                        {retificada && ap.motivo_correcao && (
                          <div className="text-[11px] text-[var(--status-danger)]">
                            Motivo: {ap.motivo_correcao}
                            {ap.substituida_por_id
                              ? ` · Substituída por ${formatShortEventId(ap.substituida_por_id)}`
                              : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                          {formatIsoDatePtBr(ap.data_aplicacao)}
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-xs font-semibold text-[var(--ink-primary)]">
                          {getOperadorName(ap.operador_id)}
                        </div>
                        <div className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                          {formatDateTimePtBr(ap.created_at)}
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setDrawer({ kind: 'animal', animalId: ap.animal_id })
                            }
                            className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-2.5 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ficha</span>
                          </button>
                          {!retificada && (
                            <button
                              type="button"
                              onClick={() => openCorrigirModal(ap)}
                              className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-2.5 text-xs"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Corrigir</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginação */}
        {activeListLength > 0 && (
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-secondary)]">
            <span className="font-mono-meta">
              Exibindo página {safePage} de {totalPages} ({activeListLength}{' '}
              registro(s))
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs"
              >
                <span>Próxima</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Drawer Lateral Direito — Ficha Individual de Vacinação */}
      {drawer?.kind === 'animal' && drawerAnimal && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-vacinacao-title"
        >
          <div className="flex h-full w-full max-w-[560px] flex-col bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-white px-6 py-5">
              <div>
                <p className="eyebrow">FICHA SANITÁRIA INDIVIDUAL</p>
                <h2
                  id="drawer-vacinacao-title"
                  className="font-display mt-1 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {getAnimalDisplayTitle(drawerAnimal)}
                </h2>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="font-mono-meta text-xs font-semibold text-[var(--ink-secondary)]">
                    ID {formatAnimalCode(drawerAnimal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyFullId(formatAnimalCode(drawerAnimal))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--tile-sand)]"
                  >
                    {copiedId ? (
                      <>
                        <Check className="h-3 w-3 text-[var(--status-success)]" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copiar ID</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="rbtn cursor-pointer"
                aria-label="Fechar ficha individual"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {/* Dados estruturais do animal */}
              <div className="bento-card grid grid-cols-2 gap-3 bg-white p-4 text-xs">
                <div>
                  <span className="eyebrow text-[10px]">CATEGORIA &amp; SEXO</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {formatCategoriaLabel(drawerAnimal.categoria)} ·{' '}
                    {formatSexoLabel(drawerAnimal.sexo)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[10px]">RAÇA</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getRacaName(drawerAnimal.raca_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[10px]">REFERÊNCIA MATERNA</span>
                  <p className="font-mono-meta mt-1 text-[var(--ink-primary)]">
                    {getMaeLabel(drawerAnimal.mae_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[10px]">NASCIMENTO</span>
                  <p className="font-mono-meta mt-1 text-[var(--ink-primary)]">
                    {origemByCriaId.has(drawerAnimal.id)
                      ? formatIsoDatePtBr(
                          origemByCriaId.get(drawerAnimal.id)?.data_parto
                        )
                      : formatBirthDayMonth(
                          drawerAnimal.dia_nascimento,
                          drawerAnimal.mes_nascimento
                        )}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[10px]">PASTO ATUAL</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getPastoFullLabel(drawerAnimal.pasto_id)}
                  </p>
                </div>
              </div>

              {/* Ações e Filtro de retificações */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-[var(--brasa-verde-pinho)]" />
                  <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                    Linha do tempo cronológica ({drawerTimeline.length})
                  </h3>
                </div>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                  <input
                    type="checkbox"
                    checked={showRectifiedInDrawer}
                    onChange={(e) => setShowRectifiedInDrawer(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                  />
                  <span>Exibir retificadas</span>
                </label>
              </div>

              {drawerTimeline.length === 0 ? (
                <div className="rounded-[18px] bg-[var(--tile-sand)] p-5 text-center text-xs text-[var(--ink-secondary)]">
                  Este animal ainda não possui aplicações registradas.
                </div>
              ) : (
                <div className="space-y-3">
                  {drawerTimeline.map((ap) => {
                    const vacInfo = getVacinaLabel(ap.vacina_id)
                    const retificada = ap.status === 'RETIFICADA'
                    return (
                      <article
                        key={ap.id}
                        className={`rounded-[18px] border bg-white p-4 text-xs ${
                          retificada
                            ? 'border-[rgba(180,35,24,0.25)] opacity-80'
                            : 'border-[rgba(30,74,61,0.12)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
                                {vacInfo.nome}
                              </span>
                              {!vacInfo.ativo && (
                                <span className="font-mono-meta rounded-full bg-[var(--tile-butter)] px-2 py-0.5 text-[10px] font-semibold">
                                  Vacina inativa
                                </span>
                              )}
                              <span
                                className="status-pill text-[10px]"
                                style={
                                  retificada
                                    ? {
                                        background: 'var(--status-danger-soft)',
                                        color: 'var(--status-danger)',
                                      }
                                    : {
                                        background: 'var(--tile-mint)',
                                        color: 'var(--status-success)',
                                      }
                                }
                              >
                                {retificada ? 'Retificada' : 'Ativa'}
                              </span>
                            </div>
                            <p className="font-mono-meta mt-1 text-[var(--ink-secondary)]">
                              Aplicada em{' '}
                              <strong className="text-[var(--ink-primary)]">
                                {formatIsoDatePtBr(ap.data_aplicacao)}
                              </strong>{' '}
                              · Registro {formatShortEventId(ap.id)}
                            </p>
                            <p className="font-mono-meta mt-0.5 text-[11px] text-[var(--ink-muted)]">
                              Operador: {getOperadorName(ap.operador_id)} em{' '}
                              {formatDateTimePtBr(ap.created_at)}
                            </p>
                            {ap.confirmou_duplicidade_mesmo_dia && (
                              <p className="font-mono-meta mt-1 text-[11px] text-[var(--accent-hover)]">
                                Dose adicional confirmada conscientemente no
                                mesmo dia.
                              </p>
                            )}
                            {retificada && (
                              <div className="mt-2 rounded-xl bg-[var(--status-danger-soft)] p-2.5 text-[11px] text-[var(--status-danger)]">
                                <strong>Correção rastreável:</strong>{' '}
                                {ap.motivo_correcao} · Por{' '}
                                {getOperadorName(ap.corrigido_por)} em{' '}
                                {formatDateTimePtBr(ap.corrigido_em)}
                                {ap.substituida_por_id && (
                                  <span>
                                    {' '}
                                    · Substituída por{' '}
                                    {formatShortEventId(ap.substituida_por_id)}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {!retificada && (
                            <button
                              type="button"
                              onClick={() => openCorrigirModal(ap)}
                              className="btn-outline inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 px-2.5 text-xs"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Corrigir</span>
                            </button>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="btn-outline h-10 cursor-pointer px-4 text-xs"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => openRegistrarModal(drawerAnimal.id)}
                disabled={activeVacinas.length === 0}
                className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-xs"
              >
                <ShieldPlus className="h-4 w-4" />
                <span>Nova aplicação neste animal</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Registrar Aplicação de Vacina */}
      {modal?.kind === 'registrar' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-registrar-vacina-title"
        >
          <form
            onSubmit={handleRegistrarSubmit}
            className="bento-card w-full max-w-[560px] space-y-4 bg-white p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">CONTROLE SANITÁRIO</p>
                <h2
                  id="modal-registrar-vacina-title"
                  className="font-display mt-1 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Registrar aplicação de vacina
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rbtn cursor-pointer"
                aria-label="Fechar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(180,35,24,0.28)] bg-[var(--status-danger-soft)] p-3 text-xs font-medium text-[var(--status-danger)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="vac-animal-select"
                  className="eyebrow mb-1.5 block text-[11px]"
                >
                  Animal selecionado (ID e identificação de campo) *
                </label>
                <select
                  id="vac-animal-select"
                  value={formAnimalId}
                  onChange={(e) => {
                    setFormAnimalId(e.target.value)
                    setFormConfirmarDuplicidade(false)
                    setFormShowDuplicidadeConfirm(false)
                    setModalError(null)
                  }}
                  className="input-well text-sm"
                  required
                >
                  <option value="">Selecione um animal...</option>
                  {animais.map((a) => (
                    <option key={a.id} value={a.id}>
                      {getAnimalDisplayTitle(a)} —{' '}
                      {formatCategoriaLabel(a.categoria)} (
                      {formatSexoLabel(a.sexo)})
                      {a.mae_id ? ` · Mãe: ${getMaeLabel(a.mae_id)}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {selectedModalAnimal && (
                <div className="rounded-[14px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-sand)] p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                      {getAnimalDisplayTitle(selectedModalAnimal)}
                    </span>
                    <span className="status-pill bg-white text-[var(--ink-primary)]">
                      {formatCategoriaLabel(selectedModalAnimal.categoria)} ·{' '}
                      {formatSexoLabel(selectedModalAnimal.sexo)}
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 text-[var(--ink-secondary)]">
                    <div>
                      <strong>Ref. materna:</strong>{' '}
                      {getMaeLabel(selectedModalAnimal.mae_id)}
                    </div>
                    <div>
                      <strong>Pasto atual:</strong>{' '}
                      {getPastoFullLabel(selectedModalAnimal.pasto_id)}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="vac-vacina-select"
                  className="eyebrow mb-1.5 block text-[11px]"
                >
                  Vacina cadastrada (ativa) *
                </label>
                <select
                  id="vac-vacina-select"
                  value={formVacinaId}
                  onChange={(e) => {
                    setFormVacinaId(e.target.value)
                    setFormConfirmarDuplicidade(false)
                    setFormShowDuplicidadeConfirm(false)
                    setModalError(null)
                  }}
                  className="input-well text-sm"
                  required
                >
                  <option value="">Selecione a vacina...</option>
                  {activeVacinas.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="vac-data-input"
                  className="eyebrow mb-1.5 block text-[11px]"
                >
                  Data da aplicação *
                </label>
                <input
                  id="vac-data-input"
                  type="date"
                  value={formDataAplicacao}
                  min={selectedModalBirthIso ?? '1900-01-01'}
                  max={todayIso}
                  onChange={(e) => {
                    setFormDataAplicacao(e.target.value)
                    setFormConfirmarDuplicidade(false)
                    setFormShowDuplicidadeConfirm(false)
                    setModalError(null)
                  }}
                  className="input-well font-mono-meta text-sm"
                  required
                />
                <p className="font-mono-meta mt-1 text-[11px] text-[var(--ink-muted)]">
                  Não aceita datas futuras (limite {formatIsoDatePtBr(todayIso)})
                  {selectedModalBirthIso
                    ? ` nem anteriores ao parto (${formatIsoDatePtBr(selectedModalBirthIso)}).`
                    : '.'}
                </p>
              </div>

              {(sameDayActiveMatch || formShowDuplicidadeConfirm) && (
                <div className="rounded-[14px] border border-[rgba(240,122,46,0.45)] bg-[var(--accent-soft)] p-3 text-xs text-[var(--ink-primary)]">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                    <div>
                      <p className="font-bold">
                        Duplicidade aparente na mesma data detectada
                      </p>
                      <p className="mt-0.5 text-[var(--ink-secondary)]">
                        Este animal já possui aplicação ativa desta mesma vacina
                        em {formatIsoDatePtBr(formDataAplicacao)}. Se for uma
                        nova dose legítima no mesmo dia, confirme abaixo.
                      </p>
                      <label className="mt-2 flex cursor-pointer items-center gap-2 font-semibold">
                        <input
                          type="checkbox"
                          checked={formConfirmarDuplicidade}
                          onChange={(e) =>
                            setFormConfirmarDuplicidade(e.target.checked)
                          }
                          className="h-4 w-4 accent-[var(--accent-primary)]"
                        />
                        <span>
                          Confirmar registro de dose adicional legítima no mesmo
                          dia
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={submitting}
                className="btn-outline h-10 cursor-pointer px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-xs"
              >
                <ShieldPlus className="h-4 w-4" />
                <span>
                  {submitting ? 'Registrando...' : 'Confirmar aplicação'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Correção Rastreável (Substituição ou Estorno) */}
      {modal?.kind === 'corrigir' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-corrigir-vacina-title"
        >
          <form
            onSubmit={handleCorrigirSubmit}
            className="bento-card w-full max-w-[560px] space-y-4 bg-white p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">CORREÇÃO RASTREÁVEL · SEM EXCLUSÃO</p>
                <h2
                  id="modal-corrigir-vacina-title"
                  className="font-display mt-1 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Retificar aplicação {formatShortEventId(modal.aplicacao.id)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rbtn cursor-pointer"
                aria-label="Fechar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-[14px] bg-[var(--tile-sand)] p-3 text-xs text-[var(--ink-secondary)]">
              <div>
                <strong>Animal:</strong>{' '}
                {getAnimalDisplayTitle(
                  animalMap.get(modal.aplicacao.animal_id),
                  modal.aplicacao.animal_id
                )}
              </div>
              <div>
                <strong>Registro atual:</strong>{' '}
                {getVacinaLabel(modal.aplicacao.vacina_id).nome} em{' '}
                {formatIsoDatePtBr(modal.aplicacao.data_aplicacao)}
              </div>
            </div>

            {modalError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(180,35,24,0.28)] bg-[var(--status-danger-soft)] p-3 text-xs font-medium text-[var(--status-danger)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormSubstituir(true)
                    setModalError(null)
                  }}
                  className="chip-btn cursor-pointer px-3 py-2 text-xs"
                  aria-pressed={formSubstituir}
                >
                  Retificar dados (substituir)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormSubstituir(false)
                    setModalError(null)
                  }}
                  className="chip-btn cursor-pointer px-3 py-2 text-xs"
                  aria-pressed={!formSubstituir}
                >
                  Invalidar registro (estorno)
                </button>
              </div>

              {formSubstituir && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="corr-vacina-select"
                      className="eyebrow mb-1 block text-[11px]"
                    >
                      Vacina correta *
                    </label>
                    <select
                      id="corr-vacina-select"
                      value={formVacinaId}
                      onChange={(e) => {
                        setFormVacinaId(e.target.value)
                        setFormConfirmarDuplicidade(false)
                        setFormShowDuplicidadeConfirm(false)
                      }}
                      className="input-well text-xs"
                      required
                    >
                      {vacinas
                        .filter(
                          (v) => v.ativo || v.id === modal.aplicacao.vacina_id
                        )
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.ativo ? v.nome : `${v.nome} (Atual inativa)`}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="corr-data-input"
                      className="eyebrow mb-1 block text-[11px]"
                    >
                      Data correta *
                    </label>
                    <input
                      id="corr-data-input"
                      type="date"
                      value={formDataAplicacao}
                      min={selectedModalBirthIso ?? '1900-01-01'}
                      max={todayIso}
                      onChange={(e) => {
                        setFormDataAplicacao(e.target.value)
                        setFormConfirmarDuplicidade(false)
                        setFormShowDuplicidadeConfirm(false)
                      }}
                      className="input-well font-mono-meta text-xs"
                      required
                    />
                  </div>
                </div>
              )}

              {formSubstituir &&
                (sameDayActiveMatch || formShowDuplicidadeConfirm) && (
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent-soft)] p-3 text-xs font-semibold text-[var(--ink-primary)]">
                    <input
                      type="checkbox"
                      checked={formConfirmarDuplicidade}
                      onChange={(e) =>
                        setFormConfirmarDuplicidade(e.target.checked)
                      }
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span>
                      Confirmar duplicidade legítima com outra aplicação ativa na
                      mesma data
                    </span>
                  </label>
                )}

              <div>
                <label
                  htmlFor="corr-motivo-input"
                  className="eyebrow mb-1 block text-[11px]"
                >
                  Motivo / justificativa auditável (5 a 300 caracteres) *
                </label>
                <textarea
                  id="corr-motivo-input"
                  value={formMotivoCorrecao}
                  onChange={(e) => setFormMotivoCorrecao(e.target.value)}
                  rows={3}
                  maxLength={300}
                  placeholder="Ex.: Data informada incorretamente no lançamento inicial..."
                  className="w-full rounded-[14px] border border-[rgba(30,74,61,0.16)] bg-white p-3 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={submitting}
                className="btn-outline h-10 cursor-pointer px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-pine inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-xs"
              >
                <Edit3 className="h-4 w-4" />
                <span>
                  {submitting ? 'Processando...' : 'Confirmar correção'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Modal — Vacinação em Lote por Pasto */}
      {modal?.kind === 'lote' && (
        <VacinarLotePastoModal
          animais={animais}
          aplicacoes={aplicacoes}
          vacinas={vacinas}
          pastos={pastos}
          racas={racas}
          origens={origens}
          todayIso={todayIso}
          initialPastoId={pastoFilter !== 'TODOS' ? pastoFilter : undefined}
          onClose={(didRegisterAny) => {
            setModal(null)
            if (didRegisterAny) {
              void reloadData()
            }
          }}
          onCompleted={async (summary: VacinarLoteSummary) => {
            setModal(null)
            await reloadData()
            setPage(1)
            setFeedback(
              `Vacinação em lote concluída: ${summary.successCount} aplicação(ões) de "${summary.vacinaNome}" registrada(s) no pasto ${summary.pastoLabel} em ${formatIsoDatePtBr(summary.dataIso)}${
                summary.skippedCount > 0
                  ? ` (${summary.skippedCount} animal(is) pulado(s)).`
                  : '.'
              }`
            )
          }}
          onAccessDenied={() => {
            router.push('/acesso-negado')
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
