'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  RefreshCw,
  Search,
  Sprout,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'
import {
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  getTodayIsoDate,
  mapDesmameError,
  matchesAnimalCodeQuery,
  validateDataDesmame,
} from '@/lib/desmames/validation'

type DesmameRow = Tables<'desmames'>
type AnimalRow = Tables<'animais'>
type MaeOption =
  Database['public']['Functions']['ger_listar_maes_seletor_desmames']['Returns'][number]
type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_desmames']['Returns'][number]
type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_desmames']['Returns'][number]
type OrigemNascimentoRow =
  Database['public']['Functions']['ger_listar_origens_nascimento_desmames']['Returns'][number]

interface DesmamesClientProps {
  initialDesmames: DesmameRow[]
  initialBezerros: AnimalRow[]
  initialSolteiros: AnimalRow[]
  initialMaes: MaeOption[]
  initialRacas: RacaOption[]
  initialPastos: PastoOption[]
  initialOrigens: OrigemNascimentoRow[]
  initialError?: string | null
}

type ActiveTab = 'ao_pe' | 'desmames' | 'solteiros'
type OrigemFilter = 'TODAS' | 'NASCIMENTO' | 'LEGADO'
type OrigemSolteiroFilter = 'TODOS' | 'DESMAMADOS' | 'LEGAIS_INICIAIS'
type SexoFilter = 'TODOS' | 'F' | 'M'
type DesmameSortField = 'data_desmame' | 'created_at'
type SortDirection = 'asc' | 'desc'

type ModalState = { kind: 'desmamar'; preselectedCriaId?: string } | null

type DrawerState =
  | { kind: 'animal'; animalId: string }
  | { kind: 'desmame'; desmameId: string }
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

export function DesmamesClient({
  initialDesmames,
  initialBezerros,
  initialSolteiros,
  initialMaes,
  initialRacas,
  initialPastos,
  initialOrigens,
  initialError = null,
}: DesmamesClientProps) {
  const router = useRouter()

  const [desmames, setDesmames] = useState<DesmameRow[]>(initialDesmames)
  const [bezerros, setBezerros] = useState<AnimalRow[]>(initialBezerros)
  const [solteiros, setSolteiros] = useState<AnimalRow[]>(initialSolteiros)
  const [maes, setMaes] = useState<MaeOption[]>(initialMaes)
  const [racas, setRacas] = useState<RacaOption[]>(initialRacas)
  const [pastos, setPastos] = useState<PastoOption[]>(initialPastos)
  const [origens, setOrigens] = useState<OrigemNascimentoRow[]>(initialOrigens)

  const [activeTab, setActiveTab] = useState<ActiveTab>('ao_pe')
  const [sexoFilter, setSexoFilter] = useState<SexoFilter>('TODOS')
  const [origemFilter, setOrigemFilter] = useState<OrigemFilter>('TODAS')
  const [origemSolteiroFilter, setOrigemSolteiroFilter] =
    useState<OrigemSolteiroFilter>('TODOS')
  const [racaFilter, setRacaFilter] = useState<string>('TODAS')
  const [pastoFilter, setPastoFilter] = useState<string>('TODOS')
  const [search, setSearch] = useState('')
  const [desmameSortField, setDesmameSortField] =
    useState<DesmameSortField>('data_desmame')
  const [desmameSortDir, setDesmameSortDir] = useState<SortDirection>('desc')
  const [page, setPage] = useState(1)

  const [drawer, setDrawer] = useState<DrawerState>(null)
  const [copiedId, setCopiedId] = useState(false)

  const [modal, setModal] = useState<ModalState>(null)
  const [formCriaId, setFormCriaId] = useState('')
  const [formDataDesmame, setFormDataDesmame] = useState(getTodayIsoDate)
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

  const origemByCriaId = useMemo(() => {
    const map = new Map<string, OrigemNascimentoRow>()
    for (const o of origens) map.set(o.cria_id, o)
    return map
  }, [origens])

  const desmameByCriaId = useMemo(() => {
    const map = new Map<string, DesmameRow>()
    for (const d of desmames) map.set(d.cria_id, d)
    return map
  }, [desmames])

  const desmameById = useMemo(() => {
    const map = new Map<string, DesmameRow>()
    for (const d of desmames) map.set(d.id, d)
    return map
  }, [desmames])

  const animalMap = useMemo(() => {
    const map = new Map<string, AnimalRow>()
    for (const b of bezerros) map.set(b.id, b)
    for (const s of solteiros) map.set(s.id, s)
    return map
  }, [bezerros, solteiros])

  const metrics = useMemo(() => {
    const totalBezerrosAoPe = bezerros.length
    const totalDesmames = desmames.length
    const totalSolteiros = solteiros.length
    const matrizesComCria = maes.filter(
      (m) => m.categoria === 'MATRIZ' && m.com_bezerro_ao_pe
    ).length
    const solteirosDesmamados = solteiros.filter((s) =>
      desmameByCriaId.has(s.id)
    ).length
    return {
      totalBezerrosAoPe,
      totalDesmames,
      totalSolteiros,
      solteirosDesmamados,
      matrizesComCria,
    }
  }, [bezerros, desmames, solteiros, maes, desmameByCriaId])

  const selectedModalCria = useMemo(
    () => (formCriaId ? (bezerros.find((b) => b.id === formCriaId) ?? null) : null),
    [formCriaId, bezerros]
  )

  const selectedModalMother = useMemo(
    () =>
      selectedModalCria?.mae_id
        ? (maeMap.get(selectedModalCria.mae_id) ?? null)
        : null,
    [selectedModalCria, maeMap]
  )

  const selectedModalOrigemNascimento = useMemo(
    () =>
      selectedModalCria
        ? (origemByCriaId.get(selectedModalCria.id) ?? null)
        : null,
    [selectedModalCria, origemByCriaId]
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
    if (!maeId) return 'Desconhecida (legado)'
    const mae = maeMap.get(maeId)
    if (!mae) return formatAnimalCode(maeId)
    if (mae.categoria === 'MATRIZ' && mae.numero_matriz != null) {
      return `Matriz nº ${mae.numero_matriz} · ${formatAnimalCode(mae)}`
    }
    return `Solteira ${formatAnimalCode(mae)}`
  }

  function getAnimalCodeById(animalId: string): string {
    const found = animalMap.get(animalId) ?? maeMap.get(animalId)
    return found ? formatAnimalCode(found) : formatAnimalCode(animalId)
  }

  function getAnimalBirthDisplay(animal: AnimalRow): string {
    const origemParto = origemByCriaId.get(animal.id)
    if (origemParto) {
      return `${formatIsoDatePtBr(origemParto.data_parto)} (Parto ${formatShortEventId(origemParto.parto_id)})`
    }
    const parcial = formatBirthDayMonth(
      animal.dia_nascimento,
      animal.mes_nascimento
    )
    return parcial === 'Não informado'
      ? 'Desconhecido (sem data inventada)'
      : `${parcial} (sem ano — legado)`
  }

  const filteredBezerros = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bezerros.filter((b) => {
      if (sexoFilter !== 'TODOS' && b.sexo !== sexoFilter) return false
      if (origemFilter !== 'TODAS' && b.origem_cadastro !== origemFilter) {
        return false
      }
      if (racaFilter !== 'TODAS' && b.raca_id !== racaFilter) return false
      if (pastoFilter !== 'TODOS' && b.pasto_id !== pastoFilter) return false
      if (!q) return true
      const maeTxt = getMaeLabel(b.mae_id).toLowerCase()
      const racaTxt = getRacaName(b.raca_id).toLowerCase()
      const pastoTxt = getPastoLabel(b.pasto_id).toLowerCase()
      return (
        matchesAnimalCodeQuery(b.codigo_identificacao, q) ||
        maeTxt.includes(q) ||
        racaTxt.includes(q) ||
        pastoTxt.includes(q)
      )
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    bezerros,
    sexoFilter,
    origemFilter,
    racaFilter,
    pastoFilter,
    search,
    maeMap,
    racaMap,
    pastoMap,
  ])

  const filteredDesmames = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = desmames.filter((d) => {
      const animal = animalMap.get(d.cria_id)
      if (sexoFilter !== 'TODOS' && animal && animal.sexo !== sexoFilter) {
        return false
      }
      if (
        origemFilter !== 'TODAS' &&
        animal &&
        animal.origem_cadastro !== origemFilter
      ) {
        return false
      }
      if (racaFilter !== 'TODAS' && animal && animal.raca_id !== racaFilter) {
        return false
      }
      if (pastoFilter !== 'TODOS' && animal && animal.pasto_id !== pastoFilter) {
        return false
      }
      if (!q) return true
      const criaCode = getAnimalCodeById(d.cria_id)
      const maeTxt = getMaeLabel(d.mae_id).toLowerCase()
      const racaTxt = animal ? getRacaName(animal.raca_id).toLowerCase() : ''
      const pastoTxt = animal ? getPastoLabel(animal.pasto_id).toLowerCase() : ''
      const dataBr = formatIsoDatePtBr(d.data_desmame).toLowerCase()
      return (
        d.id.toLowerCase().includes(q) ||
        formatShortEventId(d.id).toLowerCase().includes(q) ||
        matchesAnimalCodeQuery(criaCode, q) ||
        maeTxt.includes(q) ||
        racaTxt.includes(q) ||
        pastoTxt.includes(q) ||
        dataBr.includes(q)
      )
    })

    list.sort((a, b) => {
      const cmp =
        desmameSortField === 'data_desmame'
          ? a.data_desmame.localeCompare(b.data_desmame)
          : a.created_at.localeCompare(b.created_at)
      return desmameSortDir === 'asc' ? cmp : -cmp
    })
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    desmames,
    animalMap,
    sexoFilter,
    origemFilter,
    racaFilter,
    pastoFilter,
    search,
    desmameSortField,
    desmameSortDir,
    maeMap,
    racaMap,
    pastoMap,
  ])

  const filteredSolteiros = useMemo(() => {
    const q = search.trim().toLowerCase()
    return solteiros.filter((s) => {
      const desmame = desmameByCriaId.get(s.id) ?? null
      if (sexoFilter !== 'TODOS' && s.sexo !== sexoFilter) return false
      if (origemSolteiroFilter === 'DESMAMADOS' && !desmame) return false
      if (origemSolteiroFilter === 'LEGAIS_INICIAIS' && desmame) return false
      if (racaFilter !== 'TODAS' && s.raca_id !== racaFilter) return false
      if (pastoFilter !== 'TODOS' && s.pasto_id !== pastoFilter) return false
      if (!q) return true
      const maeTxt = getMaeLabel(s.mae_id).toLowerCase()
      const racaTxt = getRacaName(s.raca_id).toLowerCase()
      const pastoTxt = getPastoLabel(s.pasto_id).toLowerCase()
      return (
        matchesAnimalCodeQuery(s.codigo_identificacao, q) ||
        maeTxt.includes(q) ||
        racaTxt.includes(q) ||
        pastoTxt.includes(q)
      )
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    solteiros,
    desmameByCriaId,
    sexoFilter,
    origemSolteiroFilter,
    racaFilter,
    pastoFilter,
    search,
    maeMap,
    racaMap,
    pastoMap,
  ])

  const activeListLength =
    activeTab === 'ao_pe'
      ? filteredBezerros.length
      : activeTab === 'desmames'
        ? filteredDesmames.length
        : filteredSolteiros.length

  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const paginatedBezerros = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredBezerros.slice(start, start + PAGE_SIZE)
  }, [filteredBezerros, safePage])

  const paginatedDesmames = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredDesmames.slice(start, start + PAGE_SIZE)
  }, [filteredDesmames, safePage])

  const paginatedSolteiros = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredSolteiros.slice(start, start + PAGE_SIZE)
  }, [filteredSolteiros, safePage])

  const selectedDrawerAnimal =
    drawer?.kind === 'animal'
      ? (animalMap.get(drawer.animalId) ?? null)
      : null
  const selectedDrawerDesmame =
    drawer?.kind === 'desmame'
      ? (desmameById.get(drawer.desmameId) ?? null)
      : null

  async function reloadData() {
    setRefreshing(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const [
        desmamesRes,
        bezerrosRes,
        solteirosRes,
        maesRes,
        racasRes,
        pastosRes,
        origensRes,
      ] = await Promise.all([
        supabase
          .from('desmames')
          .select('*')
          .order('data_desmame', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('animais')
          .select('*')
          .eq('categoria', 'BEZERRO_AO_PE')
          .order('created_at', { ascending: false }),
        supabase
          .from('animais')
          .select('*')
          .eq('categoria', 'SOLTEIRO')
          .order('created_at', { ascending: false }),
        supabase.rpc('ger_listar_maes_seletor_desmames'),
        supabase.rpc('ger_listar_racas_seletor_desmames'),
        supabase.rpc('ger_listar_pastos_seletor_desmames'),
        supabase.rpc('ger_listar_origens_nascimento_desmames'),
      ])

      const firstError =
        desmamesRes.error ||
        bezerrosRes.error ||
        solteirosRes.error ||
        maesRes.error ||
        racasRes.error ||
        pastosRes.error ||
        origensRes.error

      if (firstError) {
        if (firstError.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setErrorMsg(firstError.message)
        return
      }

      setDesmames(desmamesRes.data ?? [])
      setBezerros(bezerrosRes.data ?? [])
      setSolteiros(solteirosRes.data ?? [])
      setMaes(maesRes.data ?? [])
      setRacas(racasRes.data ?? [])
      setPastos(pastosRes.data ?? [])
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

  function handleToggleDesmameSort(field: DesmameSortField) {
    if (desmameSortField === field) {
      setDesmameSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setDesmameSortField(field)
      setDesmameSortDir('desc')
    }
    setPage(1)
  }

  function renderDesmameSortIcon(field: DesmameSortField) {
    if (desmameSortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
    }
    return desmameSortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5" />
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

  function openDesmameModal(preselectedCriaId?: string) {
    const initialCria =
      preselectedCriaId && bezerros.some((b) => b.id === preselectedCriaId)
        ? preselectedCriaId
        : (bezerros[0]?.id ?? '')
    setFormCriaId(initialCria)
    setFormDataDesmame(getTodayIsoDate())
    setFormIdemKey(generateIdempotencyKey())
    setModalError(null)
    setModal({ kind: 'desmamar', preselectedCriaId })
  }

  function closeModal() {
    if (submitting) return
    setModalError(null)
    setModal(null)
  }

  async function handleSubmitDesmame(e: React.FormEvent) {
    e.preventDefault()
    if (!modal || submitting) return
    setModalError(null)
    setFeedback(null)
    setErrorMsg(null)

    if (!formCriaId) {
      setModalError('Selecione o bezerro ao pé a ser desmamado.')
      return
    }

    const birthIso = selectedModalOrigemNascimento?.data_parto ?? null
    const dateVal = validateDataDesmame(formDataDesmame, birthIso)
    if (dateVal.error || !dateVal.isoDate) {
      setModalError(dateVal.error ?? 'Data do desmame inválida.')
      return
    }

    setSubmitting(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('ger_registrar_desmame', {
        p_cria_id: formCriaId,
        p_data_desmame: dateVal.isoDate,
        p_chave_idempotencia: formIdemKey,
      })

      if (error) {
        if (error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setModalError(
          mapDesmameError(error, 'Não foi possível registrar o desmame.')
        )
        return
      }

      const payload =
        data && typeof data === 'object' && !Array.isArray(data)
          ? (data as {
              desmame_id?: string
              cria_id?: string
              cria_codigo_identificacao?: string | null
              numero_matriz_mae?: number | null
              crias_ao_pe_restantes?: number
              mae_com_bezerro_ao_pe?: boolean
              idempotente?: boolean
            })
          : null

      const criaShort =
        payload?.cria_codigo_identificacao ??
        getAnimalCodeById(payload?.cria_id ?? formCriaId)
      const maeText =
        payload?.numero_matriz_mae != null
          ? `Matriz nº ${payload.numero_matriz_mae} mantida com ${payload.crias_ao_pe_restantes ?? 0} cria(s) ao pé`
          : 'mãe preservada'

      setModal(null)
      await reloadData()
      setActiveTab('desmames')
      setPage(1)

      if (payload?.desmame_id) {
        setDrawer({ kind: 'desmame', desmameId: payload.desmame_id })
      }

      setFeedback(
        payload?.idempotente
          ? `Desmame já registrado anteriormente (reenvio protegido): cria ${criaShort} na categoria Solteiro, pasto preservado.`
          : `Desmame registrado com sucesso: cria ${criaShort} evoluiu de Bezerro ao pé para Solteiro em ${formatIsoDatePtBr(dateVal.isoDate)} mantendo identificação permanente e pasto (${maeText}).`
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
            DESMAME E GADO SOLTEIRO · TRANSIÇÃO DE CICLO DE VIDA (SPEC-06)
          </p>
          <h1 className="font-display text-[32px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Desmame e Gado Solteiro
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Registre o desmame de bezerros ao pé para a categoria{' '}
            <strong>Solteiro</strong> preservando identificação permanente, vínculo
            materno, histórico de parto e pasto atual.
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
            onClick={() => openDesmameModal()}
            disabled={bezerros.length === 0}
            className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5"
            title={
              bezerros.length === 0
                ? 'Não há bezerros ao pé elegíveis ao desmame no momento'
                : 'Registrar desmame de bezerro ao pé'
            }
          >
            <Sprout className="h-4 w-4" aria-hidden="true" />
            <span>Registrar desmame</span>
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
          style={{ background: 'var(--tile-butter)' }}
        >
          <span className="eyebrow">BEZERROS AO PÉ</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.totalBezerrosAoPe}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Elegíveis para desmame
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sand)' }}
        >
          <span className="eyebrow">DESMAMES REGISTRADOS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.totalDesmames}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Eventos auditados na SPEC-06
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-peach)' }}
        >
          <span className="eyebrow">GADO SOLTEIRO</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.totalSolteiros}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            {metrics.solteirosDesmamados} desmamado(s) ·{' '}
            {metrics.totalSolteiros - metrics.solteirosDesmamados} inicial(is)
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-mint)' }}
        >
          <span className="eyebrow">MATRIZES COM CRIA AO PÉ</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.matrizesComCria}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Status derivado em tempo real
          </p>
        </article>
      </section>

      {/* Card Principal Bento */}
      <section className="bento-card space-y-4 p-5">
        {/* Sub-abas */}
        <nav
          aria-label="Sections"
          className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-1"
        >
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleTabChange('ao_pe')}
              className={`cursor-pointer border-b-2 pb-2.5 text-sm font-bold transition ${
                activeTab === 'ao_pe'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Crias ao pé elegíveis ({bezerros.length})
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('desmames')}
              className={`cursor-pointer border-b-2 pb-2.5 text-sm font-bold transition ${
                activeTab === 'desmames'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Desmames registrados ({desmames.length})
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('solteiros')}
              className={`cursor-pointer border-b-2 pb-2.5 text-sm font-bold transition ${
                activeTab === 'solteiros'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Gado solteiro ({solteiros.length})
            </button>
          </div>

          <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
            O desmame preserva ID permanente, mãe e pasto atual (transferências na SPEC-07)
          </span>
        </nav>

        {/* Barra de pesquisa e filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { value: 'TODOS', label: 'Todos os sexos' },
                { value: 'F', label: 'Fêmeas' },
                { value: 'M', label: 'Machos' },
              ] as const
            ).map((opt) => {
              const active = sexoFilter === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSexoFilter(opt.value)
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

            {activeTab !== 'solteiros' ? (
              <select
                aria-label="Filtrar por origem"
                value={origemFilter}
                onChange={(e) => {
                  setOrigemFilter(e.target.value as OrigemFilter)
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODAS">Todas as origens</option>
                <option value="NASCIMENTO">Parto / Nascimento</option>
                <option value="LEGADO">Cadastro inicial (Legado)</option>
              </select>
            ) : (
              <select
                aria-label="Filtrar solteiros por transição"
                value={origemSolteiroFilter}
                onChange={(e) => {
                  setOrigemSolteiroFilter(
                    e.target.value as OrigemSolteiroFilter
                  )
                  setPage(1)
                }}
                className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="TODOS">Todos os solteiros</option>
                <option value="DESMAMADOS">Desmamados (SPEC-06)</option>
                <option value="LEGAIS_INICIAIS">
                  Solteiros iniciais (sem desmame)
                </option>
              </select>
            )}

            <select
              aria-label="Filtrar por raça"
              value={racaFilter}
              onChange={(e) => {
                setRacaFilter(e.target.value)
                setPage(1)
              }}
              className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="TODAS">Todas as raças</option>
              {racas.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.ativo ? r.nome : `${r.nome} (Inativa)`}
                </option>
              ))}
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
              placeholder="Buscar por matriz, ID (#M00001), raça ou pasto..."
              className="h-9 w-full rounded-full border border-[rgba(30,74,61,0.16)] bg-white pr-3.5 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
        </div>

        {/* ABA 1: Crias ao pé elegíveis */}
        {activeTab === 'ao_pe' &&
          (paginatedBezerros.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[rgba(30,74,61,0.2)] bg-[var(--tile-sand)] p-10 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum bezerro ao pé elegível encontrado
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {bezerros.length === 0
                  ? 'Não há animais na categoria Bezerro ao pé pendentes de desmame no momento.'
                  : 'Ajuste os filtros ou a busca para localizar outra cria.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                    <th className="py-3 pr-3">Cria (ID)</th>
                    <th className="py-3 pr-3">Ref. Materna</th>
                    <th className="py-3 pr-3">Sexo / Raça</th>
                    <th className="py-3 pr-3">Nascimento</th>
                    <th className="py-3 pr-3">Origem</th>
                    <th className="py-3 pr-3">Pasto atual</th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(30,74,61,0.08)]">
                  {paginatedBezerros.map((b) => {
                    const origemParto = origemByCriaId.get(b.id) ?? null
                    const pastoInfo = pastoMap.get(b.pasto_id) ?? null
                    return (
                      <tr
                        key={b.id}
                        className="hover:bg-[rgba(239,232,220,0.45)]"
                      >
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <span className="font-mono-meta text-sm font-bold text-[var(--ink-primary)]">
                            {formatAnimalCode(b)}
                          </span>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                            {getMaeLabel(b.mae_id)}
                          </span>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]">
                              {formatSexoLabel(b.sexo)}
                            </span>
                            <span className="font-semibold text-[var(--ink-primary)]">
                              {getRacaName(b.raca_id)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          {origemParto ? (
                            <div className="flex flex-col">
                              <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                                {formatIsoDatePtBr(origemParto.data_parto)}
                              </span>
                              <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                                Parto {formatShortEventId(origemParto.parto_id)}
                              </span>
                            </div>
                          ) : (
                            <span className="font-mono-meta text-[var(--ink-secondary)]">
                              {getAnimalBirthDisplay(b)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <span
                            className="font-mono-meta rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            style={
                              b.origem_cadastro === 'NASCIMENTO'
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
                            {formatOrigemLabel(b.origem_cadastro)}
                          </span>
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
                            <span className="font-semibold text-[var(--ink-muted)]">
                              Pasto não localizado
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDesmameModal(b.id)}
                              className="btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <Sprout className="h-3.5 w-3.5" />
                              <span>Desmamar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDrawer({ kind: 'animal', animalId: b.id })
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

        {/* ABA 2: Desmames registrados */}
        {activeTab === 'desmames' &&
          (paginatedDesmames.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[rgba(30,74,61,0.2)] bg-[var(--tile-sand)] p-10 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum desmame registrado encontrado
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {desmames.length === 0
                  ? 'Clique em "Registrar desmame" para registrar a evolução do primeiro bezerro ao pé para Solteiro.'
                  : 'Ajuste os filtros ou a busca para localizar outro registro.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => handleToggleDesmameSort('data_desmame')}
                        className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-[var(--ink-primary)]"
                      >
                        <span>Data do desmame</span>
                        {renderDesmameSortIcon('data_desmame')}
                      </button>
                    </th>
                    <th className="py-3 pr-4">Animal Desmamado</th>
                    <th className="py-3 pr-4">Mãe Vinculada</th>
                    <th className="py-3 pr-4">Raça / Sexo</th>
                    <th className="py-3 pr-4">Pasto preservado</th>
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => handleToggleDesmameSort('created_at')}
                        className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-[var(--ink-primary)]"
                      >
                        <span>Registrado em</span>
                        {renderDesmameSortIcon('created_at')}
                      </button>
                    </th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(30,74,61,0.08)]">
                  {paginatedDesmames.map((d) => {
                    const animal = animalMap.get(d.cria_id) ?? null
                    return (
                      <tr
                        key={d.id}
                        className="hover:bg-[rgba(239,232,220,0.45)]"
                      >
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                              {formatIsoDatePtBr(d.data_desmame)}
                            </span>
                            <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              Desmame {formatShortEventId(d.id)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                              {getAnimalCodeById(d.cria_id)}
                            </span>
                            <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
                              {animal?.categoria === 'SOLTEIRO'
                                ? 'Solteiro'
                                : (animal?.categoria ?? 'Solteiro')}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                            {getMaeLabel(d.mae_id)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          {animal ? (
                            <span className="text-xs font-medium text-[var(--ink-primary)]">
                              {getRacaName(animal.raca_id)} ·{' '}
                              {formatSexoLabel(animal.sexo)}
                            </span>
                          ) : (
                            <span className="text-xs text-[var(--ink-muted)]">
                              —
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          {animal ? (
                            <span className="inline-flex items-center rounded-full bg-[var(--tile-sand)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                              {getPastoLabel(animal.pasto_id)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="font-mono-meta py-3.5 pr-4 text-xs whitespace-nowrap text-[var(--ink-secondary)]">
                          {formatDateTimePtBr(d.created_at)}
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setDrawer({ kind: 'desmame', desmameId: d.id })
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

        {/* ABA 3: Gado solteiro */}
        {activeTab === 'solteiros' &&
          (paginatedSolteiros.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[rgba(30,74,61,0.2)] bg-[var(--tile-sand)] p-10 text-center">
              <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                Nenhum animal na categoria Solteiro encontrado
              </p>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Ajuste os filtros ou registre um novo desmame.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                    <th className="py-3 pr-4">Identificação (ID)</th>
                    <th className="py-3 pr-4">Sexo</th>
                    <th className="py-3 pr-4">Raça</th>
                    <th className="py-3 pr-4">Ref. Materna</th>
                    <th className="py-3 pr-4">Transição / Desmame</th>
                    <th className="py-3 pr-4">Pasto atual</th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(30,74,61,0.08)]">
                  {paginatedSolteiros.map((s) => {
                    const desmame = desmameByCriaId.get(s.id) ?? null
                    return (
                      <tr
                        key={s.id}
                        className="hover:bg-[rgba(239,232,220,0.45)]"
                      >
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                              {formatAnimalCode(s)}
                            </span>
                            <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              {formatOrigemLabel(s.origem_cadastro)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                            {formatSexoLabel(s.sexo)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="font-medium text-[var(--ink-primary)]">
                            {getRacaName(s.raca_id)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <span className="font-mono-meta text-xs font-semibold text-[var(--ink-primary)]">
                            {getMaeLabel(s.mae_id)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          {desmame ? (
                            <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
                              Desmamado em{' '}
                              {formatIsoDatePtBr(desmame.data_desmame)}
                            </span>
                          ) : (
                            <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                              Solteiro inicial (SPEC-03)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="inline-flex items-center rounded-full bg-[var(--tile-sand)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                            {getPastoLabel(s.pasto_id)}
                          </span>
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setDrawer({ kind: 'animal', animalId: s.id })
                            }
                            className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Ficha</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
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

      {/* Drawer Lateral Direito — Ficha do Animal (Cria ou Solteiro) */}
      {selectedDrawerAnimal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-animal-desmame-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[520px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
              <div>
                <p className="eyebrow">FICHA DO ANIMAL · SPEC-06</p>
                <h2
                  id="drawer-animal-desmame-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Animal {formatAnimalCode(selectedDrawerAnimal)}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className="status-pill"
                    style={
                      selectedDrawerAnimal.categoria === 'BEZERRO_AO_PE'
                        ? {
                            background: 'var(--tile-butter)',
                            color: 'var(--accent-hover)',
                          }
                        : {
                            background: 'var(--tile-mint)',
                            color: 'var(--status-success)',
                          }
                    }
                  >
                    {selectedDrawerAnimal.categoria === 'BEZERRO_AO_PE'
                      ? 'Bezerro ao pé'
                      : 'Solteiro'}
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                    {formatSexoLabel(selectedDrawerAnimal.sexo)}
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                    {formatOrigemLabel(selectedDrawerAnimal.origem_cadastro)}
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
                <div>
                  <span className="eyebrow text-[11px]">RAÇA</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getRacaName(selectedDrawerAnimal.raca_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">NASCIMENTO</span>
                  <p className="font-mono-meta mt-1 font-semibold text-[var(--ink-primary)]">
                    {getAnimalBirthDisplay(selectedDrawerAnimal)}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">VÍNCULO MATERNO</span>
                  <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                    {getMaeLabel(selectedDrawerAnimal.mae_id)}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">PASTO ATUAL</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getPastoLabel(selectedDrawerAnimal.pasto_id)}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">
                    NUMERAÇÃO PRÓPRIA DE MATRIZ
                  </span>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    {selectedDrawerAnimal.sexo === 'M'
                      ? 'Não aplicável: machos nunca recebem número próprio de matriz.'
                      : 'Sem numeração própria nesta fase; fêmeas solteiras somente recebem número ao parir pela primeira vez (SPEC-05).'}
                  </p>
                </div>
              </div>

              {(() => {
                const desmame =
                  desmameByCriaId.get(selectedDrawerAnimal.id) ?? null
                if (!desmame) {
                  return (
                    <div className="bento-card space-y-2 p-4 text-xs text-[var(--ink-secondary)]">
                      <span className="eyebrow">HISTÓRICO DE DESMAME</span>
                      {selectedDrawerAnimal.categoria === 'BEZERRO_AO_PE' ? (
                        <div className="flex items-center justify-between gap-3 pt-1">
                          <span>
                            Cria ainda ao pé. Elegível para transição controlada
                            para Solteiro.
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setDrawer(null)
                              openDesmameModal(selectedDrawerAnimal.id)
                            }}
                            className="btn-primary inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Sprout className="h-3.5 w-3.5" />
                            <span>Desmamar</span>
                          </button>
                        </div>
                      ) : (
                        <p>
                          Animal cadastrado diretamente na categoria Solteiro
                          (origem inicial SPEC-03, sem evento de desmame
                          posterior).
                        </p>
                      )}
                    </div>
                  )
                }

                return (
                  <div className="bento-card space-y-2 border-[rgba(22,121,78,0.2)] bg-[var(--tile-mint)] p-4 text-xs">
                    <span className="eyebrow text-[var(--status-success)]">
                      DESMAME REGISTRADO
                    </span>
                    <p className="font-mono-meta font-bold text-[var(--ink-primary)]">
                      Data do desmame: {formatIsoDatePtBr(desmame.data_desmame)}
                    </p>
                    <p className="font-mono-meta text-[var(--ink-secondary)]">
                      Evento {formatShortEventId(desmame.id)} · Registrado em{' '}
                      {formatDateTimePtBr(desmame.created_at)}
                    </p>
                  </div>
                )
              })()}
            </div>
          </aside>
        </div>
      )}

      {/* Drawer Lateral Direito — Detalhes do Desmame */}
      {selectedDrawerDesmame && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-desmame-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[520px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
              <div>
                <p className="eyebrow">DETALHES DO DESMAME · SPEC-06</p>
                <h2
                  id="drawer-desmame-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Desmame {formatIsoDatePtBr(selectedDrawerDesmame.data_desmame)}{' '}
                  ({formatShortEventId(selectedDrawerDesmame.id)})
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
                    BEZERRO_AO_PE → SOLTEIRO
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="rbtn h-9 w-9 shrink-0 cursor-pointer"
                aria-label="Fechar detalhes do desmame"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="bento-card space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">ID DO EVENTO DE DESMAME</span>
                  <button
                    type="button"
                    onClick={() => handleCopyId(selectedDrawerDesmame.id)}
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
                  {selectedDrawerDesmame.id}
                </p>
              </div>

              {(() => {
                const animal =
                  animalMap.get(selectedDrawerDesmame.cria_id) ?? null
                const mae = maeMap.get(selectedDrawerDesmame.mae_id) ?? null
                return (
                  <div className="bento-card grid grid-cols-2 gap-4 p-5 text-sm">
                    <div>
                      <span className="eyebrow text-[11px]">CRIA DESMAMADA</span>
                      <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                        {getAnimalCodeById(selectedDrawerDesmame.cria_id)}
                      </p>
                    </div>
                    <div>
                      <span className="eyebrow text-[11px]">
                        DATA DO DESMAME
                      </span>
                      <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                        {formatIsoDatePtBr(selectedDrawerDesmame.data_desmame)}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <span className="eyebrow text-[11px]">MÃE PRESERVADA</span>
                      <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                        {getMaeLabel(selectedDrawerDesmame.mae_id)}
                      </p>
                      {mae && (
                        <p className="font-mono-meta mt-1 text-xs text-[var(--ink-secondary)]">
                          Status atual da mãe:{' '}
                          {mae.com_bezerro_ao_pe
                            ? `Com bezerro ao pé (${mae.crias_ao_pe_count} ao pé)`
                            : 'Sem bezerro ao pé'}{' '}
                          · Total histórico: {mae.total_crias_count}
                        </p>
                      )}
                    </div>
                    {animal && (
                      <>
                        <div>
                          <span className="eyebrow text-[11px]">
                            RAÇA / SEXO
                          </span>
                          <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                            {getRacaName(animal.raca_id)} ·{' '}
                            {formatSexoLabel(animal.sexo)}
                          </p>
                        </div>
                        <div>
                          <span className="eyebrow text-[11px]">
                            NASCIMENTO
                          </span>
                          <p className="font-mono-meta mt-1 font-semibold text-[var(--ink-primary)]">
                            {getAnimalBirthDisplay(animal)}
                          </p>
                        </div>
                        <div className="col-span-2">
                          <span className="eyebrow text-[11px]">
                            PASTO PRESERVADO
                          </span>
                          <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                            {getPastoLabel(animal.pasto_id)}
                          </p>
                        </div>
                      </>
                    )}
                    <div className="col-span-2 border-t border-[var(--border-subtle)] pt-3">
                      <span className="eyebrow text-[11px]">REGISTRADO EM</span>
                      <p className="font-mono-meta mt-1 text-xs text-[var(--ink-secondary)]">
                        {formatDateTimePtBr(selectedDrawerDesmame.created_at)}
                      </p>
                    </div>
                  </div>
                )
              })()}
            </div>
          </aside>
        </div>
      )}

      {/* Modal: Registrar Desmame */}
      {modal?.kind === 'desmamar' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-desmame-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card max-h-[90vh] w-full max-w-[600px] overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <p className="eyebrow">TRANSIÇÃO BEZERRO AO PÉ → SOLTEIRO</p>
                <h2
                  id="modal-desmame-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Registrar Desmame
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

            <form onSubmit={handleSubmitDesmame} className="mt-4 space-y-4">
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
                  htmlFor="desmame-cria"
                  className="eyebrow mb-1.5 block text-[11px]"
                >
                  Bezerro ao pé elegível *
                </label>
                <select
                  id="desmame-cria"
                  value={formCriaId}
                  onChange={(e) => setFormCriaId(e.target.value)}
                  className="h-11 w-full rounded-[14px] border border-[rgba(30,74,61,0.2)] bg-white px-3.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="">Selecione um bezerro ao pé...</option>
                  {bezerros.map((b) => (
                    <option key={b.id} value={b.id}>
                      {formatAnimalCode(b)} · {formatSexoLabel(b.sexo)} ·{' '}
                      {getRacaName(b.raca_id)} · Mãe: {getMaeLabel(b.mae_id)}
                    </option>
                  ))}
                </select>
              </div>

              {selectedModalCria && (
                <div className="space-y-2 rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-sand)] p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                      Cria {formatAnimalCode(selectedModalCria)} ·{' '}
                      {formatSexoLabel(selectedModalCria.sexo)} ·{' '}
                      {getRacaName(selectedModalCria.raca_id)}
                    </span>
                    <span className="font-mono-meta text-[var(--ink-secondary)]">
                      Nasc.: {getAnimalBirthDisplay(selectedModalCria)}
                    </span>
                  </div>
                  <p className="text-[var(--ink-secondary)]">
                    <strong>Pasto atual preservado:</strong>{' '}
                    {getPastoLabel(selectedModalCria.pasto_id)}{' '}
                    <em>(sem transferência automática nesta etapa)</em>.
                  </p>
                  {selectedModalMother && (
                    <p className="text-[var(--ink-secondary)]">
                      <strong>Mãe:</strong> {getMaeLabel(selectedModalMother.id)}{' '}
                      — atualmente com{' '}
                      <strong>{selectedModalMother.crias_ao_pe_count}</strong>{' '}
                      cria(s) ao pé e{' '}
                      <strong>{selectedModalMother.total_crias_count}</strong>{' '}
                      no histórico. Após este desmame:{' '}
                      <strong>
                        {Math.max(0, selectedModalMother.crias_ao_pe_count - 1) > 0
                          ? `permanece Com bezerro ao pé (${selectedModalMother.crias_ao_pe_count - 1} restante)`
                          : 'passa para Sem bezerro ao pé (histórico preservado)'}
                      </strong>
                      .
                    </p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="desmame-data"
                  className="eyebrow mb-1.5 block text-[11px]"
                >
                  Data completa do desmame *
                </label>
                <input
                  id="desmame-data"
                  type="date"
                  min={
                    selectedModalOrigemNascimento?.data_parto ?? '1900-01-01'
                  }
                  max={getTodayIsoDate()}
                  value={formDataDesmame}
                  onChange={(e) => setFormDataDesmame(e.target.value)}
                  className="font-mono-meta h-11 w-full rounded-[14px] border border-[rgba(30,74,61,0.2)] bg-white px-3.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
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
                  disabled={submitting || !formCriaId}
                  className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5"
                >
                  <Sprout className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Registrando desmame...'
                      : 'Confirmar desmame'}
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
