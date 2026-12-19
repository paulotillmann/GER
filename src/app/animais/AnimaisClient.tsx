'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Beef,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'
import {
  MONTH_OPTIONS,
  formatAnimalCode,
  formatBirthDayMonth,
  formatCategoriaLabel,
  formatDateTimePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  mapAnimalError,
  matchesAnimalCodeQuery,
  validateBirthDayMonth,
} from '@/lib/animais/validation'

type AnimalRow = Tables<'animais'>
type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_animais']['Returns'][number]
type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_animais']['Returns'][number]

interface AnimaisClientProps {
  initialAnimais: AnimalRow[]
  initialRacas: RacaOption[]
  initialPastos: PastoOption[]
  initialError?: string | null
}

type CategoriaFilter = 'TODAS' | 'SOLTEIRO' | 'MATRIZ' | 'BEZERRO_AO_PE'
type SexoFilter = 'TODOS' | 'F' | 'M'
type SortField =
  'identificacao' | 'sexo' | 'categoria' | 'raca' | 'pasto' | 'created_at'
type SortDirection = 'asc' | 'desc'

type ModalState =
  { kind: 'criar' } | { kind: 'editar'; animal: AnimalRow } | null

const PAGE_SIZE = 10

function getCategoriaStyle(categoria: string) {
  switch (categoria) {
    case 'MATRIZ':
      return {
        bg: 'var(--tile-mint)',
        color: 'var(--status-success)',
      }
    case 'BEZERRO_AO_PE':
      return {
        bg: 'var(--tile-butter)',
        color: 'var(--accent-hover)',
      }
    case 'SOLTEIRO':
    default:
      return {
        bg: 'var(--tile-sand)',
        color: 'var(--ink-primary)',
      }
  }
}

export function AnimaisClient({
  initialAnimais,
  initialRacas,
  initialPastos,
  initialError = null,
}: AnimaisClientProps) {
  const router = useRouter()

  const [animais, setAnimais] = useState<AnimalRow[]>(initialAnimais)
  const [racas, setRacas] = useState<RacaOption[]>(initialRacas)
  const [pastos, setPastos] = useState<PastoOption[]>(initialPastos)

  const [categoriaFilter, setCategoriaFilter] =
    useState<CategoriaFilter>('TODAS')
  const [sexoFilter, setSexoFilter] = useState<SexoFilter>('TODOS')
  const [racaFilter, setRacaFilter] = useState<string>('TODAS')
  const [pastoFilter, setPastoFilter] = useState<string>('TODOS')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('created_at')
  const [sortDir, setSortDir] = useState<SortDirection>('desc')
  const [page, setPage] = useState(1)

  const [drawerAnimalId, setDrawerAnimalId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState(false)

  const [modal, setModal] = useState<ModalState>(null)
  const [formSexo, setFormSexo] = useState<'F' | 'M'>('F')
  const [formRacaId, setFormRacaId] = useState('')
  const [formPastoId, setFormPastoId] = useState('')
  const [formDia, setFormDia] = useState('')
  const [formMes, setFormMes] = useState('')
  const [formMaeId, setFormMaeId] = useState('')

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

  const animalMap = useMemo(() => {
    const map = new Map<string, AnimalRow>()
    for (const a of animais) map.set(a.id, a)
    return map
  }, [animais])

  const activeRacas = useMemo(() => racas.filter((r) => r.ativo), [racas])
  const activePastos = useMemo(() => pastos.filter((p) => p.ativo), [pastos])

  const eligibleMotherOptions = useMemo(() => {
    return animais
      .filter((a) => a.sexo === 'F' && a.categoria !== 'BEZERRO_AO_PE')
      .sort((a, b) => {
        if (a.numero_matriz != null && b.numero_matriz != null) {
          return a.numero_matriz - b.numero_matriz
        }
        if (a.numero_matriz != null) return -1
        if (b.numero_matriz != null) return 1
        return a.id.localeCompare(b.id)
      })
  }, [animais])

  const counts = useMemo(() => {
    return {
      total: animais.length,
      solteiros: animais.filter((a) => a.categoria === 'SOLTEIRO').length,
      matrizes: animais.filter((a) => a.categoria === 'MATRIZ').length,
      bezerros: animais.filter((a) => a.categoria === 'BEZERRO_AO_PE').length,
    }
  }, [animais])

  const criasAoPeByMother = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of animais) {
      if (a.mae_id && a.categoria === 'BEZERRO_AO_PE') {
        map.set(a.mae_id, (map.get(a.mae_id) ?? 0) + 1)
      }
    }
    return map
  }, [animais])

  function getAnimalDisplayIdent(a: AnimalRow): string {
    if (a.numero_matriz != null) {
      return `Matriz nº ${a.numero_matriz} (${formatAnimalCode(a)})`
    }
    return formatAnimalCode(a)
  }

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

  function getMotherReference(maeId: string | null): string {
    if (!maeId) return 'Desconhecida (legado)'
    const mae = animalMap.get(maeId)
    if (!mae) return formatAnimalCode(maeId)
    if (mae.numero_matriz != null) {
      return `Matriz nº ${mae.numero_matriz} · ${formatAnimalCode(mae)}`
    }
    return `Fêmea ${formatAnimalCode(mae)}`
  }

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = animais.filter((a) => {
      if (categoriaFilter !== 'TODAS' && a.categoria !== categoriaFilter) {
        return false
      }
      if (sexoFilter !== 'TODOS' && a.sexo !== sexoFilter) {
        return false
      }
      if (racaFilter !== 'TODAS' && a.raca_id !== racaFilter) {
        return false
      }
      if (pastoFilter !== 'TODOS' && a.pasto_id !== pastoFilter) {
        return false
      }
      if (!q) return true

      const racaNome = racaMap.get(a.raca_id)?.nome.toLowerCase() ?? ''
      const pastoObj = pastoMap.get(a.pasto_id)
      const pastoNome = pastoObj?.nome.toLowerCase() ?? ''
      const fazendaNome = pastoObj?.fazenda.toLowerCase() ?? ''
      const maeObj = a.mae_id ? animalMap.get(a.mae_id) : null
      const maeRef = maeObj
        ? `${maeObj.codigo_identificacao} ${maeObj.numero_matriz ?? ''}`.toLowerCase()
        : ''

      return (
        matchesAnimalCodeQuery(a.codigo_identificacao, q) ||
        (a.numero_matriz != null && String(a.numero_matriz).includes(q)) ||
        racaNome.includes(q) ||
        pastoNome.includes(q) ||
        fazendaNome.includes(q) ||
        maeRef.includes(q) ||
        (maeObj != null && matchesAnimalCodeQuery(maeObj.codigo_identificacao, q))
      )
    })

    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortField === 'identificacao') {
        cmp = formatAnimalCode(a).localeCompare(formatAnimalCode(b))
      } else if (sortField === 'sexo') {
        cmp = a.sexo.localeCompare(b.sexo)
      } else if (sortField === 'categoria') {
        cmp = formatCategoriaLabel(a.categoria).localeCompare(
          formatCategoriaLabel(b.categoria),
          'pt-BR',
          { sensitivity: 'base' }
        )
      } else if (sortField === 'raca') {
        cmp = (racaMap.get(a.raca_id)?.nome ?? '').localeCompare(
          racaMap.get(b.raca_id)?.nome ?? '',
          'pt-BR',
          { sensitivity: 'base' }
        )
      } else if (sortField === 'pasto') {
        const pa = pastoMap.get(a.pasto_id)
        const pb = pastoMap.get(b.pasto_id)
        cmp = `${pa?.fazenda ?? ''} ${pa?.nome ?? ''}`.localeCompare(
          `${pb?.fazenda ?? ''} ${pb?.nome ?? ''}`,
          'pt-BR',
          { sensitivity: 'base' }
        )
      } else {
        cmp =
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [
    animais,
    categoriaFilter,
    sexoFilter,
    racaFilter,
    pastoFilter,
    search,
    sortField,
    sortDir,
    racaMap,
    pastoMap,
    animalMap,
  ])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSorted.length / PAGE_SIZE)
  )
  const safePage = Math.min(page, totalPages)
  const paginatedAnimais = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredAndSorted.slice(start, start + PAGE_SIZE)
  }, [filteredAndSorted, safePage])

  const selectedAnimal = useMemo(
    () => (drawerAnimalId ? (animalMap.get(drawerAnimalId) ?? null) : null),
    [drawerAnimalId, animalMap]
  )

  const selectedAnimalChildren = useMemo(() => {
    if (!selectedAnimal) return []
    return animais.filter((a) => a.mae_id === selectedAnimal.id)
  }, [animais, selectedAnimal])

  function resetPage() {
    setPage(1)
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir(field === 'created_at' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  function renderSortIcon(field: SortField) {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-55" />
    }
    return sortDir === 'asc' ? (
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
      const [animaisRes, racasRes, pastosRes] = await Promise.all([
        supabase
          .from('animais')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.rpc('ger_listar_racas_seletor_animais'),
        supabase.rpc('ger_listar_pastos_seletor_animais'),
      ])

      const firstErr = animaisRes.error ?? racasRes.error ?? pastosRes.error
      if (firstErr) {
        if (firstErr.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setErrorMsg(
          mapAnimalError(
            firstErr,
            'Não foi possível atualizar a listagem de animais.'
          )
        )
        return
      }

      setAnimais(animaisRes.data ?? [])
      setRacas(racasRes.data ?? [])
      setPastos(pastosRes.data ?? [])
      router.refresh()
    } catch {
      setErrorMsg('Falha de comunicação ao consultar o cadastro de animais.')
    } finally {
      setRefreshing(false)
    }
  }

  function openCreateModal() {
    setFormSexo('F')
    setFormRacaId(activeRacas[0]?.id ?? '')
    setFormPastoId(activePastos[0]?.id ?? '')
    setFormDia('')
    setFormMes('')
    setFormMaeId('')
    setModalError(null)
    setModal({ kind: 'criar' })
  }

  function openEditModal(animal: AnimalRow) {
    setFormRacaId(animal.raca_id)
    setFormDia(
      animal.dia_nascimento != null ? String(animal.dia_nascimento) : ''
    )
    setFormMes(
      animal.mes_nascimento != null ? String(animal.mes_nascimento) : ''
    )
    setModalError(null)
    setModal({ kind: 'editar', animal })
  }

  function closeModal() {
    if (submitting) return
    setModalError(null)
    setModal(null)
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
      const birthValidation = validateBirthDayMonth(formDia, formMes)
      if (birthValidation.error) {
        setModalError(birthValidation.error)
        return
      }

      if (!formRacaId) {
        setModalError('Selecione uma raça cadastrada e ativa.')
        return
      }

      const supabase = createClient()

      if (modal.kind === 'criar') {
        if (!formPastoId) {
          setModalError('Selecione o pasto atual do animal.')
          return
        }

        const { data, error } = await supabase.rpc('ger_cadastrar_solteiro', {
          p_sexo: formSexo,
          p_raca_id: formRacaId,
          p_pasto_id: formPastoId,
          p_dia_nascimento: birthValidation.dia ?? (null as unknown as number),
          p_mes_nascimento: birthValidation.mes ?? (null as unknown as number),
          p_mae_id: formMaeId || (null as unknown as string),
        })

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapAnimalError(
              error,
              'Não foi possível cadastrar o animal solteiro.'
            )
          )
          return
        }

        const createdId = data ? formatAnimalCode(data) : 'recém-criado'
        setFeedback(
          `Animal solteiro ${createdId} (${formatSexoLabel(formSexo)}) cadastrado com sucesso.`
        )
        setModal(null)
        await reloadAll()
        if (data?.id) {
          setDrawerAnimalId(data.id)
        }
      } else {
        const { error } = await supabase.rpc(
          'ger_atualizar_dados_basicos_animal',
          {
            p_id: modal.animal.id,
            p_raca_id: formRacaId,
            p_dia_nascimento:
              birthValidation.dia ?? (null as unknown as number),
            p_mes_nascimento:
              birthValidation.mes ?? (null as unknown as number),
          }
        )

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapAnimalError(
              error,
              'Não foi possível atualizar os dados básicos do animal.'
            )
          )
          return
        }

        setFeedback(
          `Dados básicos do animal ${formatAnimalCode(modal.animal)} atualizados com sucesso.`
        )
        setModal(null)
        await reloadAll()
      }
    } catch {
      setModalError('Falha de comunicação ao processar a operação de animais.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner da Tela */}
      <section className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">REBANHO E IDENTIFICAÇÃO · SPEC-03</p>
          <h1 className="font-display text-[34px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Cadastro de Animais
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Identificação única do rebanho, vínculo materno referencial e
            cadastro inicial de solteiros.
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
            onClick={openCreateModal}
            className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Novo solteiro</span>
          </button>
        </div>
      </section>

      {/* 4 KPIs Clicáveis (.ikpi) */}
      <section className="grid grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setCategoriaFilter('TODAS')
            resetPage()
          }}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
          style={{
            background: 'var(--tile-sand)',
            borderColor:
              categoriaFilter === 'TODAS'
                ? 'var(--brasa-verde-pinho)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">TOTAL DO REBANHO</span>
            <Beef className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {counts.total}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            IDs internos imutáveis registrados
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoriaFilter('SOLTEIRO')
            resetPage()
          }}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
          style={{
            background: 'var(--tile-peach)',
            borderColor:
              categoriaFilter === 'SOLTEIRO'
                ? 'var(--accent-primary)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">SOLTEIROS</span>
            <Beef
              className="h-4 w-4"
              style={{ color: 'var(--accent-hover)' }}
            />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {counts.solteiros}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Cadastro inicial disponível na SPEC-03
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoriaFilter('MATRIZ')
            resetPage()
          }}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
          style={{
            background: 'var(--tile-mint)',
            borderColor:
              categoriaFilter === 'MATRIZ'
                ? 'var(--status-success)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">MATRIZES</span>
            <CheckCircle2
              className="h-4 w-4"
              style={{ color: 'var(--status-success)' }}
            />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {counts.matrizes}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Matrizes com numeração própria única
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoriaFilter('BEZERRO_AO_PE')
            resetPage()
          }}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
          style={{
            background: 'var(--tile-butter)',
            borderColor:
              categoriaFilter === 'BEZERRO_AO_PE'
                ? 'var(--accent-primary)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">BEZERROS AO PÉ</span>
            <Beef className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {counts.bezerros}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Partos e crias legadas em /nascimentos (SPEC-05)
          </span>
        </button>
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

      {/* Card Bento Principal */}
      <section className="bento-card space-y-3 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(
              [
                ['TODAS', `Todos (${counts.total})`],
                ['SOLTEIRO', `Solteiros (${counts.solteiros})`],
                ['MATRIZ', `Matrizes (${counts.matrizes})`],
                ['BEZERRO_AO_PE', `Ao pé (${counts.bezerros})`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={categoriaFilter === value}
                onClick={() => {
                  setCategoriaFilter(value)
                  resetPage()
                }}
                className="chip-btn cursor-pointer px-3.5 py-1.5 whitespace-nowrap"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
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
              className="input-well h-10 w-44 text-sm"
            >
              <option value="TODAS">Todas as raças</option>
              {racas.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.ativo ? r.nome : `${r.nome} (Inativa)`}
                </option>
              ))}
            </select>

            <select
              value={pastoFilter}
              onChange={(e) => {
                setPastoFilter(e.target.value)
                resetPage()
              }}
              aria-label="Filtrar por pasto"
              className="input-well h-10 w-56 text-sm"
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

            <div className="relative w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  resetPage()
                }}
                placeholder="Buscar ID (#M00001), matriz, raça, pasto..."
                aria-label="Buscar animais"
                className="input-well h-10 pl-10 text-sm"
              />
            </div>
          </div>
        </div>

        {animais.length === 0 ? (
          <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-5 text-center">
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              Nenhum animal cadastrado
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Cadastre o primeiro animal solteiro informando sexo, raça e pasto
              atual.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="btn-primary mt-4 inline-flex h-10 cursor-pointer items-center gap-2 px-5"
            >
              <Plus className="h-4 w-4" />
              <span>Novo solteiro</span>
            </button>
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-5 text-center">
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              Nenhum animal encontrado
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Ajuste os filtros de categoria, sexo, raça, pasto ou o termo
              pesquisado.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('identificacao')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Identificação</span>
                        {renderSortIcon('identificacao')}
                      </button>
                    </th>
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('sexo')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Sexo</span>
                        {renderSortIcon('sexo')}
                      </button>
                    </th>
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('categoria')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Categoria</span>
                        {renderSortIcon('categoria')}
                      </button>
                    </th>
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('raca')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Raça</span>
                        {renderSortIcon('raca')}
                      </button>
                    </th>
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('pasto')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Pasto atual</span>
                        {renderSortIcon('pasto')}
                      </button>
                    </th>
                    <th className="eyebrow py-3 pr-4">Nascimento</th>
                    <th className="eyebrow py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {paginatedAnimais.map((animal) => {
                    const catStyle = getCategoriaStyle(animal.categoria)
                    const criaAoPeCount = criasAoPeByMother.get(animal.id) ?? 0
                    return (
                      <tr
                        key={animal.id}
                        className="transition hover:bg-[rgba(230,221,208,0.28)]"
                      >
                        <td className="py-3.5 pr-4">
                          <div className="flex flex-col">
                            <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                              {getAnimalDisplayIdent(animal)}
                            </span>
                            <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                              Ref. materna: {getMotherReference(animal.mae_id)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <span className="font-medium text-[var(--ink-primary)]">
                            {formatSexoLabel(animal.sexo)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="status-pill"
                              style={{
                                background: catStyle.bg,
                                color: catStyle.color,
                              }}
                            >
                              {formatCategoriaLabel(animal.categoria)}
                            </span>
                            {criaAoPeCount > 0 && (
                              <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]">
                                {criaAoPeCount} ao pé
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="font-medium text-[var(--ink-primary)]">
                            {getRacaName(animal.raca_id)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="inline-flex items-center rounded-full bg-[var(--tile-sand)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                            {getPastoLabel(animal.pasto_id)}
                          </span>
                        </td>
                        <td className="font-mono-meta py-3.5 pr-4 text-xs whitespace-nowrap text-[var(--ink-secondary)]">
                          {formatBirthDayMonth(
                            animal.dia_nascimento,
                            animal.mes_nascimento
                          )}
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCopiedId(false)
                                setDrawerAnimalId(animal.id)
                              }}
                              className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Ver ficha</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(animal)}
                              className="btn-pine inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Editar dados</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Paginação */}
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
                Exibindo {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredAndSorted.length)} de{' '}
                {filteredAndSorted.length} animal(is)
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
          </>
        )}
      </section>

      {/* Drawer Lateral Direito — Ficha Individual do Animal (Tendra Desktop) */}
      {selectedAnimal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ficha-animal-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[520px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
              <div>
                <p className="eyebrow">FICHA INDIVIDUAL DO ANIMAL · SPEC-03</p>
                <h2
                  id="ficha-animal-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {getAnimalDisplayIdent(selectedAnimal)}
                </h2>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className="status-pill"
                    style={{
                      background: getCategoriaStyle(selectedAnimal.categoria)
                        .bg,
                      color: getCategoriaStyle(selectedAnimal.categoria).color,
                    }}
                  >
                    {formatCategoriaLabel(selectedAnimal.categoria)}
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                    {formatSexoLabel(selectedAnimal.sexo)}
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                    {formatOrigemLabel(selectedAnimal.origem_cadastro)}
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

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {/* ID Permanente do Animal */}
              <div className="bento-card space-y-1.5 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">ID PERMANENTE DO ANIMAL</span>
                  <button
                    type="button"
                    onClick={() => handleCopyId(formatAnimalCode(selectedAnimal))}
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
                  {formatAnimalCode(selectedAnimal)}
                </p>
              </div>

              {/* Dados Zootécnicos e Identificação */}
              <div className="bento-card grid grid-cols-2 gap-3 px-4 py-3 text-sm">
                <div>
                  <span className="eyebrow text-[11px]">RAÇA</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getRacaName(selectedAnimal.raca_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">
                    NASCIMENTO (DIA/MÊS)
                  </span>
                  <p className="font-mono-meta mt-1 font-semibold text-[var(--ink-primary)]">
                    {formatBirthDayMonth(
                      selectedAnimal.dia_nascimento,
                      selectedAnimal.mes_nascimento
                    )}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">PASTO ATUAL</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getPastoLabel(selectedAnimal.pasto_id)}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">
                    NÚMERO PRÓPRIO DE MATRIZ
                  </span>
                  <p className="mt-1 text-sm text-[var(--ink-primary)]">
                    {selectedAnimal.sexo === 'M'
                      ? 'Não aplicável (machos não recebem número próprio de matriz).'
                      : selectedAnimal.numero_matriz != null
                        ? `Matriz nº ${selectedAnimal.numero_matriz}${
                            selectedAnimal.mes_matriz &&
                            selectedAnimal.ano_matriz
                              ? ` (desde ${String(selectedAnimal.mes_matriz).padStart(2, '0')}/${selectedAnimal.ano_matriz})`
                              : ''
                          }`
                        : 'Sem número próprio (atribuído na promoção por primeiro parto — SPEC-05).'}
                  </p>
                </div>
              </div>

              {/* Vínculo Materno (Referência de Exibição) */}
              <div className="bento-card space-y-1.5 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">VÍNCULO MATERNO</span>
                  <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                    Referência de exibição (não é chave única)
                  </span>
                </div>
                {selectedAnimal.mae_id ? (
                  <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--tile-sand)] px-3.5 py-2.5">
                    <span className="font-mono-meta text-xs font-semibold text-[var(--ink-primary)]">
                      {getMotherReference(selectedAnimal.mae_id)}
                    </span>
                    {animalMap.has(selectedAnimal.mae_id) && (
                      <button
                        type="button"
                        onClick={() =>
                          setDrawerAnimalId(selectedAnimal.mae_id!)
                        }
                        className="linkbtn cursor-pointer text-xs"
                      >
                        Abrir ficha da mãe →
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--ink-secondary)]">
                    Mãe desconhecida (dado legado não fabricado).
                  </p>
                )}
              </div>

              {/* Crias Vinculadas e Status Derivado */}
              <div className="bento-card space-y-2 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">CRIAS VINCULADAS</span>
                  <span className="font-mono-meta text-xs font-semibold text-[var(--ink-primary)]">
                    {criasAoPeByMother.get(selectedAnimal.id)
                      ? `Com bezerro ao pé (${criasAoPeByMother.get(selectedAnimal.id)})`
                      : 'Sem bezerro ao pé'}
                  </span>
                </div>
                {selectedAnimalChildren.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Nenhuma cria vinculada a este registro.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedAnimalChildren.map((cria) => (
                      <li
                        key={cria.id}
                        className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--tile-sand)] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
                            {formatAnimalCode(cria)}
                          </span>{' '}
                          <span className="text-[var(--ink-secondary)]">
                            · {formatSexoLabel(cria.sexo)} ·{' '}
                            {formatCategoriaLabel(cria.categoria)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDrawerAnimalId(cria.id)}
                          className="linkbtn cursor-pointer text-xs"
                        >
                          Ver ficha →
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Governança de Fluxos + Timestamps */}
              <div className="rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-butter)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-primary)]">
                <strong>Proteção de integridade:</strong> Categoria, pasto
                atual, sexo, vínculo materno e numeração de matriz não podem ser
                alterados diretamente por edição genérica. Essas mudanças
                ocorrem exclusivamente pelos fluxos operacionais (SPECs 04 a
                07).
              </div>

              <div className="font-mono-meta grid grid-cols-2 gap-3 text-[11px] text-[var(--ink-muted)]">
                <div>
                  Cadastrado em: {formatDateTimePtBr(selectedAnimal.created_at)}
                </div>
                <div className="text-right">
                  Atualizado em: {formatDateTimePtBr(selectedAnimal.updated_at)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-4">
              <button
                type="button"
                onClick={() => setDrawerAnimalId(null)}
                className="btn-outline h-10 cursor-pointer px-4 text-sm"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => openEditModal(selectedAnimal)}
                className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
              >
                <Edit3 className="h-4 w-4" />
                <span>Editar dados básicos</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Modal Brasa — Cadastro de Solteiro ou Edição Básica */}
      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-animal-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[540px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">IDENTIFICAÇÃO DE ANIMAIS · SPEC-03</p>
                <h2
                  id="modal-animal-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {modal.kind === 'criar'
                    ? 'Cadastrar animal solteiro'
                    : `Editar dados básicos · ${formatAnimalCode(modal.animal)}`}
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

              {modal.kind === 'editar' && (
                <div className="rounded-[14px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-sand)] p-3.5 text-xs text-[var(--ink-primary)]">
                  <p className="font-semibold">
                    Campos protegidos por fluxos de domínio (somente leitura):
                  </p>
                  <p className="font-mono-meta mt-1 text-[var(--ink-secondary)]">
                    Sexo: {formatSexoLabel(modal.animal.sexo)} · Categoria:{' '}
                    {formatCategoriaLabel(modal.animal.categoria)} · Pasto:{' '}
                    {getPastoLabel(modal.animal.pasto_id)}
                  </p>
                </div>
              )}

              {modal.kind === 'criar' && (
                <div className="space-y-1.5">
                  <span className="eyebrow block">SEXO DO ANIMAL *</span>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        ['F', 'Fêmea'],
                        ['M', 'Macho'],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={formSexo === value}
                        onClick={() => setFormSexo(value)}
                        className="chip-btn h-11 cursor-pointer text-sm"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="animal-raca" className="eyebrow block">
                  RAÇA *
                </label>
                <select
                  id="animal-raca"
                  value={formRacaId}
                  onChange={(e) => setFormRacaId(e.target.value)}
                  disabled={submitting}
                  className="input-well text-sm"
                >
                  {activeRacas.length === 0 && (
                    <option value="">Nenhuma raça ativa disponível</option>
                  )}
                  {modal.kind === 'editar' &&
                    modal.animal.raca_id &&
                    !activeRacas.some((r) => r.id === modal.animal.raca_id) && (
                      <option value={modal.animal.raca_id}>
                        {getRacaName(modal.animal.raca_id)}
                      </option>
                    )}
                  {activeRacas.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nome}
                    </option>
                  ))}
                </select>
              </div>

              {modal.kind === 'criar' && (
                <div className="space-y-1.5">
                  <label htmlFor="animal-pasto" className="eyebrow block">
                    PASTO ATUAL *
                  </label>
                  <select
                    id="animal-pasto"
                    value={formPastoId}
                    onChange={(e) => setFormPastoId(e.target.value)}
                    disabled={submitting}
                    className="input-well text-sm"
                  >
                    {activePastos.length === 0 && (
                      <option value="">Nenhum pasto ativo disponível</option>
                    )}
                    {activePastos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fazenda} — {p.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="animal-dia" className="eyebrow block">
                    DIA DE NASCIMENTO (OPCIONAL)
                  </label>
                  <input
                    id="animal-dia"
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    value={formDia}
                    onChange={(e) => setFormDia(e.target.value)}
                    disabled={submitting}
                    placeholder="Ex.: 29 (opcional)"
                    className="input-well"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="animal-mes" className="eyebrow block">
                    MÊS DE NASCIMENTO (OPCIONAL)
                  </label>
                  <select
                    id="animal-mes"
                    value={formMes}
                    onChange={(e) => setFormMes(e.target.value)}
                    disabled={submitting}
                    className="input-well text-sm"
                  >
                    <option value="">Não informado</option>
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={String(m.value)}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">
                Deixe dia e mês vazios se desconhecidos (dado legado). Data
                29/02 é aceita mesmo sem informar o ano.
              </p>

              {modal.kind === 'criar' && (
                <div className="space-y-1.5">
                  <label htmlFor="animal-mae" className="eyebrow block">
                    MÃE VINCULADA (OPCIONAL)
                  </label>
                  <select
                    id="animal-mae"
                    value={formMaeId}
                    onChange={(e) => setFormMaeId(e.target.value)}
                    disabled={submitting}
                    className="input-well text-sm"
                  >
                    <option value="">
                      Desconhecida / não informada (dado legado)
                    </option>
                    {eligibleMotherOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.numero_matriz != null
                          ? `Matriz nº ${m.numero_matriz} (${formatAnimalCode(m)})`
                          : `Fêmea ${formatCategoriaLabel(m.categoria)} ${formatAnimalCode(m)}`}{' '}
                        · {getRacaName(m.raca_id)}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    A referência materna identifica a mãe apenas para exibição;
                    cada cria mantém seu próprio ID interno.
                  </p>
                </div>
              )}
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
                {submitting
                  ? 'Salvando...'
                  : modal.kind === 'criar'
                    ? 'Cadastrar solteiro'
                    : 'Salvar alterações'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
