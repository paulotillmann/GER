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
  RotateCcw,
  Search,
  UserMinus,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'
import {
  calculateAgeInMonths,
  formatAgeInMonths,
  formatAnimalBirthSummary,
  formatAnimalCode,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatMaeOptionLabel,
  formatOrigemLabel,
  formatPastoOptionLabel,
  formatRacaOptionName,
  formatSexoLabel,
  formatShortEventId,
  getTodayIsoDate,
  matchesAnimalCodeQuery,
} from '@/lib/desmames/validation'
import {
  TIPO_BAIXA_SOLTEIRO_OPTIONS,
  type TipoBaixaSolteiro,
  formatDateIsoPtBr,
  formatTipoBaixaLabel,
  getTodayIsoLocal,
  mapMatrizError,
  validateBaixaSolteiro,
} from '@/lib/matrizes/validation'

type AnimalRow = Tables<'animais'>
type DesmameRow = Tables<'desmames'>
type MaeOption =
  Database['public']['Functions']['ger_listar_maes_seletor_solteiros']['Returns'][number]
type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_solteiros']['Returns'][number]
type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_solteiros']['Returns'][number]
type OrigemNascimentoRow =
  Database['public']['Functions']['ger_listar_origens_nascimento_solteiros']['Returns'][number]

interface SolteirosClientProps {
  initialSolteiros: AnimalRow[]
  initialDesmames: DesmameRow[]
  initialMaes: MaeOption[]
  initialRacas: RacaOption[]
  initialPastos: PastoOption[]
  initialOrigens: OrigemNascimentoRow[]
  initialError?: string | null
}

type SexoFilter = 'TODOS' | 'F' | 'M'
type SituacaoFilter = 'ATIVOS' | 'BAIXADOS' | 'TODOS'
type OrigemSolteiroFilter = 'TODOS' | 'DESMAMADOS' | 'LEGAIS_INICIAIS'
type SortField = 'created_at' | 'codigo' | 'idade'
type SortDirection = 'asc' | 'desc'

type ModalState =
  | { kind: 'baixa'; animal: AnimalRow }
  | { kind: 'reverter_baixa'; animal: AnimalRow }
  | null

const PAGE_SIZE = 10

export function SolteirosClient({
  initialSolteiros,
  initialDesmames,
  initialMaes,
  initialRacas,
  initialPastos,
  initialOrigens,
  initialError = null,
}: SolteirosClientProps) {
  const router = useRouter()

  const [solteiros, setSolteiros] = useState<AnimalRow[]>(initialSolteiros)
  const [desmames, setDesmames] = useState<DesmameRow[]>(initialDesmames)
  const [maes, setMaes] = useState<MaeOption[]>(initialMaes)
  const [racas, setRacas] = useState<RacaOption[]>(initialRacas)
  const [pastos, setPastos] = useState<PastoOption[]>(initialPastos)
  const [origens, setOrigens] = useState<OrigemNascimentoRow[]>(initialOrigens)

  const [situacaoFilter, setSituacaoFilter] = useState<SituacaoFilter>('ATIVOS')
  const [sexoFilter, setSexoFilter] = useState<SexoFilter>('TODOS')
  const [origemSolteiroFilter, setOrigemSolteiroFilter] =
    useState<OrigemSolteiroFilter>('TODOS')
  const [racaFilter, setRacaFilter] = useState<string>('TODAS')
  const [pastoFilter, setPastoFilter] = useState<string>('TODOS')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('created_at')
  const [sortDir, setSortDir] = useState<SortDirection>('desc')
  const [page, setPage] = useState(1)

  const [drawerAnimalId, setDrawerAnimalId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError)

  const [modal, setModal] = useState<ModalState>(null)
  const [formTipoBaixa, setFormTipoBaixa] = useState<TipoBaixaSolteiro>('ABATE')
  const [formDataBaixa, setFormDataBaixa] = useState('')
  const [formObsBaixa, setFormObsBaixa] = useState('')
  const [modalError, setModalError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const todayIso = useMemo(() => getTodayIsoDate(), [])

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

  const solteiroMap = useMemo(() => {
    const map = new Map<string, AnimalRow>()
    for (const s of solteiros) map.set(s.id, s)
    return map
  }, [solteiros])

  const metrics = useMemo(() => {
    const totalHistorico = solteiros.length
    const ativosList = solteiros.filter((s) => s.ativo)
    const total = ativosList.length
    const baixados = totalHistorico - total
    const femeas = ativosList.filter((s) => s.sexo === 'F').length
    const machos = ativosList.filter((s) => s.sexo === 'M').length
    const desmamados = ativosList.filter((s) => desmameByCriaId.has(s.id)).length
    const iniciais = total - desmamados
    return {
      totalHistorico,
      total,
      baixados,
      femeas,
      machos,
      desmamados,
      iniciais,
    }
  }, [solteiros, desmameByCriaId])

  function getRacaName(racaId: string): string {
    return formatRacaOptionName(racaMap.get(racaId))
  }

  function getPastoLabel(pastoId: string): string {
    return formatPastoOptionLabel(pastoMap.get(pastoId))
  }

  function getMaeLabel(maeId: string | null): string {
    return formatMaeOptionLabel(maeId, maeId ? maeMap.get(maeId) : undefined)
  }

  function getAnimalBirthDisplay(animal: AnimalRow): string {
    return formatAnimalBirthSummary(animal, origemByCriaId.get(animal.id))
  }

  function getAnimalAgeMonths(animalId: string): number | null {
    const origemParto = origemByCriaId.get(animalId)
    return calculateAgeInMonths(origemParto?.data_parto, todayIso)
  }

  const filteredSolteiros = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = solteiros.filter((s) => {
      if (situacaoFilter === 'ATIVOS' && !s.ativo) return false
      if (situacaoFilter === 'BAIXADOS' && s.ativo) return false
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
      const origemParto = origemByCriaId.get(s.id)
      const dataNascBr = origemParto
        ? formatIsoDatePtBr(origemParto.data_parto).toLowerCase()
        : ''
      return (
        matchesAnimalCodeQuery(s.codigo_identificacao, q) ||
        maeTxt.includes(q) ||
        racaTxt.includes(q) ||
        pastoTxt.includes(q) ||
        dataNascBr.includes(q)
      )
    })

    list.sort((a, b) => {
      if (sortField === 'codigo') {
        const cmp = formatAnimalCode(a).localeCompare(formatAnimalCode(b))
        return sortDir === 'asc' ? cmp : -cmp
      }
      if (sortField === 'idade') {
        const ageA = getAnimalAgeMonths(a.id)
        const ageB = getAnimalAgeMonths(b.id)
        if (ageA === null && ageB === null) {
          return b.created_at.localeCompare(a.created_at)
        }
        if (ageA === null) return 1
        if (ageB === null) return -1
        const cmp = ageA - ageB
        return sortDir === 'asc' ? cmp : -cmp
      }
      const cmp = a.created_at.localeCompare(b.created_at)
      return sortDir === 'asc' ? cmp : -cmp
    })

    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    solteiros,
    desmameByCriaId,
    origemByCriaId,
    situacaoFilter,
    sexoFilter,
    origemSolteiroFilter,
    racaFilter,
    pastoFilter,
    search,
    sortField,
    sortDir,
    maeMap,
    racaMap,
    pastoMap,
    todayIso,
  ])

  const totalPages = Math.max(1, Math.ceil(filteredSolteiros.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const paginatedSolteiros = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredSolteiros.slice(start, start + PAGE_SIZE)
  }, [filteredSolteiros, safePage])

  const selectedDrawerAnimal = drawerAnimalId
    ? (solteiroMap.get(drawerAnimalId) ?? null)
    : null

  async function reloadData() {
    setRefreshing(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const [
        solteirosRes,
        desmamesRes,
        maesRes,
        racasRes,
        pastosRes,
        origensRes,
      ] = await Promise.all([
        supabase
          .from('animais')
          .select('*')
          .eq('categoria', 'SOLTEIRO')
          .order('created_at', { ascending: false }),
        supabase
          .from('desmames')
          .select('*')
          .order('data_desmame', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase.rpc('ger_listar_maes_seletor_solteiros'),
        supabase.rpc('ger_listar_racas_seletor_solteiros'),
        supabase.rpc('ger_listar_pastos_seletor_solteiros'),
        supabase.rpc('ger_listar_origens_nascimento_solteiros'),
      ])

      const firstError =
        solteirosRes.error ||
        desmamesRes.error ||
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

      setSolteiros(solteirosRes.data ?? [])
      setDesmames(desmamesRes.data ?? [])
      setMaes(maesRes.data ?? [])
      setRacas(racasRes.data ?? [])
      setPastos(pastosRes.data ?? [])
      setOrigens(origensRes.data ?? [])
      router.refresh()
    } finally {
      setRefreshing(false)
    }
  }

  function handleToggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('desc')
    }
    setPage(1)
  }

  function renderSortIcon(field: SortField) {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
    }
    return sortDir === 'asc' ? (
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

  function openBaixaModal(animal: AnimalRow) {
    setFormTipoBaixa('ABATE')
    setFormDataBaixa(getTodayIsoLocal())
    setFormObsBaixa('')
    setModalError(null)
    setModal({ kind: 'baixa', animal })
  }

  function openReverterBaixaModal(animal: AnimalRow) {
    setFormObsBaixa('')
    setModalError(null)
    setModal({ kind: 'reverter_baixa', animal })
  }

  function closeModal() {
    if (submitting) return
    setModalError(null)
    setModal(null)
  }

  async function handleConfirmModal() {
    if (!modal || submitting) return
    setModalError(null)
    setErrorMsg(null)
    setFeedback(null)
    setSubmitting(true)

    try {
      const supabase = createClient()

      if (modal.kind === 'baixa') {
        const check = validateBaixaSolteiro(formTipoBaixa, formDataBaixa)
        if (check.error) {
          setModalError(check.error)
          return
        }

        const { error } = await supabase.rpc('ger_registrar_baixa_solteiro', {
          p_animal_id: modal.animal.id,
          p_tipo_baixa: formTipoBaixa,
          p_data_baixa: formDataBaixa,
          p_observacao: formObsBaixa.trim() || undefined,
        })

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapMatrizError(
              error,
              'Não foi possível registrar a baixa do animal solteiro.'
            )
          )
          return
        }

        const code = formatAnimalCode(modal.animal)
        await reloadData()
        setModal(null)
        setFeedback(
          `Baixa por ${formatTipoBaixaLabel(formTipoBaixa).toLowerCase()} registrada para o animal ${code}. O histórico foi preservado e pode ser consultado no filtro "Baixados".`
        )
        return
      }

      if (modal.kind === 'reverter_baixa') {
        const { error } = await supabase.rpc('ger_reverter_baixa_solteiro', {
          p_animal_id: modal.animal.id,
          p_observacao: formObsBaixa.trim() || undefined,
        })

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapMatrizError(
              error,
              'Não foi possível reverter a baixa do animal solteiro.'
            )
          )
          return
        }

        const code = formatAnimalCode(modal.animal)
        await reloadData()
        setModal(null)
        setFeedback(
          `Baixa revertida com sucesso. O animal ${code} voltou para a listagem de ativos.`
        )
      }
    } catch {
      setModalError('Falha de comunicação ao processar a baixa do animal.')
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
            GADO SOLTEIRO · ACOMPANHAMENTO DE REBANHO
          </p>
          <h1 className="font-display text-[32px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Gado Solteiro
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Consulte os animais na categoria <strong>Solteiro</strong>, sua idade
            atual em meses, vínculo materno, origem (desmamados ou iniciais) e
            pasto atual.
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
        </div>
      </section>

      {/* Banner de feedback */}
      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[18px] border border-[rgba(42,107,86,0.22)] bg-[var(--tile-mint)] px-4 py-3 text-sm text-[var(--ink-primary)]"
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
            className="cursor-pointer rounded-full p-1 hover:bg-black/5"
            aria-label="Fechar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Banner de erro */}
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
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sand)' }}
        >
          <span className="eyebrow">SOLTEIROS ATIVOS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.total}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            {metrics.baixados > 0
              ? `${metrics.baixados} baixado(s) no histórico`
              : `${metrics.desmamados} desmamado(s) · ${metrics.iniciais} inicial(is)`}
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-mint)' }}
        >
          <span className="eyebrow">FÊMEAS SOLTEIRAS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.femeas}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Elegíveis para promoção no 1º parto
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sky)' }}
        >
          <span className="eyebrow">MACHOS SOLTEIROS</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.machos}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Lote masculino em recria
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-butter)' }}
        >
          <span className="eyebrow">ORIUNDOS DE DESMAME</span>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {metrics.desmamados}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            {metrics.iniciais} cadastro(s) inicial(is)
          </p>
        </article>
      </section>

      {/* Card Principal Bento */}
      <section className="bento-card space-y-4 p-5">
        {/* Barra de pesquisa e filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { value: 'ATIVOS', label: `Ativos (${metrics.total})` },
                { value: 'BAIXADOS', label: `Baixados (${metrics.baixados})` },
                { value: 'TODOS', label: `Todos (${metrics.totalHistorico})` },
              ] as const
            ).map((opt) => {
              const active = situacaoFilter === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSituacaoFilter(opt.value)
                    setPage(1)
                  }}
                  className="inline-flex h-8 cursor-pointer items-center rounded-full px-3 text-xs font-semibold transition"
                  style={
                    active
                      ? {
                          background: 'var(--brasa-abobora-viva)',
                          color: '#fff',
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

            <span
              className="mx-0.5 hidden h-5 w-px bg-[var(--border-subtle)] sm:inline-block"
              aria-hidden="true"
            />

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

            <select
              aria-label="Filtrar solteiros por transição"
              value={origemSolteiroFilter}
              onChange={(e) => {
                setOrigemSolteiroFilter(e.target.value as OrigemSolteiroFilter)
                setPage(1)
              }}
              className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-3 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option value="TODOS">Todos os solteiros</option>
              <option value="DESMAMADOS">Desmamados</option>
              <option value="LEGAIS_INICIAIS">
                Solteiros iniciais (sem desmame)
              </option>
            </select>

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
              placeholder="Buscar por ID (#M00001), mãe, raça ou pasto..."
              className="h-9 w-full rounded-full border border-[rgba(30,74,61,0.16)] bg-white pr-3.5 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
        </div>

        {/* Tabela de Gado Solteiro */}
        {paginatedSolteiros.length === 0 ? (
          <div className="rounded-[18px] border border-dashed border-[rgba(30,74,61,0.2)] bg-[var(--tile-sand)] p-10 text-center">
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              Nenhum animal na categoria Solteiro encontrado
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              {solteiros.length === 0
                ? 'Não há animais na categoria Solteiro cadastrados ou desmamados no momento.'
                : 'Ajuste os filtros ou a busca para localizar outro animal.'}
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
                      onClick={() => handleToggleSort('codigo')}
                      className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-[var(--ink-primary)]"
                    >
                      <span>Identificação (ID)</span>
                      {renderSortIcon('codigo')}
                    </button>
                  </th>
                  <th className="py-3 pr-3">Sexo</th>
                  <th className="py-3 pr-3">Raça</th>
                  <th className="py-3 pr-3">Ref. Materna</th>
                  <th className="py-3 pr-3">Nascimento</th>
                  <th className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => handleToggleSort('idade')}
                      className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-[var(--ink-primary)]"
                    >
                      <span>Idade (meses)</span>
                      {renderSortIcon('idade')}
                    </button>
                  </th>
                  <th className="py-3 pr-3">Transição / Desmame</th>
                  <th className="py-3 pr-3">Pasto atual</th>
                  <th className="py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(30,74,61,0.08)]">
                {paginatedSolteiros.map((s) => {
                  const desmame = desmameByCriaId.get(s.id) ?? null
                  const origemParto = origemByCriaId.get(s.id) ?? null
                  const ageMonths = getAnimalAgeMonths(s.id)
                  const pastoInfo = pastoMap.get(s.pasto_id) ?? null
                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-[rgba(239,232,220,0.45)]"
                    >
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span className="font-mono-meta text-sm font-bold text-[var(--ink-primary)]">
                          {formatAnimalCode(s)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]">
                          {formatSexoLabel(s.sexo)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {getRacaName(s.raca_id)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                          {getMaeLabel(s.mae_id)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        {origemParto ? (
                          <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                            {formatIsoDatePtBr(origemParto.data_parto)}
                          </span>
                        ) : (
                          <span className="font-mono-meta text-[var(--ink-secondary)]">
                            {getAnimalBirthDisplay(s)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        {ageMonths !== null ? (
                          <span className="font-mono-meta inline-flex items-center rounded-full bg-[var(--tile-butter)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]">
                            {formatAgeInMonths(ageMonths)}
                          </span>
                        ) : (
                          <span
                            className="font-mono-meta text-[var(--ink-muted)]"
                            title="Idade indisponível: animal sem data completa de nascimento"
                          >
                            —
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!s.ativo && (
                            <span
                              className="status-pill"
                              style={{
                                background: 'var(--status-danger-soft)',
                                color: 'var(--status-danger)',
                              }}
                            >
                              {formatTipoBaixaLabel(s.tipo_baixa)} ·{' '}
                              {formatDateIsoPtBr(s.data_baixa)}
                            </span>
                          )}
                          {desmame ? (
                            <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
                              Desmamado em{' '}
                              {formatIsoDatePtBr(desmame.data_desmame)}
                            </span>
                          ) : (
                            <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                              Solteiro inicial
                            </span>
                          )}
                        </div>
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
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setDrawerAnimalId(s.id)}
                            className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Ficha</span>
                          </button>

                          {s.ativo ? (
                            <button
                              type="button"
                              onClick={() => openBaixaModal(s)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] px-3 text-xs font-semibold text-[var(--status-danger)] transition hover:bg-[rgba(184,66,51,0.16)]"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                              <span>Baixa</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openReverterBaixaModal(s)}
                              className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Reverter baixa</span>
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
        {filteredSolteiros.length > 0 && (
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
            <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
              Exibindo {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredSolteiros.length)} de{' '}
              {filteredSolteiros.length} registro(s)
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

      {/* Drawer Lateral Direito — Ficha do Animal Solteiro */}
      {selectedDrawerAnimal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-solteiro-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[520px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
              <div>
                <p className="eyebrow">FICHA DO ANIMAL · GADO SOLTEIRO</p>
                <h2
                  id="drawer-solteiro-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Animal {formatAnimalCode(selectedDrawerAnimal)}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {!selectedDrawerAnimal.ativo && (
                    <span
                      className="status-pill"
                      style={{
                        background: 'var(--status-danger-soft)',
                        color: 'var(--status-danger)',
                      }}
                    >
                      Baixado ·{' '}
                      {formatTipoBaixaLabel(selectedDrawerAnimal.tipo_baixa)}
                    </span>
                  )}
                  <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
                    Solteiro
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
                onClick={() => setDrawerAnimalId(null)}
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
                  {(() => {
                    const ageMonths = getAnimalAgeMonths(
                      selectedDrawerAnimal.id
                    )
                    return ageMonths !== null ? (
                      <p className="font-mono-meta mt-0.5 text-xs text-[var(--ink-secondary)]">
                        Idade atual: {formatAgeInMonths(ageMonths)}
                      </p>
                    ) : null
                  })()}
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
                      : 'Sem numeração própria nesta fase; fêmeas solteiras somente recebem número ao parir pela primeira vez.'}
                  </p>
                </div>
              </div>

              {!selectedDrawerAnimal.ativo && (
                <div className="rounded-[16px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--status-danger)]">
                  <p className="font-bold">
                    Baixa registrada:{' '}
                    {formatTipoBaixaLabel(selectedDrawerAnimal.tipo_baixa)} em{' '}
                    {formatDateIsoPtBr(selectedDrawerAnimal.data_baixa)}
                  </p>
                  {selectedDrawerAnimal.observacao_baixa && (
                    <p className="mt-1 text-[var(--ink-primary)]">
                      <strong>Observação:</strong>{' '}
                      {selectedDrawerAnimal.observacao_baixa}
                    </p>
                  )}
                  {selectedDrawerAnimal.baixa_registrada_em && (
                    <p className="font-mono-meta mt-1 text-[11px] opacity-80">
                      Lançado em{' '}
                      {formatDateTimePtBr(
                        selectedDrawerAnimal.baixa_registrada_em
                      )}
                    </p>
                  )}
                </div>
              )}

              {(() => {
                const desmame =
                  desmameByCriaId.get(selectedDrawerAnimal.id) ?? null
                if (!desmame) {
                  return (
                    <div className="bento-card space-y-2 p-4 text-xs text-[var(--ink-secondary)]">
                      <span className="eyebrow">HISTÓRICO DE DESMAME</span>
                      <p>
                        Animal cadastrado diretamente na categoria Solteiro
                        (origem inicial, sem evento de desmame posterior).
                      </p>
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

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-4">
              <button
                type="button"
                onClick={() => setDrawerAnimalId(null)}
                className="btn-outline h-10 cursor-pointer px-4 text-sm"
              >
                Fechar
              </button>
              {selectedDrawerAnimal.ativo ? (
                <button
                  type="button"
                  onClick={() => openBaixaModal(selectedDrawerAnimal)}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] px-4 text-sm font-semibold text-[var(--status-danger)] transition hover:bg-[rgba(184,66,51,0.16)]"
                >
                  <UserMinus className="h-4 w-4" />
                  <span>Reportar baixa</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openReverterBaixaModal(selectedDrawerAnimal)}
                  className="btn-pine inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reverter baixa</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Modal Brasa — Reportar Baixa de Solteiro (Abate, Morte, Descarte, Venda) */}
      {modal && modal.kind === 'baixa' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-baixa-solteiro-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[540px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">BAIXA DE GADO SOLTEIRO</p>
                <h2
                  id="modal-baixa-solteiro-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Reportar baixa · {formatAnimalCode(modal.animal)}
                </h2>
                <p className="font-mono-meta mt-0.5 text-xs text-[var(--ink-muted)]">
                  {formatSexoLabel(modal.animal.sexo)} ·{' '}
                  {getRacaName(modal.animal.raca_id)} ·{' '}
                  {getPastoLabel(modal.animal.pasto_id)}
                </p>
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

              <div className="space-y-2">
                <span className="eyebrow block">TIPO DA OCORRÊNCIA *</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {TIPO_BAIXA_SOLTEIRO_OPTIONS.map((opt) => {
                    const selected = formTipoBaixa === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        disabled={submitting}
                        onClick={() => setFormTipoBaixa(opt.value)}
                        className={`flex cursor-pointer flex-col items-start rounded-[14px] border px-3.5 py-3 text-left transition ${
                          selected
                            ? 'border-[var(--status-danger)] bg-[var(--status-danger-soft)] text-[var(--status-danger)]'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
                        }`}
                      >
                        <span className="text-sm font-bold">{opt.label}</span>
                        <span className="mt-0.5 text-[11px] leading-snug opacity-80">
                          {opt.description}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="baixa-solteiro-data" className="eyebrow block">
                  DATA DA OCORRÊNCIA *
                </label>
                <input
                  id="baixa-solteiro-data"
                  type="date"
                  max={getTodayIsoLocal()}
                  value={formDataBaixa}
                  onChange={(e) => setFormDataBaixa(e.target.value)}
                  disabled={submitting}
                  className="input-well"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="baixa-solteiro-obs" className="eyebrow block">
                  OBSERVAÇÃO / MOTIVO (OPCIONAL)
                </label>
                <textarea
                  id="baixa-solteiro-obs"
                  rows={3}
                  maxLength={500}
                  value={formObsBaixa}
                  onChange={(e) => setFormObsBaixa(e.target.value)}
                  disabled={submitting}
                  placeholder="Ex.: comprador/lote na venda, frigorífico, causa da morte..."
                  className="input-well resize-none py-2.5 text-sm"
                />
              </div>

              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                O registro histórico é preservado integralmente. O animal sairá
                das listas operacionais ativas e poderá ser visualizado no
                filtro <strong>Baixados</strong> ou reativado se necessário.
              </p>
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
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[var(--status-danger)] px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                <UserMinus className="h-4 w-4" />
                <span>
                  {submitting
                    ? 'Registrando...'
                    : `Confirmar ${formatTipoBaixaLabel(formTipoBaixa).toLowerCase()}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Brasa — Reverter Baixa de Solteiro */}
      {modal && modal.kind === 'reverter_baixa' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-reverter-baixa-solteiro-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[480px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">REVERSÃO DE BAIXA</p>
                <h2
                  id="modal-reverter-baixa-solteiro-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Reverter baixa · {formatAnimalCode(modal.animal)}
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

              <div className="rounded-[14px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-sand)] p-3.5 text-xs text-[var(--ink-primary)]">
                <p className="font-semibold">
                  Baixa atual:{' '}
                  {formatTipoBaixaLabel(modal.animal.tipo_baixa)} em{' '}
                  {formatDateIsoPtBr(modal.animal.data_baixa)}
                </p>
                {modal.animal.observacao_baixa && (
                  <p className="mt-1 text-[var(--ink-secondary)]">
                    Observação original: {modal.animal.observacao_baixa}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reverter-baixa-solteiro-obs"
                  className="eyebrow block"
                >
                  MOTIVO DA REVERSÃO (OPCIONAL)
                </label>
                <textarea
                  id="reverter-baixa-solteiro-obs"
                  rows={3}
                  maxLength={500}
                  value={formObsBaixa}
                  onChange={(e) => setFormObsBaixa(e.target.value)}
                  disabled={submitting}
                  placeholder="Ex.: lançamento realizado no animal errado..."
                  className="input-well resize-none py-2.5 text-sm"
                />
              </div>

              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                O animal voltará a aparecer na listagem de ativos e nas telas
                operacionais. A reversão ficará registrada no histórico de
                auditoria.
              </p>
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
                className="btn-pine inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>
                  {submitting ? 'Revertendo...' : 'Confirmar reversão'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
