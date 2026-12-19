'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  Baby,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FilterX,
  History,
  Lock,
  MapPin,
  RefreshCw,
  Search,
  SearchCheck,
  ShieldPlus,
  Sprout,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { buildAnimalTimeline } from '@/lib/consultas/timeline'
import {
  formatAnimalCode,
  formatCategoriaLabel,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatMesAnoMatriz,
  formatNascimentoComPrecisao,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  formatTipoVinculoCria,
  parseConsultaRebanho,
  parseFiltrosConsultas,
  parseRastreabilidadeAnimal,
  parseResumoConsultas,
  type AnimalConsultaItem,
  type ConsultaRebanhoResponse,
  type FiltrosConsultasData,
  type OrdenacaoConsulta,
  type RastreabilidadeAnimalDetalhe,
  type ResumoConsultasData,
} from '@/lib/consultas/types'

interface ConsultasClientProps {
  initialFiltros: FiltrosConsultasData
  initialResumo: ResumoConsultasData
  initialConsulta: ConsultaRebanhoResponse
  initialError?: string | null
}

type ActiveTab = 'consulta' | 'contagens'
type DrawerTab =
  | 'timeline'
  | 'familia'
  | 'reproducao'
  | 'movimentacoes'
  | 'vacinacoes'

interface QueryFilters {
  busca: string
  numeroMatriz: string
  refMaterna: string
  categoria: string
  sexo: string
  statusAoPe: string
  racaId: string
  fazenda: string
  pastoId: string
  ordenacao: OrdenacaoConsulta
  pagina: number
  porPagina: number
}

const DEFAULT_FILTERS: QueryFilters = {
  busca: '',
  numeroMatriz: '',
  refMaterna: '',
  categoria: '',
  sexo: '',
  statusAoPe: '',
  racaId: '',
  fazenda: '',
  pastoId: '',
  ordenacao: 'padrao',
  pagina: 1,
  porPagina: 10,
}

function parseOptionalInt(value: string): number | undefined {
  const digits = value.trim()
  if (!digits || !/^\d+$/.test(digits)) return undefined
  const num = Number(digits)
  return Number.isSafeInteger(num) ? num : undefined
}

export function ConsultasClient({
  initialFiltros,
  initialResumo,
  initialConsulta,
  initialError = null,
}: ConsultasClientProps) {
  const router = useRouter()

  const [filtrosData, setFiltrosData] =
    useState<FiltrosConsultasData>(initialFiltros)
  const [resumo, setResumo] = useState<ResumoConsultasData>(initialResumo)
  const [consulta, setConsulta] =
    useState<ConsultaRebanhoResponse>(initialConsulta)

  const [activeTab, setActiveTab] = useState<ActiveTab>('consulta')
  const [filters, setFilters] = useState<QueryFilters>(DEFAULT_FILTERS)
  const [loadingList, setLoadingList] = useState(false)
  const [refreshingAll, setRefreshingAll] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError)

  const [drawerStack, setDrawerStack] = useState<string[]>([])
  const [drawerCodeMap, setDrawerCodeMap] = useState<Record<string, string>>({})
  const [drawerData, setDrawerData] =
    useState<RastreabilidadeAnimalDetalhe | null>(null)
  const [drawerLoading, setDrawerLoading] = useState(false)
  const [drawerError, setDrawerError] = useState<string | null>(null)
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('timeline')
  const [showRectifiedVaccines, setShowRectifiedVaccines] = useState(true)
  const [copiedId, setCopiedId] = useState(false)

  const requestSeqRef = useRef(0)

  const availablePastos = useMemo(() => {
    if (!filters.fazenda) return filtrosData.pastos
    return filtrosData.pastos.filter((p) => p.fazenda === filters.fazenda)
  }, [filtrosData.pastos, filters.fazenda])

  const hasActiveFilters = useMemo(() => {
    return (
      filters.busca !== '' ||
      filters.numeroMatriz !== '' ||
      filters.refMaterna !== '' ||
      filters.categoria !== '' ||
      filters.sexo !== '' ||
      filters.statusAoPe !== '' ||
      filters.racaId !== '' ||
      filters.fazenda !== '' ||
      filters.pastoId !== '' ||
      filters.ordenacao !== 'padrao'
    )
  }, [filters])

  async function executeServerQuery(nextFilters: QueryFilters) {
    const seq = ++requestSeqRef.current
    setLoadingList(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('ger_consultar_rebanho', {
        p_busca: nextFilters.busca.trim() || undefined,
        p_numero_matriz: parseOptionalInt(nextFilters.numeroMatriz),
        p_ref_materna: parseOptionalInt(nextFilters.refMaterna),
        p_sexo: nextFilters.sexo || undefined,
        p_categoria: nextFilters.categoria || undefined,
        p_raca_id: nextFilters.racaId || undefined,
        p_pasto_id: nextFilters.pastoId || undefined,
        p_fazenda: nextFilters.fazenda || undefined,
        p_status_ao_pe: nextFilters.statusAoPe || undefined,
        p_ordenacao: nextFilters.ordenacao,
        p_pagina: nextFilters.pagina,
        p_por_pagina: nextFilters.porPagina,
      })

      if (seq !== requestSeqRef.current) return

      if (error) {
        if (error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setErrorMsg(`Falha ao consultar rebanho: ${error.message}`)
        return
      }

      setConsulta(parseConsultaRebanho(data))
    } finally {
      if (seq === requestSeqRef.current) {
        setLoadingList(false)
      }
    }
  }

  function updateFiltersAndQuery(patch: Partial<QueryFilters>, resetPage = true) {
    const next: QueryFilters = {
      ...filters,
      ...patch,
      pagina: resetPage ? 1 : (patch.pagina ?? filters.pagina),
    }
    setFilters(next)
    void executeServerQuery(next)
  }

  async function reloadAll() {
    setRefreshingAll(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const [filtrosRes, resumoRes] = await Promise.all([
        supabase.rpc('ger_listar_filtros_consultas'),
        supabase.rpc('ger_resumo_consultas_rebanho'),
      ])
      if (filtrosRes.error?.code === '42501' || resumoRes.error?.code === '42501') {
        router.push('/acesso-negado')
        router.refresh()
        return
      }
      if (filtrosRes.error || resumoRes.error) {
        setErrorMsg(
          `Não foi possível atualizar os consolidados: ${
            filtrosRes.error?.message ?? resumoRes.error?.message
          }`
        )
      } else {
        setFiltrosData(parseFiltrosConsultas(filtrosRes.data))
        setResumo(parseResumoConsultas(resumoRes.data))
      }
      await executeServerQuery(filters)
      router.refresh()
    } finally {
      setRefreshingAll(false)
    }
  }

  async function openTraceability(
    animalId: string,
    mode: 'replace' | 'push' = 'replace'
  ) {
    setDrawerStack((prev) =>
      mode === 'push' ? [...prev, animalId] : [animalId]
    )
    setDrawerTab('timeline')
    setDrawerLoading(true)
    setDrawerError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.rpc(
        'ger_obter_rastreabilidade_animal',
        { p_animal_id: animalId }
      )
      if (error) {
        if (error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setDrawerError(
          `Não foi possível carregar a rastreabilidade: ${error.message}`
        )
        return
      }
      const parsed = parseRastreabilidadeAnimal(data)
      if (!parsed) {
        setDrawerError('Resposta inválida ao carregar rastreabilidade.')
        return
      }
      registerAnimalCodes(consulta.itens, parsed)
      setDrawerData(parsed)
    } finally {
      setDrawerLoading(false)
    }
  }

  async function navigateBackDrawer() {
    if (drawerStack.length <= 1) {
      setDrawerStack([])
      setDrawerData(null)
      return
    }
    const nextStack = drawerStack.slice(0, -1)
    const targetId = nextStack[nextStack.length - 1]
    setDrawerStack(nextStack)
    setDrawerTab('timeline')
    setDrawerLoading(true)
    setDrawerError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.rpc(
        'ger_obter_rastreabilidade_animal',
        { p_animal_id: targetId }
      )
      if (error) {
        setDrawerError(`Falha ao retornar na rastreabilidade: ${error.message}`)
        return
      }
      const parsed = parseRastreabilidadeAnimal(data)
      if (parsed) {
        registerAnimalCodes(consulta.itens, parsed)
      }
      setDrawerData(parsed)
    } finally {
      setDrawerLoading(false)
    }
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

  function registerAnimalCodes(
    itens: AnimalConsultaItem[],
    detalhe?: RastreabilidadeAnimalDetalhe | null
  ) {
    setDrawerCodeMap((prev) => {
      const next = { ...prev }
      for (const item of itens) {
        next[item.id] = formatAnimalCode(item)
        if (item.mae_id && item.mae_codigo_identificacao) {
          next[item.mae_id] = item.mae_codigo_identificacao
        }
      }
      if (detalhe) {
        next[detalhe.animal.id] = formatAnimalCode(detalhe.animal)
        if (detalhe.mae) {
          next[detalhe.mae.id] = formatAnimalCode(detalhe.mae)
        }
        for (const cria of detalhe.crias) {
          next[cria.id] = formatAnimalCode(cria)
        }
      }
      return next
    })
  }

  function getCachedAnimalCode(animalId: string): string {
    const cached = drawerCodeMap[animalId]
    if (cached) return cached
    const item = consulta.itens.find((i) => i.id === animalId)
    if (item) return formatAnimalCode(item)
    return formatAnimalCode(animalId)
  }

  function renderAnimalTitle(item: AnimalConsultaItem): string {
    if (item.categoria === 'MATRIZ' && item.numero_matriz != null) {
      return `Matriz nº ${item.numero_matriz} · ${formatAnimalCode(item)}`
    }
    return formatAnimalCode(item)
  }

  const drawerTimeline = useMemo(
    () =>
      drawerData
        ? buildAnimalTimeline(drawerData)
        : { cronologicos: [], legadosSemAno: [], totalEventos: 0 },
    [drawerData]
  )

  const drawerVacinacoesFiltered = useMemo(() => {
    if (!drawerData) return []
    return showRectifiedVaccines
      ? drawerData.vacinacoes
      : drawerData.vacinacoes.filter((v) => v.status === 'ATIVA')
  }, [drawerData, showRectifiedVaccines])

  const somaContagemPastos = useMemo(() => {
    return resumo.por_pasto.reduce(
      (acc, item) => ({
        total_animais: acc.total_animais + item.total_animais,
        matrizes: acc.matrizes + item.matrizes,
        matrizes_com_bezerro_ao_pe:
          acc.matrizes_com_bezerro_ao_pe + item.matrizes_com_bezerro_ao_pe,
        bezerros_ao_pe: acc.bezerros_ao_pe + item.bezerros_ao_pe,
        solteiros: acc.solteiros + item.solteiros,
      }),
      {
        total_animais: 0,
        matrizes: 0,
        matrizes_com_bezerro_ao_pe: 0,
        bezerros_ao_pe: 0,
        solteiros: 0,
      }
    )
  }, [resumo.por_pasto])

  return (
    <div className="space-y-4">
      {/* Cabeçalho Tendra */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">
            CONSULTAS &amp; RASTREABILIDADE CONSOLIDADA (SPEC-09)
          </p>
          <h1 className="font-display text-[32px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Consultas e Rastreabilidade
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Pesquisa unificada, contagens por pasto e categoria sem duplicidade
            e histórico completo de vida do animal em modo somente leitura.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>SOMENTE LEITURA</span>
          </span>
          <button
            type="button"
            onClick={reloadAll}
            disabled={refreshingAll || loadingList}
            className="btn-outline inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-xs"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshingAll ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Atualizar</span>
          </button>
        </div>
      </section>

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

      {/* 4 KPIs Clicáveis Brasa */}
      <section className="grid grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab('consulta')
            updateFiltersAndQuery({ categoria: '', statusAoPe: '' })
          }}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.1)] px-4 py-3 text-left transition hover:border-[var(--accent-primary)]"
          style={{ background: 'var(--tile-sand)' }}
        >
          <span className="eyebrow">TOTAL DO REBANHO</span>
          <div className="font-num text-[34px] text-[var(--ink-primary)]">
            {resumo.totais_gerais.total_animais}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            {resumo.totais_gerais.femeas} fêmea(s) ·{' '}
            {resumo.totais_gerais.machos} macho(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('consulta')
            updateFiltersAndQuery({ categoria: 'MATRIZ', statusAoPe: '' })
          }}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.1)] px-4 py-3 text-left transition hover:border-[var(--accent-primary)]"
          style={{ background: 'var(--tile-mint)' }}
        >
          <span className="eyebrow">MATRIZES</span>
          <div className="font-num text-[34px] text-[var(--ink-primary)]">
            {resumo.totais_gerais.matrizes}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            {resumo.totais_gerais.matrizes_com_bezerro_ao_pe} com cria ao pé ·{' '}
            {resumo.totais_gerais.matrizes_sem_bezerro_ao_pe} sem cria
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('consulta')
            updateFiltersAndQuery({
              categoria: 'BEZERRO_AO_PE',
              statusAoPe: '',
            })
          }}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.1)] px-4 py-3 text-left transition hover:border-[var(--accent-primary)]"
          style={{ background: 'var(--tile-butter)' }}
        >
          <span className="eyebrow">BEZERROS AO PÉ</span>
          <div className="font-num text-[34px] text-[var(--ink-primary)]">
            {resumo.totais_gerais.bezerros_ao_pe}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Contados distintamente das mães
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('consulta')
            updateFiltersAndQuery({ categoria: 'SOLTEIRO', statusAoPe: '' })
          }}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.1)] px-4 py-3 text-left transition hover:border-[var(--accent-primary)]"
          style={{ background: 'var(--tile-peach)' }}
        >
          <span className="eyebrow">GADO SOLTEIRO</span>
          <div className="font-num text-[34px] text-[var(--ink-primary)]">
            {resumo.totais_gerais.solteiros}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Cadastro inicial + desmamados
          </p>
        </button>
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
              onClick={() => setActiveTab('consulta')}
              className={`cursor-pointer border-b-2 pb-2.5 text-sm font-bold transition ${
                activeTab === 'consulta'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Consulta de animais ({consulta.total})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('contagens')}
              className={`cursor-pointer border-b-2 pb-2.5 text-sm font-bold transition ${
                activeTab === 'contagens'
                  ? 'border-[var(--accent-primary)] text-[var(--ink-primary)]'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Contagens por pasto e categoria ({resumo.por_pasto.length})
            </button>
          </div>

          <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
            Filtros e paginação no servidor · Projeções autorizadas sem escrita
          </span>
        </nav>

        {activeTab === 'consulta' ? (
          <>
            {/* Painel de Filtros Combinados no Servidor */}
            <div className="space-y-2.5 rounded-[18px] bg-[var(--tile-sand)] p-3.5">
              <div className="grid grid-cols-12 gap-2.5">
                <div className="relative col-span-4">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    type="search"
                    value={filters.busca}
                    onChange={(e) =>
                      updateFiltersAndQuery({ busca: e.target.value })
                    }
                    placeholder="Buscar ID (#M00001), matriz, mãe, raça ou pasto..."
                    aria-label="Pesquisa consolidada"
                    className="input-well h-9 bg-white pl-10 text-xs"
                  />
                </div>

                <div className="col-span-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.numeroMatriz}
                    onChange={(e) =>
                      updateFiltersAndQuery({
                        numeroMatriz: e.target.value.replace(/[^\d]/g, ''),
                      })
                    }
                    placeholder="Nº matriz"
                    aria-label="Filtrar por número da matriz"
                    className="input-well font-mono-meta h-9 bg-white text-xs"
                  />
                </div>

                <div className="col-span-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={filters.refMaterna}
                    onChange={(e) =>
                      updateFiltersAndQuery({
                        refMaterna: e.target.value.replace(/[^\d]/g, ''),
                      })
                    }
                    placeholder="Ref. materna (nº)"
                    aria-label="Filtrar por referência materna"
                    className="input-well font-mono-meta h-9 bg-white text-xs"
                  />
                </div>

                <div className="col-span-2">
                  <select
                    aria-label="Filtrar por categoria"
                    value={filters.categoria}
                    onChange={(e) =>
                      updateFiltersAndQuery({
                        categoria: e.target.value,
                        statusAoPe:
                          e.target.value && e.target.value !== 'MATRIZ'
                            ? ''
                            : filters.statusAoPe,
                      })
                    }
                    className="input-well h-9 bg-white text-xs"
                  >
                    <option value="">Todas categorias</option>
                    <option value="MATRIZ">Matrizes</option>
                    <option value="BEZERRO_AO_PE">Bezerros ao pé</option>
                    <option value="SOLTEIRO">Gado solteiro</option>
                  </select>
                </div>

                <div className="col-span-2">
                  <select
                    aria-label="Filtrar por sexo"
                    value={filters.sexo}
                    onChange={(e) =>
                      updateFiltersAndQuery({ sexo: e.target.value })
                    }
                    className="input-well h-9 bg-white text-xs"
                  >
                    <option value="">Todos os sexos</option>
                    <option value="F">Fêmeas</option>
                    <option value="M">Machos</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 items-center gap-2.5">
                <div className="col-span-2">
                  <select
                    aria-label="Filtrar por fazenda"
                    value={filters.fazenda}
                    onChange={(e) =>
                      updateFiltersAndQuery({
                        fazenda: e.target.value,
                        pastoId: '',
                      })
                    }
                    className="input-well h-9 bg-white text-xs"
                  >
                    <option value="">Todas as fazendas</option>
                    {filtrosData.fazendas.map((faz) => (
                      <option key={faz} value={faz}>
                        {faz}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-3">
                  <select
                    aria-label="Filtrar por pasto"
                    value={filters.pastoId}
                    onChange={(e) =>
                      updateFiltersAndQuery({ pastoId: e.target.value })
                    }
                    className="input-well h-9 bg-white text-xs"
                  >
                    <option value="">Todos os pastos</option>
                    {availablePastos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.ativo
                          ? `${p.nome} · ${p.fazenda}`
                          : `${p.nome} · ${p.fazenda} (Inativo)`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2">
                  <select
                    aria-label="Filtrar por raça"
                    value={filters.racaId}
                    onChange={(e) =>
                      updateFiltersAndQuery({ racaId: e.target.value })
                    }
                    className="input-well h-9 bg-white text-xs"
                  >
                    <option value="">Todas as raças</option>
                    {filtrosData.racas.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.ativo ? r.nome : `${r.nome} (Inativa)`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2">
                  <select
                    aria-label="Filtrar por status ao pé"
                    value={filters.statusAoPe}
                    onChange={(e) =>
                      updateFiltersAndQuery({ statusAoPe: e.target.value })
                    }
                    className="input-well h-9 bg-white text-xs"
                  >
                    <option value="">Status ao pé (todos)</option>
                    <option value="COM_BEZERRO_AO_PE">Com bezerro ao pé</option>
                    <option value="SEM_BEZERRO_AO_PE">Sem bezerro ao pé</option>
                  </select>
                </div>

                <div className="col-span-3 flex items-center gap-1.5">
                  <select
                    aria-label="Ordenação"
                    value={filters.ordenacao}
                    onChange={(e) =>
                      updateFiltersAndQuery({
                        ordenacao: e.target.value as OrdenacaoConsulta,
                      })
                    }
                    className="input-well h-9 bg-white text-xs"
                  >
                    <option value="padrao">Ordenar: Padrão</option>
                    <option value="matriz_asc">Matriz (crescente)</option>
                    <option value="matriz_desc">Matriz (decrescente)</option>
                    <option value="pasto_asc">Fazenda / Pasto</option>
                    <option value="recentes">Cadastro mais recente</option>
                  </select>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilters(DEFAULT_FILTERS)
                        void executeServerQuery(DEFAULT_FILTERS)
                      }}
                      title="Limpar todos os filtros"
                      aria-label="Limpar todos os filtros"
                      className="btn-outline inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center p-0"
                    >
                      <FilterX className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Tabela Consolidada */}
            {consulta.itens.length === 0 ? (
              <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-8 text-center">
                <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                  Nenhum animal encontrado para os filtros informados
                </p>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  Ajuste os critérios de pesquisa ou limpe os filtros para
                  exibir todo o rebanho cadastrado.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs uppercase">
                      <th className="eyebrow py-3 pr-3">Animal / Origem</th>
                      <th className="eyebrow py-3 pr-3">Categoria &amp; Sexo</th>
                      <th className="eyebrow py-3 pr-3">Mãe / Status ao Pé</th>
                      <th className="eyebrow py-3 pr-3">Nascimento</th>
                      <th className="eyebrow py-3 pr-3">Raça &amp; Pasto Atual</th>
                      <th className="eyebrow py-3 pr-3">Eventos</th>
                      <th className="eyebrow py-3 text-right">Rastreabilidade</th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y divide-[var(--border-subtle)] transition ${
                      loadingList ? 'opacity-60' : ''
                    }`}
                  >
                    {consulta.itens.map((item) => {
                      const nascInfo = formatNascimentoComPrecisao({
                        dataCompleta: item.data_nascimento_completa,
                        diaNascimento: item.dia_nascimento,
                        mesNascimento: item.mes_nascimento,
                        precisao: item.nascimento_precisao,
                      })
                      return (
                        <tr
                          key={item.id}
                          className="transition hover:bg-[rgba(230,221,208,0.28)]"
                        >
                          <td className="py-3 pr-3">
                            <div className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                              {renderAnimalTitle(item)}
                            </div>
                            <div className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              {formatOrigemLabel(item.origem_cadastro)}
                            </div>
                          </td>

                          <td className="py-3 pr-3">
                            <span className="status-pill bg-[var(--tile-sand)] text-[var(--ink-primary)]">
                              {formatCategoriaLabel(item.categoria)}
                            </span>
                            <div className="mt-1 text-xs text-[var(--ink-secondary)]">
                              {formatSexoLabel(item.sexo)}
                              {item.categoria === 'MATRIZ' &&
                              item.mes_matriz != null &&
                              item.ano_matriz != null
                                ? ` · Matriz desde ${formatMesAnoMatriz(item.mes_matriz, item.ano_matriz)}`
                                : ''}
                            </div>
                          </td>

                          <td className="py-3 pr-3 text-xs">
                            {item.categoria === 'MATRIZ' ? (
                              <div className="space-y-1">
                                <span
                                  className="status-pill text-[11px]"
                                  style={
                                    item.com_bezerro_ao_pe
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
                                  {item.com_bezerro_ao_pe
                                    ? 'COM BEZERRO AO PÉ'
                                    : 'SEM BEZERRO AO PÉ'}
                                </span>
                                <div className="font-mono-meta text-[11px] text-[var(--ink-secondary)]">
                                  {item.total_crias_count === 0
                                    ? 'Sem crias vinculadas'
                                    : `${item.crias_ao_pe_count} ao pé · ${item.crias_desmamadas_count} desm. · ${item.crias_legadas_count} leg.`}
                                </div>
                              </div>
                            ) : item.mae_id ? (
                              <div>
                                <div className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                                  {item.mae_numero_matriz != null
                                    ? `Matriz nº ${item.mae_numero_matriz}`
                                    : formatAnimalCode({
                                        codigo_identificacao:
                                          item.mae_codigo_identificacao,
                                        id: item.mae_id,
                                      })}
                                </div>
                                <div className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                                  Mãe{' '}
                                  {formatAnimalCode({
                                    codigo_identificacao:
                                      item.mae_codigo_identificacao,
                                    id: item.mae_id,
                                  })}
                                </div>
                              </div>
                            ) : (
                              <span className="font-mono-meta text-[var(--ink-muted)]">
                                Sem ref. materna
                              </span>
                            )}
                          </td>

                          <td className="py-3 pr-3 text-xs">
                            <div className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                              {nascInfo.principal}
                            </div>
                            <span
                              className="font-mono-meta inline-block rounded-full px-2 py-0.5 text-[10px]"
                              style={
                                item.nascimento_precisao === 'COMPLETA_PARTO'
                                  ? {
                                      background: 'var(--tile-mint)',
                                      color: 'var(--status-success)',
                                    }
                                  : {
                                      background: 'var(--tile-butter)',
                                      color: 'var(--ink-primary)',
                                    }
                              }
                            >
                              {nascInfo.badgeLabel}
                            </span>
                          </td>

                          <td className="py-3 pr-3 text-xs">
                            <div className="font-semibold text-[var(--ink-primary)]">
                              {item.raca_nome}
                              {!item.raca_ativo ? ' (Inativa)' : ''}
                            </div>
                            <div className="text-[var(--ink-secondary)]">
                              {item.pasto_nome} · {item.pasto_fazenda}
                              {!item.pasto_ativo ? ' (Inativo)' : ''}
                            </div>
                          </td>

                          <td className="py-3 pr-3">
                            <div className="font-mono-meta space-y-0.5 text-[11px] text-[var(--ink-secondary)]">
                              <div>
                                {item.total_partos_count} parto(s) ·{' '}
                                {item.total_movimentacoes_count} mov.
                              </div>
                              <div>
                                {item.vacinas_ativas_count} vacina(s) ativa(s)
                                {item.vacinas_retificadas_count > 0
                                  ? ` (${item.vacinas_retificadas_count} ret.)`
                                  : ''}
                              </div>
                            </div>
                          </td>

                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                void openTraceability(item.id, 'replace')
                              }
                              className="btn-pine inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Rastrear</span>
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Paginação no Servidor */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-secondary)]">
              <div className="flex items-center gap-3">
                <span className="font-mono-meta">
                  Página {consulta.pagina} de {consulta.total_paginas} (
                  {consulta.total} registro(s) no servidor)
                </span>
                <label className="flex items-center gap-1.5">
                  <span>Por página:</span>
                  <select
                    aria-label="Itens por página"
                    value={filters.porPagina}
                    onChange={(e) =>
                      updateFiltersAndQuery({
                        porPagina: Number(e.target.value),
                      })
                    }
                    className="h-8 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-2.5 text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingList || consulta.pagina <= 1}
                  onClick={() =>
                    updateFiltersAndQuery(
                      { pagina: Math.max(1, consulta.pagina - 1) },
                      false
                    )
                  }
                  className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  disabled={
                    loadingList || consulta.pagina >= consulta.total_paginas
                  }
                  onClick={() =>
                    updateFiltersAndQuery(
                      {
                        pagina: Math.min(
                          consulta.total_paginas,
                          consulta.pagina + 1
                        ),
                      },
                      false
                    )
                  }
                  className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs"
                >
                  <span>Próxima</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          /* Aba 2: Contagens Exatas por Pasto e Fazenda */
          <div className="space-y-5">
            <div className="rounded-[18px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-sand)] px-4 py-3 text-xs text-[var(--ink-secondary)]">
              <strong className="text-[var(--ink-primary)]">
                Regra de contagem sem duplicação (T09.02):
              </strong>{' '}
              uma matriz com bezerro ao pé no mesmo pasto contabiliza{' '}
              <strong>1 Matriz</strong> (com indicação &ldquo;com cria ao
              pé&rdquo;) e <strong>1 Bezerro ao pé</strong> (= 2 animais físicos
              distintos no rebanho).
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs uppercase">
                    <th className="eyebrow py-3 pr-3">Pasto &amp; Fazenda</th>
                    <th className="eyebrow py-3 pr-3 text-right">Total Animais</th>
                    <th className="eyebrow py-3 pr-3 text-right">Matrizes</th>
                    <th className="eyebrow py-3 pr-3 text-right">Matrizes c/ Cria ao Pé</th>
                    <th className="eyebrow py-3 pr-3 text-right">Bezerros ao Pé</th>
                    <th className="eyebrow py-3 pr-3 text-right">Solteiros</th>
                    <th className="eyebrow py-3 text-right">Filtrar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {resumo.por_pasto.map((row) => (
                    <tr
                      key={row.pasto_id}
                      className="transition hover:bg-[rgba(230,221,208,0.28)]"
                    >
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-[var(--ink-primary)]">
                          {row.pasto_nome}
                          {!row.pasto_ativo ? ' (Inativo)' : ''}
                        </div>
                        <div className="font-mono-meta text-xs text-[var(--ink-secondary)]">
                          {row.fazenda}
                        </div>
                      </td>
                      <td className="font-num py-3 pr-3 text-right text-xl text-[var(--ink-primary)]">
                        {row.total_animais}
                      </td>
                      <td className="font-num py-3 pr-3 text-right text-xl text-[var(--ink-primary)]">
                        {row.matrizes}
                      </td>
                      <td className="font-num py-3 pr-3 text-right text-xl text-[var(--status-success)]">
                        {row.matrizes_com_bezerro_ao_pe}
                      </td>
                      <td className="font-num py-3 pr-3 text-right text-xl text-[var(--ink-primary)]">
                        {row.bezerros_ao_pe}
                      </td>
                      <td className="font-num py-3 pr-3 text-right text-xl text-[var(--ink-primary)]">
                        {row.solteiros}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('consulta')
                            updateFiltersAndQuery({
                              ...DEFAULT_FILTERS,
                              pastoId: row.pasto_id,
                            })
                          }}
                          className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs"
                        >
                          <SearchCheck className="h-3.5 w-3.5" />
                          <span>Ver animais</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[var(--brasa-verde-pinho)] bg-[var(--tile-mint)] font-bold">
                    <td className="py-3 pr-3 text-xs uppercase tracking-wider text-[var(--ink-primary)]">
                      TOTAL GERAL CONSOLIDADO
                    </td>
                    <td className="font-num py-3 pr-3 text-right text-2xl text-[var(--ink-primary)]">
                      {somaContagemPastos.total_animais}
                    </td>
                    <td className="font-num py-3 pr-3 text-right text-2xl text-[var(--ink-primary)]">
                      {somaContagemPastos.matrizes}
                    </td>
                    <td className="font-num py-3 pr-3 text-right text-2xl text-[var(--status-success)]">
                      {somaContagemPastos.matrizes_com_bezerro_ao_pe}
                    </td>
                    <td className="font-num py-3 pr-3 text-right text-2xl text-[var(--ink-primary)]">
                      {somaContagemPastos.bezerros_ao_pe}
                    </td>
                    <td className="font-num py-3 pr-3 text-right text-2xl text-[var(--ink-primary)]">
                      {somaContagemPastos.solteiros}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Resumo por Fazenda e Eventos Históricos */}
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-[18px] border border-[rgba(30,74,61,0.1)] bg-white p-4">
                <p className="eyebrow mb-2">CONSOLIDADO POR FAZENDA</p>
                <div className="space-y-2">
                  {resumo.por_fazenda.map((faz) => (
                    <div
                      key={faz.fazenda}
                      className="flex items-center justify-between rounded-xl bg-[var(--tile-sand)] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[var(--ink-primary)]">
                          {faz.fazenda}
                        </div>
                        <div className="font-mono-meta text-[11px] text-[var(--ink-secondary)]">
                          {faz.total_pastos} pasto(s) · {faz.matrizes} matriz(es) ·{' '}
                          {faz.bezerros_ao_pe} ao pé · {faz.solteiros} solteiro(s)
                        </div>
                      </div>
                      <div className="font-num text-2xl text-[var(--ink-primary)]">
                        {faz.total_animais}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[18px] border border-[rgba(30,74,61,0.1)] bg-white p-4">
                <p className="eyebrow mb-2">EVENTOS HISTÓRICOS NO REBANHO</p>
                <dl className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[var(--tile-butter)] p-3">
                    <dt className="eyebrow text-[10px]">PARTOS REGISTRADOS</dt>
                    <dd className="font-num mt-1 text-2xl text-[var(--ink-primary)]">
                      {resumo.eventos_totais.partos}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[var(--tile-peach)] p-3">
                    <dt className="eyebrow text-[10px]">DESMAMES REGISTRADOS</dt>
                    <dd className="font-num mt-1 text-2xl text-[var(--ink-primary)]">
                      {resumo.eventos_totais.desmames}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[var(--tile-sky)] p-3">
                    <dt className="eyebrow text-[10px]">MOVIMENTAÇÕES</dt>
                    <dd className="font-num mt-1 text-2xl text-[var(--ink-primary)]">
                      {resumo.eventos_totais.movimentacoes_operacoes}
                    </dd>
                    <span className="font-mono-meta text-[10px] text-[var(--ink-secondary)]">
                      {resumo.eventos_totais.movimentacoes_registros} histórico(s) individuais
                    </span>
                  </div>
                  <div className="rounded-xl bg-[var(--tile-blush)] p-3">
                    <dt className="eyebrow text-[10px]">VACINAÇÕES ATIVAS</dt>
                    <dd className="font-num mt-1 text-2xl text-[var(--ink-primary)]">
                      {resumo.eventos_totais.aplicacoes_vacina_ativas}
                    </dd>
                    <span className="font-mono-meta text-[10px] text-[var(--ink-secondary)]">
                      {resumo.eventos_totais.aplicacoes_vacina_retificadas} retificada(s) no histórico
                    </span>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Drawer Lateral Direito — Rastreabilidade Integral do Animal */}
      {drawerStack.length > 0 && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-rastreabilidade-title"
        >
          <div className="flex h-full w-full max-w-[680px] flex-col bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-white px-6 py-5">
              <div>
                <div className="flex items-center gap-2">
                  {drawerStack.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void navigateBackDrawer()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--tile-sand)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>
                        Voltar para{' '}
                        {getCachedAnimalCode(
                          drawerStack[drawerStack.length - 2]
                        )}
                      </span>
                    </button>
                  )}
                  <span className="eyebrow">
                    RASTREABILIDADE COMPLETA · SOMENTE LEITURA
                  </span>
                </div>

                <h2
                  id="drawer-rastreabilidade-title"
                  className="font-display mt-1 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {drawerLoading || !drawerData
                    ? 'Carregando rastreabilidade...'
                    : drawerData.animal.categoria === 'MATRIZ' &&
                        drawerData.animal.numero_matriz != null
                      ? `Matriz nº ${drawerData.animal.numero_matriz} · ${formatAnimalCode(drawerData.animal)}`
                      : formatAnimalCode(drawerData.animal)}
                </h2>

                {drawerData && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="font-mono-meta text-xs font-semibold text-[var(--ink-secondary)]">
                      ID {formatAnimalCode(drawerData.animal)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void copyFullId(formatAnimalCode(drawerData.animal))
                      }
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
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setDrawerStack([])
                  setDrawerData(null)
                }}
                className="rbtn cursor-pointer"
                aria-label="Fechar rastreabilidade"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {drawerError && (
                <div
                  role="alert"
                  className="rounded-[14px] border border-[rgba(180,35,24,0.28)] bg-[var(--status-danger-soft)] p-3 text-xs font-medium text-[var(--status-danger)]"
                >
                  {drawerError}
                </div>
              )}

              {drawerData && !drawerLoading && (
                <>
                  {/* Ficha Estrutural com Distinção de Data Parcial/Legada */}
                  {(() => {
                    const nasc = formatNascimentoComPrecisao({
                      dataCompleta: drawerData.animal.data_nascimento_completa,
                      diaNascimento: drawerData.animal.dia_nascimento,
                      mesNascimento: drawerData.animal.mes_nascimento,
                      precisao: drawerData.animal.nascimento_precisao,
                    })
                    return (
                      <div className="bento-card grid grid-cols-2 gap-3 bg-white p-4 text-xs">
                        <div>
                          <span className="eyebrow text-[10px]">
                            CATEGORIA, SEXO &amp; ORIGEM
                          </span>
                          <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                            {formatCategoriaLabel(drawerData.animal.categoria)} ·{' '}
                            {formatSexoLabel(drawerData.animal.sexo)} ·{' '}
                            {formatOrigemLabel(drawerData.animal.origem_cadastro)}
                          </p>
                        </div>
                        <div>
                          <span className="eyebrow text-[10px]">RAÇA</span>
                          <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                            {drawerData.animal.raca_nome}
                            {!drawerData.animal.raca_ativo ? ' (Inativa)' : ''}
                          </p>
                        </div>
                        <div>
                          <span className="eyebrow text-[10px]">
                            LOCALIZAÇÃO ATUAL
                          </span>
                          <p className="mt-1 flex items-center gap-1 font-semibold text-[var(--ink-primary)]">
                            <MapPin className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                            <span>
                              {drawerData.animal.pasto_nome} ·{' '}
                              {drawerData.animal.pasto_fazenda}
                            </span>
                          </p>
                        </div>
                        <div>
                          <span className="eyebrow text-[10px]">
                            DATA DE NASCIMENTO
                          </span>
                          <p className="font-mono-meta mt-1 font-semibold text-[var(--ink-primary)]">
                            {nasc.principal}{' '}
                            <span className="ml-1 rounded-full bg-[var(--tile-sand)] px-2 py-0.5 text-[10px] font-medium">
                              {nasc.badgeLabel}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                            {nasc.observacao}
                          </p>
                        </div>
                        {drawerData.animal.categoria === 'MATRIZ' && (
                          <div className="col-span-2 rounded-xl bg-[var(--tile-mint)] p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[var(--status-success)]">
                                {drawerData.animal.com_bezerro_ao_pe
                                  ? 'STATUS: COM BEZERRO AO PÉ'
                                  : 'STATUS: SEM BEZERRO AO PÉ'}
                              </span>
                              <span className="font-mono-meta text-[11px] text-[var(--ink-primary)]">
                                Matriz nº {drawerData.animal.numero_matriz} ·
                                Início{' '}
                                {formatMesAnoMatriz(
                                  drawerData.animal.mes_matriz,
                                  drawerData.animal.ano_matriz
                                )}
                              </span>
                            </div>
                            <p className="font-mono-meta mt-1 text-[11px] text-[var(--ink-secondary)]">
                              Total histórico de crias:{' '}
                              <strong>
                                {drawerData.animal.total_crias_count}
                              </strong>{' '}
                              ({drawerData.animal.crias_ao_pe_count} ao pé ·{' '}
                              {drawerData.animal.crias_desmamadas_count}{' '}
                              desmamada(s) ·{' '}
                              {drawerData.animal.crias_legadas_count} legado(s))
                            </p>
                          </div>
                        )}
                      </div>
                    )
                  })()}

                  {/* Sub-tabs internas do Drawer */}
                  <nav
                    aria-label="Rastreabilidade sections"
                    className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-2"
                  >
                    {(
                      [
                        {
                          id: 'timeline',
                          label: `Linha do tempo (${drawerTimeline.totalEventos})`,
                        },
                        {
                          id: 'familia',
                          label: `Mãe & Crias (${(drawerData.mae ? 1 : 0) + drawerData.crias.length})`,
                        },
                        {
                          id: 'reproducao',
                          label: `Partos & Desmames (${drawerData.partos_como_mae.length + drawerData.desmames_das_crias.length + (drawerData.nascimento_proprio ? 1 : 0) + (drawerData.desmame_proprio ? 1 : 0)})`,
                        },
                        {
                          id: 'movimentacoes',
                          label: `Movimentações (${drawerData.movimentacoes.length})`,
                        },
                        {
                          id: 'vacinacoes',
                          label: `Vacinações (${drawerData.vacinacoes.length})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDrawerTab(tab.id)}
                        className="cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition"
                        style={
                          drawerTab === tab.id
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
                        {tab.label}
                      </button>
                    ))}
                  </nav>

                  {/* Conteúdo da aba do Drawer */}
                  {drawerTab === 'timeline' && (
                    <div className="space-y-4">
                      <section
                        aria-label="Eventos cronológicos"
                        className="space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="eyebrow text-[10px]">
                            EVENTOS CRONOLÓGICOS (
                            {drawerTimeline.cronologicos.length})
                          </p>
                          <span className="font-mono-meta text-[10px] text-[var(--ink-muted)]">
                            Mais recente → mais antigo · Sem inferência de datas
                          </span>
                        </div>

                        {drawerTimeline.cronologicos.length === 0 ? (
                          <div className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-sand)] p-4 text-xs text-[var(--ink-secondary)]">
                            Nenhum evento operacional com data completa ou
                            competência mês/ano registrado até o momento.
                          </div>
                        ) : (
                          drawerTimeline.cronologicos.map((entry) => (
                            <article
                              key={entry.key}
                              data-timeline-section="cronologico"
                              data-timeline-key={entry.key}
                              data-timeline-precision={entry.precisao}
                              className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-white p-3.5 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className="status-pill text-[10px]"
                                      style={{
                                        background: entry.badgeBg,
                                        color: entry.badgeColor,
                                      }}
                                    >
                                      {entry.badge}
                                    </span>
                                    {entry.precisao === 'MES_ANO' && (
                                      <span className="font-mono-meta rounded-full bg-[var(--tile-sand)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                                        {entry.precisaoLabel}
                                      </span>
                                    )}
                                  </div>
                                  <h4 className="font-display mt-1.5 text-sm font-bold text-[var(--ink-primary)]">
                                    {entry.titulo}
                                  </h4>
                                  <p className="mt-0.5 font-medium text-[var(--ink-secondary)]">
                                    {entry.subtitulo}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                                    {entry.detalhe}
                                  </p>
                                </div>
                                <span className="font-mono-meta shrink-0 text-[11px] font-semibold text-[var(--ink-primary)]">
                                  {entry.data}
                                </span>
                              </div>
                            </article>
                          ))
                        )}
                      </section>

                      {drawerTimeline.legadosSemAno.length > 0 && (
                        <section
                          aria-label="Registros legados sem ano"
                          className="space-y-2.5 border-t border-dashed border-[rgba(30,74,61,0.2)] pt-3.5"
                        >
                          <div className="space-y-0.5">
                            <p className="eyebrow text-[10px]">
                              REGISTROS LEGADOS SEM ANO / SEM DATA COMPLETA (
                              {drawerTimeline.legadosSemAno.length})
                            </p>
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              Preservados separadamente da linha cronológica —
                              sem inferência artificial de data, ano ou idade.
                            </p>
                          </div>

                          {drawerTimeline.legadosSemAno.map((entry) => (
                            <article
                              key={entry.key}
                              data-timeline-section="legado-sem-ano"
                              data-timeline-key={entry.key}
                              data-timeline-precision={entry.precisao}
                              className="rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-sand)] p-3.5 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className="status-pill text-[10px]"
                                      style={{
                                        background: entry.badgeBg,
                                        color: entry.badgeColor,
                                      }}
                                    >
                                      {entry.badge}
                                    </span>
                                    <span className="font-mono-meta rounded-full bg-white px-2 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                                      {entry.precisaoLabel}
                                    </span>
                                  </div>
                                  <h4 className="font-display mt-1.5 text-sm font-bold text-[var(--ink-primary)]">
                                    {entry.titulo}
                                  </h4>
                                  <p className="mt-0.5 font-medium text-[var(--ink-secondary)]">
                                    {entry.subtitulo}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                                    {entry.detalhe}
                                  </p>
                                </div>
                                <span className="font-mono-meta shrink-0 text-[11px] font-semibold text-[var(--ink-primary)]">
                                  {entry.data}
                                </span>
                              </div>
                            </article>
                          ))}
                        </section>
                      )}
                    </div>
                  )}

                  {drawerTab === 'familia' && (
                    <div className="space-y-3 text-xs">
                      <div className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-white p-4">
                        <p className="eyebrow mb-2 text-[10px]">
                          REFERÊNCIA MATERNA (MÃE)
                        </p>
                        {drawerData.mae ? (
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <div className="font-display text-sm font-bold text-[var(--ink-primary)]">
                                {drawerData.mae.numero_matriz != null
                                  ? `Matriz nº ${drawerData.mae.numero_matriz} · ${formatAnimalCode(drawerData.mae)}`
                                  : formatAnimalCode(drawerData.mae)}
                              </div>
                              <div className="mt-0.5 text-[var(--ink-secondary)]">
                                {drawerData.mae.raca_nome} ·{' '}
                                {drawerData.mae.pasto_nome} (
                                {drawerData.mae.pasto_fazenda})
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void openTraceability(
                                  drawerData.mae!.id,
                                  'push'
                                )
                              }
                              className="btn-outline h-8 cursor-pointer px-3 text-xs"
                            >
                              Abrir mãe
                            </button>
                          </div>
                        ) : (
                          <p className="text-[var(--ink-muted)]">
                            Sem referência materna cadastrada.
                          </p>
                        )}
                      </div>

                      <div className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-white p-4">
                        <p className="eyebrow mb-2 text-[10px]">
                          CRIAS VINCULADAS ({drawerData.crias.length})
                        </p>
                        {drawerData.crias.length === 0 ? (
                          <p className="text-[var(--ink-muted)]">
                            Nenhuma cria vinculada a este animal.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {drawerData.crias.map((cria) => {
                              const criaNasc = formatNascimentoComPrecisao({
                                dataCompleta: cria.data_nascimento_completa,
                                diaNascimento: cria.dia_nascimento,
                                mesNascimento: cria.mes_nascimento,
                                precisao: cria.nascimento_precisao,
                              })
                              return (
                                <div
                                  key={cria.id}
                                  className="flex items-center justify-between gap-3 rounded-xl bg-[var(--tile-sand)] px-3.5 py-2.5"
                                >
                                  <div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                                        {cria.numero_matriz != null
                                          ? `Matriz nº ${cria.numero_matriz} · ${formatAnimalCode(cria)}`
                                          : formatAnimalCode(cria)}
                                      </span>
                                      <span className="status-pill bg-white text-[10px] text-[var(--ink-primary)]">
                                        {formatTipoVinculoCria(
                                          cria.tipo_vinculo
                                        )}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                                      {formatSexoLabel(cria.sexo)} ·{' '}
                                      {cria.raca_nome} · Nasc.: {criaNasc.principal}{' '}
                                      ({criaNasc.badgeLabel})
                                      {cria.data_desmame
                                        ? ` · Desmame: ${formatIsoDatePtBr(cria.data_desmame)}`
                                        : ''}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void openTraceability(cria.id, 'push')
                                    }
                                    className="btn-outline h-8 shrink-0 cursor-pointer px-3 text-xs"
                                  >
                                    Rastrear
                                  </button>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {drawerTab === 'reproducao' && (
                    <div className="space-y-3 text-xs">
                      {drawerData.nascimento_proprio && (
                        <div className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-butter)] p-3.5">
                          <div className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                            <Baby className="h-4 w-4" />
                            <span>Nascimento próprio registrado</span>
                          </div>
                          <p className="font-mono-meta mt-1 text-[var(--ink-secondary)]">
                            Parto #
                            {drawerData.nascimento_proprio.parto_id
                              .slice(0, 8)
                              .toUpperCase()}{' '}
                            em{' '}
                            {formatIsoDatePtBr(
                              drawerData.nascimento_proprio.data_parto
                            )}{' '}
                            (
                            {drawerData.nascimento_proprio.origem === 'LEGADO'
                              ? 'Cria legada'
                              : 'Parto'}
                            )
                          </p>
                        </div>
                      )}

                      {drawerData.desmame_proprio && (
                        <div className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-peach)] p-3.5">
                          <div className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                            <Sprout className="h-4 w-4" />
                            <span>Desmame próprio registrado</span>
                          </div>
                          <p className="font-mono-meta mt-1 text-[var(--ink-secondary)]">
                            Desmame #
                            {drawerData.desmame_proprio.id
                              .slice(0, 8)
                              .toUpperCase()}{' '}
                            em{' '}
                            {formatIsoDatePtBr(
                              drawerData.desmame_proprio.data_desmame
                            )}{' '}
                            · Por{' '}
                            {drawerData.desmame_proprio.operador_nome ??
                              'Operador'}
                          </p>
                        </div>
                      )}

                      <div className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-white p-4">
                        <p className="eyebrow mb-2 text-[10px]">
                          PARTOS COMO MATRIZ ({drawerData.partos_como_mae.length})
                        </p>
                        {drawerData.partos_como_mae.length === 0 ? (
                          <p className="text-[var(--ink-muted)]">
                            Nenhum parto registrado como matriz.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {drawerData.partos_como_mae.map((pt) => (
                              <div
                                key={pt.id}
                                className="rounded-xl bg-[var(--tile-sand)] p-3"
                              >
                                <div className="flex items-center justify-between font-semibold text-[var(--ink-primary)]">
                                  <span>
                                    Parto #{pt.id.slice(0, 8).toUpperCase()} (
                                    {pt.origem === 'LEGADO' ? 'Cria legada' : 'Parto'})
                                  </span>
                                  <span className="font-mono-meta">
                                    {formatIsoDatePtBr(pt.data_parto)}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                                  {pt.promoveu_mae
                                    ? `Promoveu fêmea solteira para Matriz nº ${pt.numero_matriz_atribuido ?? '—'}`
                                    : 'Matriz mantida'}{' '}
                                  · Operador: {pt.operador_nome ?? 'Operador'}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {drawerData.desmames_das_crias.length > 0 && (
                        <div className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-white p-4">
                          <p className="eyebrow mb-2 text-[10px]">
                            DESMAMES DAS CRIAS (
                            {drawerData.desmames_das_crias.length})
                          </p>
                          <div className="space-y-2">
                            {drawerData.desmames_das_crias.map((dm) => (
                              <div
                                key={dm.id}
                                className="flex items-center justify-between rounded-xl bg-[var(--tile-sand)] px-3 py-2"
                              >
                                <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                                  Cria{' '}
                                  {formatAnimalCode({
                                    codigo_identificacao:
                                      dm.cria_codigo_identificacao,
                                    id: dm.cria_id,
                                  })}{' '}
                                  ·{' '}
                                  {formatSexoLabel(dm.cria_sexo)}
                                </span>
                                <span className="font-mono-meta text-[var(--ink-secondary)]">
                                  {formatIsoDatePtBr(dm.data_desmame)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {drawerTab === 'movimentacoes' && (
                    <div className="space-y-2.5 text-xs">
                      {drawerData.movimentacoes.length === 0 ? (
                        <div className="rounded-[16px] bg-[var(--tile-sand)] p-5 text-center text-[var(--ink-secondary)]">
                          Nenhuma movimentação entre pastos registrada para este
                          animal.
                        </div>
                      ) : (
                        drawerData.movimentacoes.map((mv) => (
                          <article
                            key={mv.id}
                            className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-white p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                                <ArrowLeftRight className="h-4 w-4 text-[var(--accent-primary)]" />
                                <span>
                                  {mv.pasto_origem_nome} ({mv.fazenda_origem}) →{' '}
                                  {mv.pasto_destino_nome} ({mv.fazenda_destino})
                                </span>
                              </div>
                              <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                                {formatIsoDatePtBr(mv.data_movimentacao)}
                              </span>
                            </div>
                            <p className="font-mono-meta mt-1 text-[11px] text-[var(--ink-secondary)]">
                              Operação #{mv.operacao_id.slice(0, 8).toUpperCase()}{' '}
                              · Operador: {mv.operador_nome ?? 'Operador'}
                              {mv.acompanhando_mae_id
                                ? ` · Acompanhando Matriz${mv.acompanhando_mae_numero_matriz ? ` nº ${mv.acompanhando_mae_numero_matriz}` : ''}`
                                : ''}
                            </p>
                          </article>
                        ))
                      )}
                    </div>
                  )}

                  {drawerTab === 'vacinacoes' && (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                          <History className="h-4 w-4 text-[var(--brasa-verde-pinho)]" />
                          <span>Histórico cronológico (sem previsões)</span>
                        </div>
                        <label className="flex cursor-pointer items-center gap-1.5 text-[var(--ink-secondary)]">
                          <input
                            type="checkbox"
                            checked={showRectifiedVaccines}
                            onChange={(e) =>
                              setShowRectifiedVaccines(e.target.checked)
                            }
                            className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                          />
                          <span>Exibir retificadas</span>
                        </label>
                      </div>

                      {drawerVacinacoesFiltered.length === 0 ? (
                        <div className="rounded-[16px] bg-[var(--tile-sand)] p-5 text-center text-[var(--ink-secondary)]">
                          Nenhuma aplicação de vacina exibida para este filtro.
                        </div>
                      ) : (
                        drawerVacinacoesFiltered.map((vac) => (
                          <article
                            key={vac.id}
                            className="rounded-[16px] border border-[rgba(30,74,61,0.1)] bg-white p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <ShieldPlus className="h-4 w-4 text-[var(--brasa-verde-pinho)]" />
                                  <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
                                    {vac.vacina_nome}
                                  </span>
                                  {!vac.vacina_ativo && (
                                    <span className="font-mono-meta rounded-full bg-[var(--tile-butter)] px-2 py-0.5 text-[10px]">
                                      Inativa
                                    </span>
                                  )}
                                  <span
                                    className="status-pill text-[10px]"
                                    style={
                                      vac.status === 'RETIFICADA'
                                        ? {
                                            background:
                                              'var(--status-danger-soft)',
                                            color: 'var(--status-danger)',
                                          }
                                        : {
                                            background: 'var(--tile-mint)',
                                            color: 'var(--status-success)',
                                          }
                                    }
                                  >
                                    {vac.status === 'RETIFICADA'
                                      ? 'Retificada'
                                      : 'Ativa'}
                                  </span>
                                </div>
                                <p className="font-mono-meta mt-1 text-[11px] text-[var(--ink-secondary)]">
                                  Aplicada em{' '}
                                  {formatIsoDatePtBr(vac.data_aplicacao)} ·
                                  Registro {formatShortEventId(vac.id)} ·{' '}
                                  {vac.operador_nome ?? 'Operador'}
                                </p>
                                {vac.status === 'RETIFICADA' && (
                                  <p className="mt-1 rounded-lg bg-[var(--status-danger-soft)] p-2 text-[11px] text-[var(--status-danger)]">
                                    <strong>Correção rastreável:</strong>{' '}
                                    {vac.motivo_correcao} · Por{' '}
                                    {vac.corrigido_por_nome ?? 'Operador'} em{' '}
                                    {formatDateTimePtBr(vac.corrigido_em)}
                                    {vac.substituida_por_id
                                      ? ` · Substituída por ${formatShortEventId(vac.substituida_por_id)}`
                                      : ''}
                                  </p>
                                )}
                              </div>
                            </div>
                          </article>
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-white px-6 py-4">
              <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                Consulta somente leitura · Sem alterações nos módulos de origem
              </span>
              <button
                type="button"
                onClick={() => {
                  setDrawerStack([])
                  setDrawerData(null)
                }}
                className="btn-outline h-10 cursor-pointer px-4 text-xs"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
