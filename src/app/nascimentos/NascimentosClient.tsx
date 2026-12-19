'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { CalfIcon } from '@/components/icons/CalfIcon'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'
import {
  type CriaPartoInput,
  MONTH_OPTIONS,
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatMaeResumo,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  getTodayIsoDate,
  mapNascimentoError,
  matchesAnimalCodeQuery,
  validateBirthDayMonth,
  validateCriasInput,
  validateDataParto,
} from '@/lib/nascimentos/validation'

type PartoRow = Tables<'partos'>
type CriaPartoRow = Tables<'crias_parto'>
type BezerroRow = Tables<'animais'>
type MaeOption =
  Database['public']['Functions']['ger_listar_maes_seletor_nascimentos']['Returns'][number]
type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_nascimentos']['Returns'][number]
type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_nascimentos']['Returns'][number]

interface NascimentosClientProps {
  initialPartos: PartoRow[]
  initialCriasParto: CriaPartoRow[]
  initialBezerros: BezerroRow[]
  initialMaes: MaeOption[]
  initialRacas: RacaOption[]
  initialPastos: PastoOption[]
  initialError?: string | null
}

type ActiveTab = 'partos' | 'bezerros' | 'maes'
type OrigemBezerroFilter = 'TODAS' | 'NASCIMENTO' | 'LEGADO'
type SexoFilter = 'TODOS' | 'F' | 'M'
type StatusAoPeFilter = 'TODAS' | 'COM_CRIA' | 'SEM_CRIA'
type PartoSortField = 'data_parto' | 'created_at'
type SortDirection = 'asc' | 'desc'

type ModalState =
  | { kind: 'parto' }
  | { kind: 'legado' }
  | null

type DrawerState =
  | { kind: 'parto'; partoId: string }
  | { kind: 'bezerro'; bezerroId: string }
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

export function NascimentosClient({
  initialPartos,
  initialCriasParto,
  initialBezerros,
  initialMaes,
  initialRacas,
  initialPastos,
  initialError = null,
}: NascimentosClientProps) {
  const router = useRouter()

  const [partos, setPartos] = useState<PartoRow[]>(initialPartos)
  const [criasParto, setCriasParto] = useState<CriaPartoRow[]>(initialCriasParto)
  const [bezerros, setBezerros] = useState<BezerroRow[]>(initialBezerros)
  const [maes, setMaes] = useState<MaeOption[]>(initialMaes)
  const [racas, setRacas] = useState<RacaOption[]>(initialRacas)
  const [pastos, setPastos] = useState<PastoOption[]>(initialPastos)

  const [activeTab, setActiveTab] = useState<ActiveTab>('partos')
  const [origemFilter, setOrigemFilter] = useState<OrigemBezerroFilter>('TODAS')
  const [sexoFilter, setSexoFilter] = useState<SexoFilter>('TODOS')
  const [racaFilter, setRacaFilter] = useState<string>('TODAS')
  const [pastoFilter, setPastoFilter] = useState<string>('TODOS')
  const [statusAoPeFilter, setStatusAoPeFilter] =
    useState<StatusAoPeFilter>('TODAS')
  const [search, setSearch] = useState('')
  const [partoSortField, setPartoSortField] =
    useState<PartoSortField>('data_parto')
  const [partoSortDir, setPartoSortDir] = useState<SortDirection>('desc')
  const [page, setPage] = useState(1)

  const [drawer, setDrawer] = useState<DrawerState>(null)
  const [copiedId, setCopiedId] = useState(false)

  const [modal, setModal] = useState<ModalState>(null)
  const [formMaeId, setFormMaeId] = useState('')
  const [formDataParto, setFormDataParto] = useState(getTodayIsoDate)
  const [formCrias, setFormCrias] = useState<CriaPartoInput[]>([])
  const [formSexoLegado, setFormSexoLegado] = useState<'F' | 'M'>('F')
  const [formRacaLegado, setFormRacaLegado] = useState('')
  const [formDiaLegado, setFormDiaLegado] = useState('')
  const [formMesLegado, setFormMesLegado] = useState('')
  const [formIdemKey, setFormIdemKey] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError)
  const [modalError, setModalError] = useState<string | null>(null)

  const racaMap = useMemo(() => {
    const map = new Map<string, RacaOption>()
    for (const r of racas) map.set(r.id, r)
    return map
  }, [racas])

  const pastoMap = useMemo(() => {
    const map = new Map<string, PastoOption>()
    for (const p of pastos) map.set(p.id, p)
    return map
  }, [pastos])

  const maeMap = useMemo(() => {
    const map = new Map<string, MaeOption>()
    for (const m of maes) map.set(m.id, m)
    return map
  }, [maes])

  const bezerroMap = useMemo(() => {
    const map = new Map<string, BezerroRow>()
    for (const b of bezerros) map.set(b.id, b)
    return map
  }, [bezerros])

  const partoMap = useMemo(() => {
    const map = new Map<string, PartoRow>()
    for (const p of partos) map.set(p.id, p)
    return map
  }, [partos])

  const criasByParto = useMemo(() => {
    const map = new Map<string, CriaPartoRow[]>()
    for (const cp of criasParto) {
      const list = map.get(cp.parto_id) ?? []
      list.push(cp)
      map.set(cp.parto_id, list)
    }
    return map
  }, [criasParto])

  const partoByCriaId = useMemo(() => {
    const map = new Map<string, PartoRow>()
    for (const cp of criasParto) {
      const p = partoMap.get(cp.parto_id)
      if (p) map.set(cp.cria_id, p)
    }
    return map
  }, [criasParto, partoMap])

  const activeRacas = useMemo(() => racas.filter((r) => r.ativo), [racas])
  const matrizesOptions = useMemo(
    () => maes.filter((m) => m.categoria === 'MATRIZ'),
    [maes]
  )
  const solteirasOptions = useMemo(
    () => maes.filter((m) => m.categoria === 'SOLTEIRO'),
    [maes]
  )

  const metrics = useMemo(() => {
    const totalPartos = partos.length
    const totalBezerrosAoPe = bezerros.length
    const matrizesComCria = matrizesOptions.filter(
      (m) => m.com_bezerro_ao_pe
    ).length
    const totalMatrizes = matrizesOptions.length
    const solteirasElegiveis = solteirasOptions.length
    const legadosAoPe = bezerros.filter(
      (b) => b.origem_cadastro === 'LEGADO'
    ).length
    const nascimentosAoPe = bezerros.filter(
      (b) => b.origem_cadastro === 'NASCIMENTO'
    ).length

    return {
      totalPartos,
      totalBezerrosAoPe,
      matrizesComCria,
      totalMatrizes,
      solteirasElegiveis,
      legadosAoPe,
      nascimentosAoPe,
    }
  }, [partos, bezerros, matrizesOptions, solteirasOptions])

  const selectedModalMother = useMemo(
    () => (formMaeId ? (maeMap.get(formMaeId) ?? null) : null),
    [formMaeId, maeMap]
  )

  function getRacaName(racaId: string): string {
    const r = racaMap.get(racaId)
    if (!r) return 'Raça não localizada'
    return r.ativo ? r.nome : `${r.nome} (Inativa)`
  }

  function getPastoLabel(pastoId: string): string {
    const p = pastoMap.get(pastoId)
    if (!p) return 'Pasto não localizado'
    return p.ativo
      ? `${p.nome} · ${p.fazenda}`
      : `${p.nome} · ${p.fazenda} (Inativo)`
  }

  function getMaeLabel(maeId: string | null): string {
    if (!maeId) return 'Mãe não informada'
    const mae = maeMap.get(maeId)
    if (!mae) return `Animal ${formatAnimalCode(maeId)}`
    return formatMaeResumo(mae)
  }

  function getCriaCode(criaId: string): string {
    const cria = bezerroMap.get(criaId) ?? maeMap.get(criaId)
    return cria ? formatAnimalCode(cria) : formatAnimalCode(criaId)
  }

  const filteredPartos = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = partos.filter((p) => {
      const mae = maeMap.get(p.mae_id)
      if (pastoFilter !== 'TODOS' && mae?.pasto_id !== pastoFilter) {
        return false
      }
      if (!q) return true

      const pastoObj = mae ? pastoMap.get(mae.pasto_id) : null
      const criasLinks = criasByParto.get(p.id) ?? []
      const criasMatch = criasLinks.some((cp) => {
        const cria = bezerroMap.get(cp.cria_id) ?? maeMap.get(cp.cria_id)
        const criaCode = cria ? formatAnimalCode(cria) : formatAnimalCode(cp.cria_id)
        return matchesAnimalCodeQuery(criaCode, q)
      })

      return (
        p.id.toLowerCase().includes(q) ||
        formatShortEventId(p.id).toLowerCase().includes(q) ||
        formatIsoDatePtBr(p.data_parto).toLowerCase().includes(q) ||
        (mae != null && matchesAnimalCodeQuery(mae.codigo_identificacao, q)) ||
        (mae?.numero_matriz != null && String(mae.numero_matriz).includes(q)) ||
        (p.numero_matriz_atribuido != null &&
          String(p.numero_matriz_atribuido).includes(q)) ||
        (pastoObj?.nome.toLowerCase().includes(q) ?? false) ||
        (pastoObj?.fazenda.toLowerCase().includes(q) ?? false) ||
        criasMatch
      )
    })

    return [...filtered].sort((a, b) => {
      const cmp =
        partoSortField === 'data_parto'
          ? a.data_parto.localeCompare(b.data_parto) ||
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          : new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      return partoSortDir === 'asc' ? cmp : -cmp
    })
  }, [
    partos,
    search,
    pastoFilter,
    partoSortField,
    partoSortDir,
    maeMap,
    bezerroMap,
    pastoMap,
    criasByParto,
  ])

  const filteredBezerros = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bezerros.filter((b) => {
      if (origemFilter !== 'TODAS' && b.origem_cadastro !== origemFilter) {
        return false
      }
      if (sexoFilter !== 'TODOS' && b.sexo !== sexoFilter) {
        return false
      }
      if (racaFilter !== 'TODAS' && b.raca_id !== racaFilter) {
        return false
      }
      if (pastoFilter !== 'TODOS' && b.pasto_id !== pastoFilter) {
        return false
      }
      if (!q) return true

      const racaNome = racaMap.get(b.raca_id)?.nome.toLowerCase() ?? ''
      const pastoObj = pastoMap.get(b.pasto_id)
      const mae = b.mae_id ? maeMap.get(b.mae_id) : null
      const parto = partoByCriaId.get(b.id)

      return (
        matchesAnimalCodeQuery(b.codigo_identificacao, q) ||
        racaNome.includes(q) ||
        (pastoObj?.nome.toLowerCase().includes(q) ?? false) ||
        (pastoObj?.fazenda.toLowerCase().includes(q) ?? false) ||
        (mae?.numero_matriz != null && String(mae.numero_matriz).includes(q)) ||
        (mae != null && matchesAnimalCodeQuery(mae.codigo_identificacao, q)) ||
        (parto ? formatIsoDatePtBr(parto.data_parto).includes(q) : false)
      )
    })
  }, [
    bezerros,
    origemFilter,
    sexoFilter,
    racaFilter,
    pastoFilter,
    search,
    racaMap,
    pastoMap,
    maeMap,
    partoByCriaId,
  ])

  const filteredMatrizesStatus = useMemo(() => {
    const q = search.trim().toLowerCase()
    return matrizesOptions.filter((m) => {
      if (statusAoPeFilter === 'COM_CRIA' && !m.com_bezerro_ao_pe) {
        return false
      }
      if (statusAoPeFilter === 'SEM_CRIA' && m.com_bezerro_ao_pe) {
        return false
      }
      if (racaFilter !== 'TODAS' && m.raca_id !== racaFilter) {
        return false
      }
      if (pastoFilter !== 'TODOS' && m.pasto_id !== pastoFilter) {
        return false
      }
      if (!q) return true

      const racaNome = racaMap.get(m.raca_id)?.nome.toLowerCase() ?? ''
      const pastoObj = pastoMap.get(m.pasto_id)

      return (
        matchesAnimalCodeQuery(m.codigo_identificacao, q) ||
        (m.numero_matriz != null && String(m.numero_matriz).includes(q)) ||
        racaNome.includes(q) ||
        (pastoObj?.nome.toLowerCase().includes(q) ?? false) ||
        (pastoObj?.fazenda.toLowerCase().includes(q) ?? false)
      )
    })
  }, [
    matrizesOptions,
    statusAoPeFilter,
    racaFilter,
    pastoFilter,
    search,
    racaMap,
    pastoMap,
  ])

  const activeListLength =
    activeTab === 'partos'
      ? filteredPartos.length
      : activeTab === 'bezerros'
        ? filteredBezerros.length
        : filteredMatrizesStatus.length

  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const paginatedPartos = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredPartos.slice(start, start + PAGE_SIZE)
  }, [filteredPartos, safePage])

  const paginatedBezerros = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredBezerros.slice(start, start + PAGE_SIZE)
  }, [filteredBezerros, safePage])

  const paginatedMatrizes = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredMatrizesStatus.slice(start, start + PAGE_SIZE)
  }, [filteredMatrizesStatus, safePage])

  const selectedDrawerParto = useMemo(
    () =>
      drawer?.kind === 'parto' ? (partoMap.get(drawer.partoId) ?? null) : null,
    [drawer, partoMap]
  )

  const selectedDrawerBezerro = useMemo(
    () =>
      drawer?.kind === 'bezerro'
        ? (bezerroMap.get(drawer.bezerroId) ?? null)
        : null,
    [drawer, bezerroMap]
  )

  function resetPage() {
    setPage(1)
  }

  function togglePartoSort(field: PartoSortField) {
    if (partoSortField === field) {
      setPartoSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setPartoSortField(field)
      setPartoSortDir('desc')
    }
    setPage(1)
  }

  function renderPartoSortIcon(field: PartoSortField) {
    if (partoSortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-55" />
    }
    return partoSortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
    )
  }

  async function reloadAll() {
    setRefreshing(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const [partosRes, criasPartoRes, bezerrosRes, maesRes, racasRes, pastosRes] =
        await Promise.all([
          supabase
            .from('partos')
            .select('*')
            .order('data_parto', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase.from('crias_parto').select('*'),
          supabase
            .from('animais')
            .select('*')
            .eq('categoria', 'BEZERRO_AO_PE')
            .order('created_at', { ascending: false }),
          supabase.rpc('ger_listar_maes_seletor_nascimentos'),
          supabase.rpc('ger_listar_racas_seletor_nascimentos'),
          supabase.rpc('ger_listar_pastos_seletor_nascimentos'),
        ])

      const firstErr =
        partosRes.error ??
        criasPartoRes.error ??
        bezerrosRes.error ??
        maesRes.error ??
        racasRes.error ??
        pastosRes.error

      if (firstErr) {
        if (firstErr.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setErrorMsg(
          mapNascimentoError(
            firstErr,
            'Não foi possível atualizar o módulo de nascimentos.'
          )
        )
        return
      }

      setPartos(partosRes.data ?? [])
      setCriasParto(criasPartoRes.data ?? [])
      setBezerros(bezerrosRes.data ?? [])
      setMaes(maesRes.data ?? [])
      setRacas(racasRes.data ?? [])
      setPastos(pastosRes.data ?? [])
      router.refresh()
    } catch {
      setErrorMsg('Falha de comunicação ao consultar os dados de nascimentos.')
    } finally {
      setRefreshing(false)
    }
  }

  function openPartoModal() {
    const defaultMae = matrizesOptions[0] ?? solteirasOptions[0] ?? null
    const defaultRaca =
      (defaultMae && activeRacas.some((r) => r.id === defaultMae.raca_id)
        ? defaultMae.raca_id
        : activeRacas[0]?.id) ?? ''

    setFormMaeId(defaultMae?.id ?? '')
    setFormDataParto(getTodayIsoDate())
    setFormCrias([{ sexo: 'F', racaId: defaultRaca }])
    setFormIdemKey(generateIdempotencyKey())
    setModalError(null)
    setModal({ kind: 'parto' })
  }

  function openLegadoModal() {
    const defaultMatriz = matrizesOptions[0] ?? null
    const defaultRaca =
      (defaultMatriz && activeRacas.some((r) => r.id === defaultMatriz.raca_id)
        ? defaultMatriz.raca_id
        : activeRacas[0]?.id) ?? ''

    setFormMaeId(defaultMatriz?.id ?? '')
    setFormSexoLegado('F')
    setFormRacaLegado(defaultRaca)
    setFormDiaLegado('')
    setFormMesLegado('')
    setFormIdemKey(generateIdempotencyKey())
    setModalError(null)
    setModal({ kind: 'legado' })
  }

  function closeModal() {
    if (submitting) return
    setModalError(null)
    setModal(null)
  }

  function addCriaRow() {
    if (formCrias.length >= 5) return
    const fallbackRaca =
      (selectedModalMother &&
      activeRacas.some((r) => r.id === selectedModalMother.raca_id)
        ? selectedModalMother.raca_id
        : activeRacas[0]?.id) ?? ''
    setFormCrias((prev) => [...prev, { sexo: 'M', racaId: fallbackRaca }])
  }

  function removeCriaRow(index: number) {
    if (formCrias.length <= 1) return
    setFormCrias((prev) => prev.filter((_, idx) => idx !== index))
  }

  function updateCriaRow(index: number, patch: Partial<CriaPartoInput>) {
    setFormCrias((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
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

  async function handleConfirmModal() {
    if (!modal || submitting) return
    setModalError(null)
    setErrorMsg(null)
    setFeedback(null)
    setSubmitting(true)

    try {
      const supabase = createClient()

      if (modal.kind === 'parto') {
        if (!formMaeId) {
          setModalError('Selecione a mãe para registrar o parto.')
          return
        }

        const dateCheck = validateDataParto(formDataParto)
        if (dateCheck.error || !dateCheck.isoDate) {
          setModalError(dateCheck.error ?? 'Data do parto inválida.')
          return
        }

        const criasCheck = validateCriasInput(formCrias)
        if (criasCheck) {
          setModalError(criasCheck)
          return
        }

        const { data, error } = await supabase.rpc('ger_registrar_nascimento', {
          p_mae_id: formMaeId,
          p_data_parto: dateCheck.isoDate,
          p_crias: formCrias.map((c) => ({
            sexo: c.sexo,
            raca_id: c.racaId,
          })),
          p_chave_idempotencia: formIdemKey || generateIdempotencyKey(),
        })

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapNascimentoError(
              error,
              'Não foi possível registrar o nascimento.'
            )
          )
          return
        }

        const result = (data ?? {}) as {
          parto_id?: string
          promoveu_mae?: boolean
          numero_matriz_atribuido?: number | null
          crias_ids?: string[]
          crias_codigos?: string[]
          idempotente?: boolean
        }

        await reloadAll()
        setModal(null)

        const qtd = Array.isArray(result.crias_ids)
          ? result.crias_ids.length
          : formCrias.length
        const codigosLabel =
          Array.isArray(result.crias_codigos) && result.crias_codigos.length > 0
            ? ` (${result.crias_codigos.join(', ')})`
            : ''

        if (result.promoveu_mae && result.numero_matriz_atribuido != null) {
          setFeedback(
            `Nascimento registrado com ${qtd} cria(s)${codigosLabel} em ${formatIsoDatePtBr(dateCheck.isoDate)}. A fêmea foi promovida atomicamente para Matriz nº ${result.numero_matriz_atribuido}.`
          )
        } else {
          setFeedback(
            `Parto em ${formatIsoDatePtBr(dateCheck.isoDate)} registrado com ${qtd} bezerro(s) ao pé${codigosLabel} no mesmo pasto da matriz.`
          )
        }

        if (result.parto_id) {
          setDrawer({ kind: 'parto', partoId: result.parto_id })
        }
      } else {
        if (!formMaeId) {
          setModalError('Selecione uma matriz existente para a cria legada.')
          return
        }
        if (!formRacaLegado) {
          setModalError('Selecione uma raça cadastrada e ativa.')
          return
        }

        const birthCheck = validateBirthDayMonth(formDiaLegado, formMesLegado)
        if (birthCheck.error) {
          setModalError(birthCheck.error)
          return
        }

        const { data, error } = await supabase.rpc(
          'ger_cadastrar_cria_legada_ao_pe',
          {
            p_mae_id: formMaeId,
            p_sexo: formSexoLegado,
            p_raca_id: formRacaLegado,
            p_dia_nascimento: birthCheck.dia ?? (null as unknown as number),
            p_mes_nascimento: birthCheck.mes ?? (null as unknown as number),
            p_chave_idempotencia: formIdemKey || generateIdempotencyKey(),
          }
        )

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapNascimentoError(
              error,
              'Não foi possível cadastrar a cria legada ao pé.'
            )
          )
          return
        }

        await reloadAll()
        setModal(null)
        setActiveTab('bezerros')
        setFeedback(
          `Cria legada ao pé ${data ? formatAnimalCode(data) : ''} cadastrada com sucesso (sem criação de parto fictício).`
        )
        if (data?.id) {
          setDrawer({ kind: 'bezerro', bezerroId: data.id })
        }
      }
    } catch {
      setModalError('Falha de comunicação ao processar o registro.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner da Tela */}
      <section className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">NASCIMENTO E BEZERRO AO PÉ · SPEC-05</p>
          <h1 className="font-display text-[34px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Nascimentos e Crias ao Pé
          </h1>
          <p
            className="mt-1 text-sm"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Registro transacional de partos, promoção atômica no 1º parto e
            cadastro inicial de crias legadas ao pé.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={reloadAll}
            disabled={refreshing}
            className="btn-outline inline-flex h-10 cursor-pointer items-center gap-2 px-4 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Atualizando...' : 'Atualizar'}</span>
          </button>

          <button
            type="button"
            onClick={openLegadoModal}
            className="btn-pine inline-flex h-10 cursor-pointer items-center gap-2 px-4 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Cria legada ao pé</span>
          </button>

          <button
            type="button"
            onClick={openPartoModal}
            className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5 whitespace-nowrap"
          >
            <CalfIcon className="h-4 w-4" aria-hidden="true" />
            <span>Registrar nascimento</span>
          </button>
        </div>
      </section>

      {/* 4 KPIs (.ikpi) */}
      <section className="grid grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab('partos')
            resetPage()
          }}
          className="flex cursor-pointer flex-col justify-between gap-1.5 rounded-[18px] border px-4 py-3.5 text-left transition"
          style={{
            background: 'var(--tile-peach)',
            borderColor:
              activeTab === 'partos'
                ? 'var(--accent-primary)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">PARTOS REGISTRADOS</span>
            <CalfIcon
              className="h-4 w-4"
              style={{ color: 'var(--accent-hover)' }}
            />
          </div>
          <div className="font-num text-[34px] text-[var(--ink-primary)]">
            {metrics.totalPartos}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Eventos reais com data completa
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('bezerros')
            resetPage()
          }}
          className="flex cursor-pointer flex-col justify-between gap-1.5 rounded-[18px] border px-4 py-3.5 text-left transition"
          style={{
            background: 'var(--tile-butter)',
            borderColor:
              activeTab === 'bezerros'
                ? 'var(--brasa-verde-pinho)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">BEZERROS AO PÉ</span>
            <Sparkles className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[34px] text-[var(--ink-primary)]">
            {metrics.totalBezerrosAoPe}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            {metrics.nascimentosAoPe} parto(s) · {metrics.legadosAoPe} legado(s)
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('maes')
            setStatusAoPeFilter('COM_CRIA')
            resetPage()
          }}
          className="flex cursor-pointer flex-col justify-between gap-1.5 rounded-[18px] border px-4 py-3.5 text-left transition"
          style={{
            background: 'var(--tile-mint)',
            borderColor:
              activeTab === 'maes'
                ? 'var(--status-success)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">MATRIZES COM CRIA AO PÉ</span>
            <Award
              className="h-4 w-4"
              style={{ color: 'var(--status-success)' }}
            />
          </div>
          <div className="font-num text-[34px] text-[var(--ink-primary)]">
            {metrics.matrizesComCria}
            <span className="ml-1.5 text-lg text-[var(--ink-muted)]">
              / {metrics.totalMatrizes}
            </span>
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Status derivado em tempo real
          </span>
        </button>

        <article
          className="flex flex-col justify-between gap-1.5 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3.5"
          style={{ background: 'var(--tile-sand)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">SOLTEIRAS ELEGÍVEIS</span>
            <Award className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[34px] text-[var(--ink-primary)]">
            {metrics.solteirasElegiveis}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Promovidas a matriz no 1º parto
          </span>
        </article>
      </section>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[16px] border border-[rgba(42,107,86,0.22)] bg-[var(--tile-mint)] px-4 py-3 text-sm text-[var(--ink-primary)]"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2
              className="h-4 w-4 shrink-0"
              style={{ color: 'var(--status-success)' }}
            />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="btn-ghost cursor-pointer px-2 py-1 text-xs"
            aria-label="Fechar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[16px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="btn-ghost cursor-pointer px-2 py-1 text-xs"
            aria-label="Fechar erro"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Card Bento Principal com Sub-Abas Underline */}
      <section className="bento-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-3">
          <nav aria-label="Sections" className="flex items-center gap-5">
            {(
              [
                ['partos', `Partos registrados (${metrics.totalPartos})`],
                ['bezerros', `Bezerros ao pé (${metrics.totalBezerrosAoPe})`],
                ['maes', `Status das matrizes (${metrics.totalMatrizes})`],
              ] as const
            ).map(([key, label]) => {
              const isActive = activeTab === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setActiveTab(key)
                    resetPage()
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className="cursor-pointer border-b-2 pb-2 text-sm font-semibold transition"
                  style={
                    isActive
                      ? {
                          borderColor: 'var(--accent-primary)',
                          color: 'var(--ink-primary)',
                        }
                      : {
                          borderColor: 'transparent',
                          color: 'var(--ink-muted)',
                        }
                  }
                >
                  {label}
                </button>
              )
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            {activeTab === 'bezerros' && (
              <>
                <select
                  value={origemFilter}
                  onChange={(e) => {
                    setOrigemFilter(e.target.value as OrigemBezerroFilter)
                    resetPage()
                  }}
                  aria-label="Filtrar por origem"
                  className="input-well h-10 w-44 text-sm"
                >
                  <option value="TODAS">Todas origens</option>
                  <option value="NASCIMENTO">Parto / Nascimento</option>
                  <option value="LEGADO">Legado ao pé</option>
                </select>
                <select
                  value={sexoFilter}
                  onChange={(e) => {
                    setSexoFilter(e.target.value as SexoFilter)
                    resetPage()
                  }}
                  aria-label="Filtrar por sexo"
                  className="input-well h-10 w-36 text-sm"
                >
                  <option value="TODOS">Todos sexos</option>
                  <option value="F">Fêmea</option>
                  <option value="M">Macho</option>
                </select>
                <select
                  value={racaFilter}
                  onChange={(e) => {
                    setRacaFilter(e.target.value)
                    resetPage()
                  }}
                  aria-label="Filtrar por raça"
                  className="input-well h-10 w-40 text-sm"
                >
                  <option value="TODAS">Todas raças</option>
                  {racas.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.ativo ? r.nome : `${r.nome} (Inativa)`}
                    </option>
                  ))}
                </select>
              </>
            )}

            {activeTab === 'maes' && (
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['TODAS', 'Todas'],
                    ['COM_CRIA', 'Com cria ao pé'],
                    ['SEM_CRIA', 'Sem cria ao pé'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={statusAoPeFilter === val}
                    onClick={() => {
                      setStatusAoPeFilter(val)
                      resetPage()
                    }}
                    className="chip-btn cursor-pointer px-3 py-1.5 text-xs whitespace-nowrap"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <select
              value={pastoFilter}
              onChange={(e) => {
                setPastoFilter(e.target.value)
                resetPage()
              }}
              aria-label="Filtrar por pasto"
              className="input-well h-10 w-52 text-sm"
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

            <div className="relative w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  resetPage()
                }}
                placeholder="Buscar matriz, ID (#M00001), data..."
                aria-label="Buscar nascimentos"
                className="input-well h-10 pl-10 text-sm"
              />
            </div>
          </div>
        </div>

        {/* ABA 1 — PARTOS REGISTRADOS */}
        {activeTab === 'partos' &&
          (partos.length === 0 ? (
            <div className="rounded-[18px] bg-[var(--tile-sand)] p-8 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum parto registrado ainda
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Registre um parto com data completa ou cadastre uma cria legada
                já ao pé sem inventar data histórica.
              </p>
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openLegadoModal}
                  className="btn-pine inline-flex h-10 cursor-pointer items-center gap-2 px-4"
                >
                  <Plus className="h-4 w-4" />
                  <span>Cria legada ao pé</span>
                </button>
                <button
                  type="button"
                  onClick={openPartoModal}
                  className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5"
                >
                  <CalfIcon className="h-4 w-4" />
                  <span>Registrar nascimento</span>
                </button>
              </div>
            </div>
          ) : filteredPartos.length === 0 ? (
            <div className="rounded-[18px] bg-[var(--tile-sand)] p-8 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum parto encontrado
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Ajuste o filtro de pasto ou o termo pesquisado.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => togglePartoSort('data_parto')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Data do parto</span>
                        {renderPartoSortIcon('data_parto')}
                      </button>
                    </th>
                    <th className="eyebrow py-3 pr-4">Mãe</th>
                    <th className="eyebrow py-3 pr-4">Promoção 1º parto</th>
                    <th className="eyebrow py-3 pr-4">Cria(s)</th>
                    <th className="eyebrow py-3 pr-4">Pasto herdado</th>
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => togglePartoSort('created_at')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Registrado em</span>
                        {renderPartoSortIcon('created_at')}
                      </button>
                    </th>
                    <th className="eyebrow py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {paginatedPartos.map((parto) => {
                    const mae = maeMap.get(parto.mae_id)
                    const links = criasByParto.get(parto.id) ?? []
                    return (
                      <tr
                        key={parto.id}
                        className="transition hover:bg-[rgba(230,221,208,0.28)]"
                      >
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                              {formatIsoDatePtBr(parto.data_parto)}
                            </span>
                            <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              Parto {formatShortEventId(parto.id)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                            {getMaeLabel(parto.mae_id)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          {parto.promoveu_mae ? (
                            <span
                              className="status-pill"
                              style={{
                                background: 'var(--tile-mint)',
                                color: 'var(--status-success)',
                              }}
                            >
                              Promovida → Nº {parto.numero_matriz_atribuido}
                            </span>
                          ) : (
                            <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                              Matriz mantida
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-meta rounded-full bg-[var(--tile-butter)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink-primary)]">
                              {links.length}{' '}
                              {links.length > 1 ? 'crias (gêmeos)' : 'cria'}
                            </span>
                            {links.map((cp) => (
                              <span
                                key={cp.cria_id}
                                className="font-mono-meta text-xs text-[var(--ink-secondary)]"
                              >
                                {getCriaCode(cp.cria_id)}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="inline-flex items-center rounded-full bg-[var(--tile-sand)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                            {mae ? getPastoLabel(mae.pasto_id) : '—'}
                          </span>
                        </td>
                        <td className="font-mono-meta py-3.5 pr-4 text-xs whitespace-nowrap text-[var(--ink-secondary)]">
                          {formatDateTimePtBr(parto.created_at)}
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setCopiedId(false)
                              setDrawer({ kind: 'parto', partoId: parto.id })
                            }}
                            className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Ver parto</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {/* ABA 2 — BEZERROS AO PÉ */}
        {activeTab === 'bezerros' &&
          (bezerros.length === 0 ? (
            <div className="rounded-[18px] bg-[var(--tile-sand)] p-8 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum bezerro ao pé ativo
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Os bezerros registrados em novos partos ou como crias legadas já
                ao pé aparecerão aqui com vínculo materno e pasto herdado.
              </p>
            </div>
          ) : filteredBezerros.length === 0 ? (
            <div className="rounded-[18px] bg-[var(--tile-sand)] p-8 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum bezerro encontrado
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Ajuste os filtros de origem, sexo, raça, pasto ou pesquisa.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="eyebrow py-3 pr-4">ID da Cria</th>
                    <th className="eyebrow py-3 pr-4">Mãe</th>
                    <th className="eyebrow py-3 pr-4">Sexo</th>
                    <th className="eyebrow py-3 pr-4">Raça</th>
                    <th className="eyebrow py-3 pr-4">Origem</th>
                    <th className="eyebrow py-3 pr-4">Nascimento</th>
                    <th className="eyebrow py-3 pr-4">Pasto herdado</th>
                    <th className="eyebrow py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {paginatedBezerros.map((bezerro) => {
                    const parto = partoByCriaId.get(bezerro.id)
                    return (
                      <tr
                        key={bezerro.id}
                        className="transition hover:bg-[rgba(230,221,208,0.28)]"
                      >
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                              {formatAnimalCode(bezerro)}
                            </span>
                            <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              Bezerro ao pé
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                            {getMaeLabel(bezerro.mae_id)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <span className="font-medium text-[var(--ink-primary)]">
                            {formatSexoLabel(bezerro.sexo)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="font-medium text-[var(--ink-primary)]">
                            {getRacaName(bezerro.raca_id)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <span
                            className="status-pill"
                            style={
                              bezerro.origem_cadastro === 'NASCIMENTO'
                                ? {
                                    background: 'var(--tile-mint)',
                                    color: 'var(--status-success)',
                                  }
                                : {
                                    background: 'var(--tile-butter)',
                                    color: 'var(--accent-hover)',
                                  }
                            }
                          >
                            {bezerro.origem_cadastro === 'LEGADO'
                              ? 'Legado ao pé'
                              : formatOrigemLabel(bezerro.origem_cadastro)}
                          </span>
                        </td>
                        <td className="font-mono-meta py-3.5 pr-4 text-xs whitespace-nowrap text-[var(--ink-secondary)]">
                          {parto
                            ? formatIsoDatePtBr(parto.data_parto)
                            : bezerro.dia_nascimento && bezerro.mes_nascimento
                              ? `${formatBirthDayMonth(bezerro.dia_nascimento, bezerro.mes_nascimento)} (legado)`
                              : 'Desconhecido (legado)'}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="inline-flex items-center rounded-full bg-[var(--tile-sand)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                            {getPastoLabel(bezerro.pasto_id)}
                          </span>
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setCopiedId(false)
                              setDrawer({
                                kind: 'bezerro',
                                bezerroId: bezerro.id,
                              })
                            }}
                            className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Ver ficha</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {/* ABA 3 — STATUS DERIVADO DAS MATRIZES */}
        {activeTab === 'maes' &&
          (matrizesOptions.length === 0 ? (
            <div className="rounded-[18px] bg-[var(--tile-sand)] p-8 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhuma matriz cadastrada ou promovida
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Cadastre matrizes existentes em Matrizes ou registre o 1º parto
                de uma fêmea solteira.
              </p>
            </div>
          ) : filteredMatrizesStatus.length === 0 ? (
            <div className="rounded-[18px] bg-[var(--tile-sand)] p-8 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhuma matriz encontrada
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Ajuste os filtros de status ao pé, pasto ou pesquisa.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="eyebrow py-3 pr-4">Matriz</th>
                    <th className="eyebrow py-3 pr-4">Status derivado ao pé</th>
                    <th className="eyebrow py-3 pr-4">Crias ao pé atuais</th>
                    <th className="eyebrow py-3 pr-4">Total histórico</th>
                    <th className="eyebrow py-3 pr-4">Raça</th>
                    <th className="eyebrow py-3">Pasto atual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {paginatedMatrizes.map((m) => (
                    <tr
                      key={m.id}
                      className="transition hover:bg-[rgba(230,221,208,0.28)]"
                    >
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                            Matriz nº {m.numero_matriz}
                          </span>
                          <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                            ID {formatAnimalCode(m)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <span
                          className="status-pill"
                          style={
                            m.com_bezerro_ao_pe
                              ? {
                                  background: 'var(--tile-mint)',
                                  color: 'var(--status-success)',
                                }
                              : {
                                  background: 'var(--surface-subtle)',
                                  color: 'var(--ink-secondary)',
                                }
                          }
                        >
                          {m.com_bezerro_ao_pe
                            ? 'Com bezerro ao pé'
                            : 'Sem bezerro ao pé'}
                        </span>
                      </td>
                      <td className="font-mono-meta py-3.5 pr-4 font-bold text-[var(--ink-primary)]">
                        {m.crias_ao_pe_count}
                      </td>
                      <td className="font-mono-meta py-3.5 pr-4 text-[var(--ink-secondary)]">
                        {m.total_crias_count}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="font-medium text-[var(--ink-primary)]">
                          {getRacaName(m.raca_id)}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <span className="inline-flex items-center rounded-full bg-[var(--tile-sand)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                          {getPastoLabel(m.pasto_id)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {/* Paginação compartilhada */}
        {activeListLength > 0 && (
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

      {/* Drawer Lateral Direito — Detalhes do Parto */}
      {selectedDrawerParto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-parto-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[520px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
              <div>
                <p className="eyebrow">DETALHES DO PARTO · SPEC-05</p>
                <h2
                  id="drawer-parto-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Parto {formatIsoDatePtBr(selectedDrawerParto.data_parto)} (
                  {formatShortEventId(selectedDrawerParto.id)})
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {selectedDrawerParto.promoveu_mae ? (
                    <span
                      className="status-pill"
                      style={{
                        background: 'var(--tile-mint)',
                        color: 'var(--status-success)',
                      }}
                    >
                      1º parto · Matriz nº{' '}
                      {selectedDrawerParto.numero_matriz_atribuido}
                    </span>
                  ) : (
                    <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                      Matriz existente mantida
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="rbtn h-9 w-9 shrink-0 cursor-pointer"
                aria-label="Fechar detalhes do parto"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="bento-card space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">ID DO PARTO</span>
                  <button
                    type="button"
                    onClick={() => handleCopyId(selectedDrawerParto.id)}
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
                  {selectedDrawerParto.id}
                </p>
              </div>

              <div className="bento-card grid grid-cols-2 gap-4 p-5 text-sm">
                <div>
                  <span className="eyebrow text-[11px]">MÃE VINCULADA</span>
                  <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                    {getMaeLabel(selectedDrawerParto.mae_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">DATA DO PARTO</span>
                  <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                    {formatIsoDatePtBr(selectedDrawerParto.data_parto)}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">
                    PASTO HERDADO PELA(S) CRIA(S)
                  </span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {(() => {
                      const mae = maeMap.get(selectedDrawerParto.mae_id)
                      return mae ? getPastoLabel(mae.pasto_id) : '—'
                    })()}
                  </p>
                </div>
              </div>

              <div className="bento-card space-y-3 p-5">
                <span className="eyebrow block">
                  CRIA(S) VINCULADA(S) AO PARTO
                </span>
                {(criasByParto.get(selectedDrawerParto.id) ?? []).map((cp) => {
                  const cria = bezerroMap.get(cp.cria_id)
                  return (
                    <div
                      key={cp.cria_id}
                      className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--tile-sand)] p-3.5"
                    >
                      <div>
                        <p className="font-mono-meta text-xs font-bold text-[var(--ink-primary)]">
                          {getCriaCode(cp.cria_id)} ·{' '}
                          {cria
                            ? `${formatSexoLabel(cria.sexo)} · ${getRacaName(cria.raca_id)}`
                            : 'Bezerro vinculado'}
                        </p>
                      </div>
                      {cria && (
                        <button
                          type="button"
                          onClick={() =>
                            setDrawer({ kind: 'bezerro', bezerroId: cria.id })
                          }
                          className="btn-outline h-8 cursor-pointer px-3 text-xs"
                        >
                          Ficha
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                Registrado em: {formatDateTimePtBr(selectedDrawerParto.created_at)}
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-4">
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="btn-outline h-10 cursor-pointer px-4 text-sm"
              >
                Fechar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Drawer Lateral Direito — Ficha do Bezerro ao Pé */}
      {selectedDrawerBezerro && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-bezerro-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[520px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
              <div>
                <p className="eyebrow">FICHA DO BEZERRO AO PÉ · SPEC-05</p>
                <h2
                  id="drawer-bezerro-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Cria {formatAnimalCode(selectedDrawerBezerro)}
                </h2>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className="status-pill"
                    style={{
                      background: 'var(--tile-butter)',
                      color: 'var(--accent-hover)',
                    }}
                  >
                    Bezerro ao pé
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                    {formatSexoLabel(selectedDrawerBezerro.sexo)}
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                    {selectedDrawerBezerro.origem_cadastro === 'LEGADO'
                      ? 'Legado ao pé'
                      : 'Parto / Nascimento'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="rbtn h-9 w-9 shrink-0 cursor-pointer"
                aria-label="Fechar ficha da cria"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="bento-card space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">ID PERMANENTE DA CRIA</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyId(formatAnimalCode(selectedDrawerBezerro))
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
                  {formatAnimalCode(selectedDrawerBezerro)}
                </p>
              </div>

              <div className="bento-card grid grid-cols-2 gap-4 p-5 text-sm">
                <div>
                  <span className="eyebrow text-[11px]">REFERÊNCIA MATERNA</span>
                  <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                    {getMaeLabel(selectedDrawerBezerro.mae_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">RAÇA</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getRacaName(selectedDrawerBezerro.raca_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">DATA DE NASCIMENTO</span>
                  <p className="font-mono-meta mt-1 font-semibold text-[var(--ink-primary)]">
                    {(() => {
                      const parto = partoByCriaId.get(selectedDrawerBezerro.id)
                      if (parto) return formatIsoDatePtBr(parto.data_parto)
                      if (
                        selectedDrawerBezerro.dia_nascimento &&
                        selectedDrawerBezerro.mes_nascimento
                      ) {
                        return `${formatBirthDayMonth(selectedDrawerBezerro.dia_nascimento, selectedDrawerBezerro.mes_nascimento)} (legado sem ano)`
                      }
                      return 'Desconhecido (dado legado)'
                    })()}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">NÚMERO DE MATRIZ</span>
                  <p className="font-mono-meta mt-1 text-xs text-[var(--ink-secondary)]">
                    {selectedDrawerBezerro.sexo === 'M'
                      ? 'Não aplicável (Macho)'
                      : 'Sem número próprio (atribuído apenas no 1º parto)'}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">
                    PASTO ATUAL (HERDADO DA MÃE)
                  </span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getPastoLabel(selectedDrawerBezerro.pasto_id)}
                  </p>
                </div>
              </div>

              <div className="rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-butter)] p-4 text-xs leading-relaxed text-[var(--ink-primary)]">
                <strong>Ciclo da cria ao pé:</strong> A referência materna serve
                apenas para exibição e rastreabilidade — não substitui o ID
                permanente do animal. O desmame e a mudança para Solteiro pertencem
                exclusivamente à próxima etapa (SPEC-06).
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-4">
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="btn-outline h-10 cursor-pointer px-4 text-sm"
              >
                Fechar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Modal Brasa — Registrar Nascimento / Parto */}
      {modal && modal.kind === 'parto' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-parto-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[620px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">PARTO E CRIA AO PÉ · SPEC-05</p>
                <h2
                  id="modal-parto-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Registrar nascimento
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="rbtn h-9 w-9 cursor-pointer"
                aria-label="Fechar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-7 py-5">
              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] p-3.5 text-sm font-medium text-[var(--status-danger)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="parto-mae" className="eyebrow block">
                  MÃE (MATRIZ OU FÊMEA SOLTEIRA EM 1º PARTO) *
                </label>
                <select
                  id="parto-mae"
                  value={formMaeId}
                  onChange={(e) => {
                    const nextId = e.target.value
                    setFormMaeId(nextId)
                    const nextMother = maeMap.get(nextId)
                    if (
                      nextMother &&
                      activeRacas.some((r) => r.id === nextMother.raca_id)
                    ) {
                      setFormCrias((prev) =>
                        prev.map((c, idx) =>
                          idx === 0 ? { ...c, racaId: nextMother.raca_id } : c
                        )
                      )
                    }
                  }}
                  disabled={submitting}
                  className="input-well text-sm"
                >
                  {maes.length === 0 && (
                    <option value="">Nenhuma fêmea elegível cadastrada</option>
                  )}
                  {matrizesOptions.length > 0 && (
                    <optgroup label="Matrizes existentes">
                      {matrizesOptions.map((m) => (
                        <option key={m.id} value={m.id}>
                          Matriz nº {m.numero_matriz} ({formatAnimalCode(m)}
                          ) · {getRacaName(m.raca_id)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {solteirasOptions.length > 0 && (
                    <optgroup label="Fêmeas solteiras (1º parto — promove para matriz)">
                      {solteirasOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          Solteira {formatAnimalCode(s)} ·{' '}
                          {getRacaName(s.raca_id)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              {selectedModalMother && (
                <div
                  className="rounded-[14px] border p-3.5 text-xs"
                  style={
                    selectedModalMother.categoria === 'SOLTEIRO'
                      ? {
                          borderColor: 'rgba(240, 122, 46, 0.35)',
                          background: 'var(--tile-peach)',
                          color: 'var(--ink-primary)',
                        }
                      : {
                          borderColor: 'rgba(30, 74, 61, 0.12)',
                          background: 'var(--tile-sand)',
                          color: 'var(--ink-primary)',
                        }
                  }
                >
                  {selectedModalMother.categoria === 'SOLTEIRO' ? (
                    <p className="font-semibold">
                      1º parto detectado: esta fêmea solteira será promovida
                      atomicamente para <strong>MATRIZ</strong> com atribuição
                      do próximo número sequencial do contador global e mês/ano
                      do parto.
                    </p>
                  ) : (
                    <p className="font-semibold">
                      Matriz nº {selectedModalMother.numero_matriz} manterá seu
                      número próprio original (
                      {selectedModalMother.crias_ao_pe_count} cria(s) ao pé no
                      momento).
                    </p>
                  )}
                  <p className="font-mono-meta mt-1 text-[var(--ink-secondary)]">
                    Pasto herdado automaticamente pela(s) cria(s):{' '}
                    {getPastoLabel(selectedModalMother.pasto_id)}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="parto-data" className="eyebrow block">
                  DATA COMPLETA DO PARTO *
                </label>
                <input
                  id="parto-data"
                  type="date"
                  max={getTodayIsoDate()}
                  min="1900-01-01"
                  value={formDataParto}
                  onChange={(e) => setFormDataParto(e.target.value)}
                  disabled={submitting}
                  className="input-well"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">CRIAS DO PARTO (1 A 5) *</span>
                  <button
                    type="button"
                    onClick={addCriaRow}
                    disabled={submitting || formCrias.length >= 5}
                    className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Adicionar cria (gêmeos)</span>
                  </button>
                </div>

                {formCrias.map((cria, index) => (
                  <div
                    key={`cria-${index}`}
                    className="grid grid-cols-[1fr_1.4fr_auto] items-end gap-2.5 rounded-[14px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-sand)] p-3"
                  >
                    <div className="space-y-1">
                      <label
                        htmlFor={`cria-sexo-${index}`}
                        className="eyebrow block text-[11px]"
                      >
                        SEXO ({index + 1}ª CRIA)
                      </label>
                      <select
                        id={`cria-sexo-${index}`}
                        value={cria.sexo}
                        onChange={(e) =>
                          updateCriaRow(index, {
                            sexo: e.target.value as 'M' | 'F',
                          })
                        }
                        disabled={submitting}
                        className="input-well h-10 text-sm"
                      >
                        <option value="F">Fêmea</option>
                        <option value="M">Macho</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`cria-raca-${index}`}
                        className="eyebrow block text-[11px]"
                      >
                        RAÇA ({index + 1}ª CRIA)
                      </label>
                      <select
                        id={`cria-raca-${index}`}
                        value={cria.racaId}
                        onChange={(e) =>
                          updateCriaRow(index, { racaId: e.target.value })
                        }
                        disabled={submitting}
                        className="input-well h-10 text-sm"
                      >
                        {activeRacas.length === 0 && (
                          <option value="">Nenhuma raça ativa</option>
                        )}
                        {activeRacas.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCriaRow(index)}
                      disabled={submitting || formCrias.length <= 1}
                      aria-label={`Remover ${index + 1}ª cria`}
                      className="btn-outline inline-flex h-10 w-10 cursor-pointer items-center justify-center p-0 disabled:opacity-35"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-7 py-4">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="btn-outline h-10 cursor-pointer px-4 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmModal}
                disabled={submitting}
                className="btn-primary h-10 cursor-pointer px-5 text-sm"
              >
                {submitting ? 'Registrando...' : 'Confirmar nascimento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Brasa — Cadastro Inicial de Cria Legada ao Pé */}
      {modal && modal.kind === 'legado' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-legado-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[540px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">CADASTRO INICIAL LEGADO · SPEC-05</p>
                <h2
                  id="modal-legado-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Cadastrar cria legada ao pé
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="rbtn h-9 w-9 cursor-pointer"
                aria-label="Fechar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-7 py-5">
              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] p-3.5 text-sm font-medium text-[var(--status-danger)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="rounded-[14px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-butter)] p-3.5 text-xs text-[var(--ink-primary)]">
                Utilize este fluxo apenas para crias já ao pé existentes na
                implantação sem data completa conhecida. Não inventa parto nem
                data fictícia e herda automaticamente o pasto da matriz.
              </div>

              <div className="space-y-1.5">
                <label htmlFor="legado-mae" className="eyebrow block">
                  MATRIZ MÃE *
                </label>
                <select
                  id="legado-mae"
                  value={formMaeId}
                  onChange={(e) => setFormMaeId(e.target.value)}
                  disabled={submitting}
                  className="input-well text-sm"
                >
                  {matrizesOptions.length === 0 && (
                    <option value="">Nenhuma matriz existente</option>
                  )}
                  {matrizesOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      Matriz nº {m.numero_matriz} ({formatAnimalCode(m)}) ·{' '}
                      {getRacaName(m.raca_id)}
                    </option>
                  ))}
                </select>
                {selectedModalMother && (
                  <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
                    Pasto herdado pela cria:{' '}
                    {getPastoLabel(selectedModalMother.pasto_id)}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="legado-sexo" className="eyebrow block">
                    SEXO *
                  </label>
                  <select
                    id="legado-sexo"
                    value={formSexoLegado}
                    onChange={(e) =>
                      setFormSexoLegado(e.target.value as 'F' | 'M')
                    }
                    disabled={submitting}
                    className="input-well text-sm"
                  >
                    <option value="F">Fêmea</option>
                    <option value="M">Macho</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="legado-raca" className="eyebrow block">
                    RAÇA *
                  </label>
                  <select
                    id="legado-raca"
                    value={formRacaLegado}
                    onChange={(e) => setFormRacaLegado(e.target.value)}
                    disabled={submitting}
                    className="input-well text-sm"
                  >
                    {activeRacas.length === 0 && (
                      <option value="">Nenhuma raça ativa</option>
                    )}
                    {activeRacas.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="legado-dia" className="eyebrow block">
                    DIA NASCIMENTO (OPCIONAL)
                  </label>
                  <input
                    id="legado-dia"
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    value={formDiaLegado}
                    onChange={(e) => setFormDiaLegado(e.target.value)}
                    disabled={submitting}
                    placeholder="Deixe em branco se desconhecido"
                    className="input-well"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="legado-mes" className="eyebrow block">
                    MÊS NASCIMENTO (OPCIONAL)
                  </label>
                  <select
                    id="legado-mes"
                    value={formMesLegado}
                    onChange={(e) => setFormMesLegado(e.target.value)}
                    disabled={submitting}
                    className="input-well text-sm"
                  >
                    <option value="">Desconhecido (sem data)</option>
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={String(m.value)}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-7 py-4">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="btn-outline h-10 cursor-pointer px-4 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmModal}
                disabled={submitting}
                className="btn-primary h-10 cursor-pointer px-5 text-sm"
              >
                {submitting ? 'Salvando...' : 'Salvar cria legada'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
