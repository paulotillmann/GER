'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  Hash,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  UserMinus,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'
import {
  MONTH_OPTIONS,
  TIPO_BAIXA_OPTIONS,
  type TipoBaixaMatriz,
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateIsoPtBr,
  formatDateTimePtBr,
  formatMesAnoMatriz,
  formatOrigemLabel,
  formatTipoBaixaLabel,
  getTodayIsoLocal,
  mapMatrizError,
  matchesAnimalCodeQuery,
  validateBaixaMatriz,
  validateBirthDayMonth,
  validateContadorMatriz,
  validateNumeroMatriz,
} from '@/lib/matrizes/validation'

type MatrizRow = Tables<'animais'>
type ContadorRow = Tables<'contador_matriz'>
type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_matrizes']['Returns'][number]
type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_matrizes']['Returns'][number]
type StatusAoPeRow =
  Database['public']['Functions']['ger_listar_status_ao_pe_matrizes']['Returns'][number]

interface MatrizesClientProps {
  isAdmin: boolean
  initialMatrizes: MatrizRow[]
  initialContador: ContadorRow | null
  initialRacas: RacaOption[]
  initialPastos: PastoOption[]
  initialStatusAoPe: StatusAoPeRow[]
  initialError?: string | null
}

type OrigemFilter = 'TODAS' | 'LEGADO' | 'NASCIMENTO'
type SituacaoFilter = 'ATIVAS' | 'BAIXADAS' | 'TODAS'
type SortField = 'numero_matriz' | 'raca' | 'pasto' | 'created_at'
type SortDirection = 'asc' | 'desc'

type ModalState =
  | { kind: 'criar' }
  | { kind: 'editar'; matriz: MatrizRow }
  | { kind: 'contador' }
  | { kind: 'baixa'; matriz: MatrizRow }
  | { kind: 'reverter_baixa'; matriz: MatrizRow }
  | null

const PAGE_SIZE = 10

export function MatrizesClient({
  isAdmin,
  initialMatrizes,
  initialContador,
  initialRacas,
  initialPastos,
  initialStatusAoPe,
  initialError = null,
}: MatrizesClientProps) {
  const router = useRouter()

  const [matrizes, setMatrizes] = useState<MatrizRow[]>(initialMatrizes)
  const [contador, setContador] = useState<ContadorRow | null>(initialContador)
  const [racas, setRacas] = useState<RacaOption[]>(initialRacas)
  const [pastos, setPastos] = useState<PastoOption[]>(initialPastos)
  const [statusAoPeList, setStatusAoPeList] =
    useState<StatusAoPeRow[]>(initialStatusAoPe)

  const [situacaoFilter, setSituacaoFilter] = useState<SituacaoFilter>('ATIVAS')
  const [origemFilter, setOrigemFilter] = useState<OrigemFilter>('TODAS')
  const [racaFilter, setRacaFilter] = useState<string>('TODAS')
  const [pastoFilter, setPastoFilter] = useState<string>('TODOS')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('numero_matriz')
  const [sortDir, setSortDir] = useState<SortDirection>('desc')
  const [page, setPage] = useState(1)

  const [drawerMatrizId, setDrawerMatrizId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState(false)

  const [modal, setModal] = useState<ModalState>(null)
  const [formNumero, setFormNumero] = useState('')
  const [formRacaId, setFormRacaId] = useState('')
  const [formPastoId, setFormPastoId] = useState('')
  const [formDiaNasc, setFormDiaNasc] = useState('')
  const [formMesNasc, setFormMesNasc] = useState('')
  const [formMaeId, setFormMaeId] = useState('')
  const [formContador, setFormContador] = useState('')
  const [formTipoBaixa, setFormTipoBaixa] = useState<TipoBaixaMatriz>('ABATE')
  const [formDataBaixa, setFormDataBaixa] = useState('')
  const [formObsBaixa, setFormObsBaixa] = useState('')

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

  const matrizMap = useMemo(() => {
    const map = new Map<string, MatrizRow>()
    for (const m of matrizes) map.set(m.id, m)
    return map
  }, [matrizes])

  const statusAoPeMap = useMemo(() => {
    const map = new Map<string, StatusAoPeRow>()
    for (const row of statusAoPeList) map.set(row.mae_id, row)
    return map
  }, [statusAoPeList])

  const activeRacas = useMemo(() => racas.filter((r) => r.ativo), [racas])
  const activePastos = useMemo(() => pastos.filter((p) => p.ativo), [pastos])

  const metrics = useMemo(() => {
    const total = matrizes.length
    const ativas = matrizes.filter((m) => m.ativo).length
    const baixadas = total - ativas
    const baseOrigem =
      situacaoFilter === 'ATIVAS'
        ? matrizes.filter((m) => m.ativo)
        : situacaoFilter === 'BAIXADAS'
          ? matrizes.filter((m) => !m.ativo)
          : matrizes
    const legado = baseOrigem.filter(
      (m) => m.origem_cadastro === 'LEGADO'
    ).length
    const nascimento = baseOrigem.filter(
      (m) => m.origem_cadastro === 'NASCIMENTO'
    ).length
    let maiorNumero = 0
    for (const m of matrizes) {
      if (m.numero_matriz != null && m.numero_matriz > maiorNumero) {
        maiorNumero = m.numero_matriz
      }
    }
    const ultimoContador = contador?.ultimo_numero ?? 0
    const pisoContador = Math.max(ultimoContador, maiorNumero)
    const proximoSequencial = ultimoContador + 1
    return {
      total,
      ativas,
      baixadas,
      origemCount: baseOrigem.length,
      legado,
      nascimento,
      maiorNumero,
      ultimoContador,
      pisoContador,
      proximoSequencial,
    }
  }, [matrizes, contador, situacaoFilter])

  const motherOptions = useMemo(() => {
    return matrizes
      .filter((m) => m.ativo)
      .sort((a, b) => (a.numero_matriz ?? 0) - (b.numero_matriz ?? 0))
  }, [matrizes])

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

  function getMotherLabel(maeId: string | null): string {
    if (!maeId) return 'Desconhecida (dado legado)'
    const mae = matrizMap.get(maeId)
    if (!mae) return `Fêmea ${formatAnimalCode(maeId)}`
    if (mae.numero_matriz != null) {
      return `Matriz nº ${mae.numero_matriz} · ${formatAnimalCode(mae)}`
    }
    return formatAnimalCode(mae)
  }

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = matrizes.filter((m) => {
      if (situacaoFilter === 'ATIVAS' && !m.ativo) {
        return false
      }
      if (situacaoFilter === 'BAIXADAS' && m.ativo) {
        return false
      }
      if (origemFilter !== 'TODAS' && m.origem_cadastro !== origemFilter) {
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
      const pastoNome = pastoObj?.nome.toLowerCase() ?? ''
      const fazendaNome = pastoObj?.fazenda.toLowerCase() ?? ''
      const numStr = m.numero_matriz != null ? String(m.numero_matriz) : ''

      return (
        numStr.includes(q) ||
        `matriz ${numStr}`.includes(q) ||
        matchesAnimalCodeQuery(m.codigo_identificacao, q) ||
        racaNome.includes(q) ||
        pastoNome.includes(q) ||
        fazendaNome.includes(q)
      )
    })

    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortField === 'numero_matriz') {
        cmp = (a.numero_matriz ?? 0) - (b.numero_matriz ?? 0)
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
    matrizes,
    situacaoFilter,
    origemFilter,
    racaFilter,
    pastoFilter,
    search,
    sortField,
    sortDir,
    racaMap,
    pastoMap,
  ])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSorted.length / PAGE_SIZE)
  )
  const safePage = Math.min(page, totalPages)
  const paginatedMatrizes = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredAndSorted.slice(start, start + PAGE_SIZE)
  }, [filteredAndSorted, safePage])

  const selectedMatriz = useMemo(
    () => (drawerMatrizId ? (matrizMap.get(drawerMatrizId) ?? null) : null),
    [drawerMatrizId, matrizMap]
  )

  function resetPage() {
    setPage(1)
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir(
        field === 'numero_matriz' || field === 'created_at' ? 'desc' : 'asc'
      )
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
      const [matrizesRes, contadorRes, racasRes, pastosRes, statusAoPeRes] =
        await Promise.all([
          supabase
            .from('animais')
            .select('*')
            .eq('categoria', 'MATRIZ')
            .order('numero_matriz', { ascending: false }),
          supabase
            .from('contador_matriz')
            .select('*')
            .eq('chave', 'GLOBAL')
            .maybeSingle(),
          supabase.rpc('ger_listar_racas_seletor_matrizes'),
          supabase.rpc('ger_listar_pastos_seletor_matrizes'),
          supabase.rpc('ger_listar_status_ao_pe_matrizes'),
        ])

      const firstErr =
        matrizesRes.error ??
        contadorRes.error ??
        racasRes.error ??
        pastosRes.error ??
        statusAoPeRes.error
      if (firstErr) {
        if (firstErr.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setErrorMsg(
          mapMatrizError(
            firstErr,
            'Não foi possível atualizar a listagem de matrizes.'
          )
        )
        return
      }

      setMatrizes(matrizesRes.data ?? [])
      setContador(contadorRes.data ?? null)
      setRacas(racasRes.data ?? [])
      setPastos(pastosRes.data ?? [])
      setStatusAoPeList(statusAoPeRes.data ?? [])
      router.refresh()
    } catch {
      setErrorMsg('Falha de comunicação ao consultar o cadastro de matrizes.')
    } finally {
      setRefreshing(false)
    }
  }

  function openCreateModal() {
    setFormNumero('')
    setFormRacaId(activeRacas[0]?.id ?? '')
    setFormPastoId(activePastos[0]?.id ?? '')
    setFormDiaNasc('')
    setFormMesNasc('')
    setFormMaeId('')
    setModalError(null)
    setModal({ kind: 'criar' })
  }

  function openEditModal(matriz: MatrizRow) {
    setFormRacaId(matriz.raca_id)
    setFormDiaNasc(
      matriz.dia_nascimento != null ? String(matriz.dia_nascimento) : ''
    )
    setFormMesNasc(
      matriz.mes_nascimento != null ? String(matriz.mes_nascimento) : ''
    )
    setModalError(null)
    setModal({ kind: 'editar', matriz })
  }

  function openCounterModal() {
    setFormContador(String(metrics.ultimoContador))
    setModalError(null)
    setModal({ kind: 'contador' })
  }

  function openBaixaModal(matriz: MatrizRow) {
    setFormTipoBaixa('ABATE')
    setFormDataBaixa(getTodayIsoLocal())
    setFormObsBaixa('')
    setModalError(null)
    setModal({ kind: 'baixa', matriz })
  }

  function openReverterBaixaModal(matriz: MatrizRow) {
    setFormObsBaixa('')
    setModalError(null)
    setModal({ kind: 'reverter_baixa', matriz })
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
      const supabase = createClient()

      if (modal.kind === 'contador') {
        const parsed = validateContadorMatriz(
          formContador,
          metrics.pisoContador
        )
        if (parsed.error || parsed.valor == null) {
          setModalError(parsed.error ?? 'Valor inválido para o contador.')
          return
        }

        const { data, error } = await supabase.rpc(
          'ger_configurar_contador_matriz',
          {
            p_ultimo_numero: parsed.valor,
          }
        )

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapMatrizError(
              error,
              'Não foi possível atualizar o contador global de matrizes.'
            )
          )
          return
        }

        const novoValor = data?.ultimo_numero ?? parsed.valor
        await reloadAll()
        setModal(null)
        setFeedback(
          `Contador global de matrizes atualizado para ${novoValor}. Próxima alocação automática: ${novoValor + 1}.`
        )
        return
      }

      if (modal.kind === 'baixa') {
        const check = validateBaixaMatriz(formTipoBaixa, formDataBaixa)
        if (check.error) {
          setModalError(check.error)
          return
        }

        const { error } = await supabase.rpc('ger_registrar_baixa_matriz', {
          p_animal_id: modal.matriz.id,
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
              'Não foi possível registrar a baixa da matriz.'
            )
          )
          return
        }

        const targetNum =
          modal.matriz.numero_matriz ?? formatAnimalCode(modal.matriz)
        await reloadAll()
        setModal(null)
        setFeedback(
          `Baixa por ${formatTipoBaixaLabel(formTipoBaixa).toLowerCase()} registrada para a Matriz nº ${targetNum}. O histórico foi preservado e pode ser consultado no filtro "Baixadas".`
        )
        return
      }

      if (modal.kind === 'reverter_baixa') {
        const { error } = await supabase.rpc('ger_reverter_baixa_matriz', {
          p_animal_id: modal.matriz.id,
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
              'Não foi possível reverter a baixa da matriz.'
            )
          )
          return
        }

        const targetNum =
          modal.matriz.numero_matriz ?? formatAnimalCode(modal.matriz)
        await reloadAll()
        setModal(null)
        setFeedback(
          `Baixa revertida com sucesso. A Matriz nº ${targetNum} voltou para a listagem de ativas.`
        )
        return
      }

      const birthValidation = validateBirthDayMonth(formDiaNasc, formMesNasc)
      if (birthValidation.error) {
        setModalError(birthValidation.error)
        return
      }

      if (!formRacaId) {
        setModalError('Selecione uma raça cadastrada e ativa.')
        return
      }

      if (modal.kind === 'criar') {
        const numValidation = validateNumeroMatriz(formNumero)
        if (numValidation.error || numValidation.numero == null) {
          setModalError(numValidation.error ?? 'Número da matriz inválido.')
          return
        }

        if (!formPastoId) {
          setModalError('Selecione o pasto atual da matriz.')
          return
        }

        const elevouContador = numValidation.numero > metrics.ultimoContador

        const { data, error } = await supabase.rpc(
          'ger_cadastrar_matriz_existente',
          {
            p_numero_matriz: numValidation.numero,
            p_raca_id: formRacaId,
            p_pasto_id: formPastoId,
            p_dia_nascimento:
              birthValidation.dia ?? (null as unknown as number),
            p_mes_nascimento:
              birthValidation.mes ?? (null as unknown as number),
            p_mes_matriz: null as unknown as number,
            p_ano_matriz: null as unknown as number,
            p_mae_id: formMaeId || (null as unknown as string),
          }
        )

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapMatrizError(error, 'Não foi possível cadastrar a matriz.')
          )
          return
        }

        await reloadAll()
        setModal(null)
        setFeedback(
          elevouContador
            ? `Matriz nº ${numValidation.numero} cadastrada com sucesso. O contador global foi elevado atomicamente para ${numValidation.numero}.`
            : `Matriz nº ${numValidation.numero} cadastrada com sucesso (contador global mantido em ${metrics.ultimoContador}).`
        )
        if (data?.id) {
          setDrawerMatrizId(data.id)
        }
      } else {
        const { error } = await supabase.rpc(
          'ger_atualizar_dados_basicos_matriz',
          {
            p_id: modal.matriz.id,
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
            mapMatrizError(
              error,
              'Não foi possível atualizar os dados básicos da matriz.'
            )
          )
          return
        }

        const targetNum =
          modal.matriz.numero_matriz ?? formatAnimalCode(modal.matriz)
        await reloadAll()
        setModal(null)
        setFeedback(
          `Dados básicos da Matriz nº ${targetNum} atualizados com sucesso.`
        )
      }
    } catch {
      setModalError('Falha de comunicação ao processar a operação de matrizes.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner da Tela */}
      <section className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">NUMERAÇÃO E REBANHO</p>
          <h1 className="font-display text-[34px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Matrizes e Numeração
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Cadastro inicial de matrizes existentes e controle monotônico do
            contador sequencial global do GER.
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

          {isAdmin && (
            <button
              type="button"
              onClick={openCounterModal}
              className="btn-pine inline-flex h-10 cursor-pointer items-center gap-2 px-4 whitespace-nowrap"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Configurar contador</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nova matriz</span>
          </button>
        </div>
      </section>

      {/* 4 KPIs (.ikpi) */}
      <section className="grid grid-cols-4 gap-4">
        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-mint)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">MATRIZES ATIVAS</span>
            <Award
              className="h-4 w-4"
              style={{ color: 'var(--status-success)' }}
            />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {metrics.ativas}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            {metrics.baixadas > 0
              ? `${metrics.baixadas} baixada(s) no histórico`
              : 'Fêmeas com número próprio único'}
          </span>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sand)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">CONTADOR GLOBAL</span>
            <Hash className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {metrics.ultimoContador}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Último número usado / reservado
          </span>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-peach)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">PRÓXIMO SEQUENCIAL</span>
            <Award
              className="h-4 w-4"
              style={{ color: 'var(--accent-hover)' }}
            />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {metrics.proximoSequencial}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Alocação automática no 1º parto
          </span>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-butter)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">MAIOR Nº CADASTRADO</span>
            <Hash className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {metrics.maiorNumero > 0 ? metrics.maiorNumero : '—'}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Piso monotônico atual: {metrics.pisoContador}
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

      {/* Card Bento Principal */}
      <section className="bento-card space-y-3 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['ATIVAS', `Ativas (${metrics.ativas})`],
                ['BAIXADAS', `Baixadas (${metrics.baixadas})`],
                ['TODAS', `Todas (${metrics.total})`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={situacaoFilter === value}
                onClick={() => {
                  setSituacaoFilter(value)
                  resetPage()
                }}
                className="chip-btn cursor-pointer px-3.5 py-1.5 whitespace-nowrap"
              >
                {label}
              </button>
            ))}

            <span
              className="mx-1 hidden h-5 w-px bg-[var(--border-subtle)] sm:inline-block"
              aria-hidden="true"
            />

            {(
              [
                ['TODAS', `Todas origens (${metrics.origemCount})`],
                ['LEGADO', `Cadastro inicial (${metrics.legado})`],
                ['NASCIMENTO', `Promoção / Parto (${metrics.nascimento})`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={origemFilter === value}
                onClick={() => {
                  setOrigemFilter(value)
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
                placeholder="Buscar nº matriz, ID (#F00001), raça..."
                aria-label="Buscar matrizes"
                className="input-well h-10 pl-10 text-sm"
              />
            </div>
          </div>
        </div>

        {matrizes.length === 0 ? (
          <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-5 text-center">
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              Nenhuma matriz cadastrada
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Cadastre as matrizes existentes informando número próprio
              positivo, raça e pasto atual. Fêmeas solteiras são promovidas
              automaticamente apenas no registro do primeiro parto.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="btn-primary mt-4 inline-flex h-10 cursor-pointer items-center gap-2 px-5"
            >
              <Plus className="h-4 w-4" />
              <span>Nova matriz</span>
            </button>
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-5 text-center">
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              Nenhuma matriz encontrada
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Ajuste os filtros de origem, raça, pasto ou o termo pesquisado.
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
                        onClick={() => toggleSort('numero_matriz')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Nº Matriz</span>
                        {renderSortIcon('numero_matriz')}
                      </button>
                    </th>
                    <th className="eyebrow py-3 pr-4">Virou matriz</th>
                    <th className="eyebrow py-3 pr-4">Origem</th>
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
                  {paginatedMatrizes.map((matriz) => (
                    <tr
                      key={matriz.id}
                      className="transition hover:bg-[rgba(230,221,208,0.28)]"
                    >
                      <td className="py-3.5 pr-4">
                        <div className="flex flex-col">
                          <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                            Matriz nº {matriz.numero_matriz}
                          </span>
                          <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                            ID {formatAnimalCode(matriz)}
                          </span>
                        </div>
                      </td>
                      <td className="font-mono-meta py-3.5 pr-4 text-xs whitespace-nowrap text-[var(--ink-secondary)]">
                        {formatMesAnoMatriz(
                          matriz.mes_matriz,
                          matriz.ano_matriz
                        )}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!matriz.ativo && (
                            <span
                              className="status-pill"
                              style={{
                                background: 'var(--status-danger-soft)',
                                color: 'var(--status-danger)',
                              }}
                            >
                              {formatTipoBaixaLabel(matriz.tipo_baixa)} ·{' '}
                              {formatDateIsoPtBr(matriz.data_baixa)}
                            </span>
                          )}
                          <span
                            className="status-pill"
                            style={{
                              background: 'var(--tile-mint)',
                              color: 'var(--status-success)',
                            }}
                          >
                            {formatOrigemLabel(matriz.origem_cadastro)}
                          </span>
                          {statusAoPeMap.get(matriz.id)?.com_bezerro_ao_pe ? (
                            <span className="font-mono-meta rounded-full bg-[var(--tile-butter)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-hover)]">
                              Com bezerro ao pé (
                              {statusAoPeMap.get(matriz.id)?.crias_ao_pe_count})
                            </span>
                          ) : (
                            <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--ink-muted)]">
                              Sem bezerro ao pé
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="font-medium text-[var(--ink-primary)]">
                          {getRacaName(matriz.raca_id)}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="inline-flex items-center rounded-full bg-[var(--tile-sand)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                          {getPastoLabel(matriz.pasto_id)}
                        </span>
                      </td>
                      <td className="font-mono-meta py-3.5 pr-4 text-xs whitespace-nowrap text-[var(--ink-secondary)]">
                        {formatBirthDayMonth(
                          matriz.dia_nascimento,
                          matriz.mes_nascimento
                        )}
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCopiedId(false)
                              setDrawerMatrizId(matriz.id)
                            }}
                            className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Ver ficha</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(matriz)}
                            className="btn-pine inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Editar dados</span>
                          </button>

                          {matriz.ativo ? (
                            <button
                              type="button"
                              onClick={() => openBaixaModal(matriz)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] px-3 text-xs font-semibold text-[var(--status-danger)] transition hover:bg-[rgba(184,66,51,0.16)]"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                              <span>Baixa</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openReverterBaixaModal(matriz)}
                              className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Reverter baixa</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Paginação */}
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
                Exibindo {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredAndSorted.length)} de{' '}
                {filteredAndSorted.length} matriz(es)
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

      {/* Drawer Lateral Direito — Ficha Individual da Matriz */}
      {selectedMatriz && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ficha-matriz-titulo"
          className="fixed inset-0 z-40 flex justify-end bg-[rgba(22,55,45,0.42)]"
        >
          <aside className="flex h-full w-full max-w-[520px] flex-col border-l border-[rgba(30,74,61,0.12)] bg-[var(--surface-canvas)] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-5">
              <div>
                <p className="eyebrow">FICHA DA MATRIZ</p>
                <h2
                  id="ficha-matriz-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Matriz nº {selectedMatriz.numero_matriz} (
                  {formatAnimalCode(selectedMatriz)})
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {!selectedMatriz.ativo && (
                    <span
                      className="status-pill"
                      style={{
                        background: 'var(--status-danger-soft)',
                        color: 'var(--status-danger)',
                      }}
                    >
                      Baixada · {formatTipoBaixaLabel(selectedMatriz.tipo_baixa)}
                    </span>
                  )}
                  <span
                    className="status-pill"
                    style={{
                      background: 'var(--tile-mint)',
                      color: 'var(--status-success)',
                    }}
                  >
                    Matriz
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--tile-sky)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                    Fêmea
                  </span>
                  <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs text-[var(--ink-secondary)]">
                    {formatOrigemLabel(selectedMatriz.origem_cadastro)}
                  </span>
                  <span
                    className="status-pill"
                    style={
                      statusAoPeMap.get(selectedMatriz.id)?.com_bezerro_ao_pe
                        ? {
                            background: 'var(--tile-butter)',
                            color: 'var(--accent-hover)',
                          }
                        : {
                            background: 'var(--surface-subtle)',
                            color: 'var(--ink-secondary)',
                          }
                    }
                  >
                    {statusAoPeMap.get(selectedMatriz.id)?.com_bezerro_ao_pe
                      ? `Com bezerro ao pé (${statusAoPeMap.get(selectedMatriz.id)?.crias_ao_pe_count})`
                      : 'Sem bezerro ao pé'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerMatrizId(null)}
                className="rbtn h-9 w-9 shrink-0 cursor-pointer"
                aria-label="Fechar ficha"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              <div className="bento-card space-y-1.5 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">ID PERMANENTE DO ANIMAL</span>
                  <button
                    type="button"
                    onClick={() => handleCopyId(formatAnimalCode(selectedMatriz))}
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
                  {formatAnimalCode(selectedMatriz)}
                </p>
              </div>

              <div className="bento-card grid grid-cols-2 gap-3 px-4 py-3 text-sm">
                <div>
                  <span className="eyebrow text-[11px]">NÚMERO PRÓPRIO</span>
                  <p className="font-mono-meta mt-1 font-bold text-[var(--ink-primary)]">
                    Nº {selectedMatriz.numero_matriz}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">
                    VIROU MATRIZ (MÊS/ANO)
                  </span>
                  <p className="font-mono-meta mt-1 font-semibold text-[var(--ink-primary)]">
                    {formatMesAnoMatriz(
                      selectedMatriz.mes_matriz,
                      selectedMatriz.ano_matriz
                    )}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">RAÇA</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getRacaName(selectedMatriz.raca_id)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">
                    NASCIMENTO (DIA/MÊS)
                  </span>
                  <p className="font-mono-meta mt-1 font-semibold text-[var(--ink-primary)]">
                    {formatBirthDayMonth(
                      selectedMatriz.dia_nascimento,
                      selectedMatriz.mes_nascimento
                    )}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="eyebrow text-[11px]">PASTO ATUAL</span>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {getPastoLabel(selectedMatriz.pasto_id)}
                  </p>
                </div>
              </div>

              <div className="bento-card space-y-1.5 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">VÍNCULO MATERNO</span>
                  <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                    Referência de exibição
                  </span>
                </div>
                <p className="font-mono-meta text-xs text-[var(--ink-primary)]">
                  {getMotherLabel(selectedMatriz.mae_id)}
                </p>
              </div>

              {!selectedMatriz.ativo && (
                <div className="rounded-[16px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--status-danger)]">
                  <p className="font-bold">
                    Baixa registrada:{' '}
                    {formatTipoBaixaLabel(selectedMatriz.tipo_baixa)} em{' '}
                    {formatDateIsoPtBr(selectedMatriz.data_baixa)}
                  </p>
                  {selectedMatriz.observacao_baixa && (
                    <p className="mt-1 text-[var(--ink-primary)]">
                      <strong>Observação:</strong>{' '}
                      {selectedMatriz.observacao_baixa}
                    </p>
                  )}
                  {selectedMatriz.baixa_registrada_em && (
                    <p className="font-mono-meta mt-1 text-[11px] opacity-80">
                      Lançado em{' '}
                      {formatDateTimePtBr(selectedMatriz.baixa_registrada_em)}
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-butter)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-primary)]">
                <strong>Governança de numeração e domínio:</strong> O número
                próprio da matriz é único e protegido contra alteração direta.
                Nenhuma fêmea é promovida manualmente ou por prenhez; a promoção
                automática ocorre exclusivamente no registro do primeiro parto.
              </div>

              <div className="font-mono-meta grid grid-cols-2 gap-3 text-[11px] text-[var(--ink-muted)]">
                <div>
                  Cadastrado em: {formatDateTimePtBr(selectedMatriz.created_at)}
                </div>
                <div className="text-right">
                  Atualizado em: {formatDateTimePtBr(selectedMatriz.updated_at)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-4">
              <button
                type="button"
                onClick={() => setDrawerMatrizId(null)}
                className="btn-outline h-10 cursor-pointer px-4 text-sm"
              >
                Fechar
              </button>
              {selectedMatriz.ativo ? (
                <button
                  type="button"
                  onClick={() => openBaixaModal(selectedMatriz)}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] px-4 text-sm font-semibold text-[var(--status-danger)] transition hover:bg-[rgba(184,66,51,0.16)]"
                >
                  <UserMinus className="h-4 w-4" />
                  <span>Reportar baixa</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openReverterBaixaModal(selectedMatriz)}
                  className="btn-outline inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reverter baixa</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openEditModal(selectedMatriz)}
                className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
              >
                <Edit3 className="h-4 w-4" />
                <span>Editar dados básicos</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Modal Brasa — Cadastrar Matriz Existente ou Editar Dados Básicos */}
      {modal && (modal.kind === 'criar' || modal.kind === 'editar') && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-matriz-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[560px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">MATRIZES E NUMERAÇÃO</p>
                <h2
                  id="modal-matriz-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {modal.kind === 'criar'
                    ? 'Cadastrar matriz existente'
                    : `Editar dados básicos · Matriz nº ${modal.matriz.numero_matriz}`}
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
                    Nº Matriz: {modal.matriz.numero_matriz} · Sexo: Fêmea ·
                    Pasto: {getPastoLabel(modal.matriz.pasto_id)} · Virou
                    matriz:{' '}
                    {formatMesAnoMatriz(
                      modal.matriz.mes_matriz,
                      modal.matriz.ano_matriz
                    )}
                  </p>
                </div>
              )}

              {modal.kind === 'criar' && (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="matriz-numero" className="eyebrow block">
                      NÚMERO PRÓPRIO DA MATRIZ *
                    </label>
                    <input
                      id="matriz-numero"
                      type="text"
                      inputMode="numeric"
                      value={formNumero}
                      onChange={(e) => setFormNumero(e.target.value)}
                      disabled={submitting}
                      placeholder="Ex.: 900 ou 125"
                      className="input-well"
                    />
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Contador global atual:{' '}
                      <strong>{metrics.ultimoContador}</strong>. Números acima
                      do contador elevam-no atomicamente; números abaixo
                      (cadastro fora de ordem) mantêm o contador intacto.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="matriz-raca" className="eyebrow block">
                        RAÇA *
                      </label>
                      <select
                        id="matriz-raca"
                        value={formRacaId}
                        onChange={(e) => setFormRacaId(e.target.value)}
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

                    <div className="space-y-1.5">
                      <label htmlFor="matriz-pasto" className="eyebrow block">
                        PASTO ATUAL *
                      </label>
                      <select
                        id="matriz-pasto"
                        value={formPastoId}
                        onChange={(e) => setFormPastoId(e.target.value)}
                        disabled={submitting}
                        className="input-well text-sm"
                      >
                        {activePastos.length === 0 && (
                          <option value="">Nenhum pasto ativo</option>
                        )}
                        {activePastos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fazenda} — {p.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {modal.kind === 'editar' && (
                <div className="space-y-1.5">
                  <label htmlFor="matriz-raca" className="eyebrow block">
                    RAÇA *
                  </label>
                  <select
                    id="matriz-raca"
                    value={formRacaId}
                    onChange={(e) => setFormRacaId(e.target.value)}
                    disabled={submitting}
                    className="input-well text-sm"
                  >
                    {activeRacas.length === 0 && (
                      <option value="">Nenhuma raça ativa disponível</option>
                    )}
                    {modal.matriz.raca_id &&
                      !activeRacas.some(
                        (r) => r.id === modal.matriz.raca_id
                      ) && (
                        <option value={modal.matriz.raca_id}>
                          {getRacaName(modal.matriz.raca_id)}
                        </option>
                      )}
                    {activeRacas.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="matriz-dia-nasc" className="eyebrow block">
                    DIA DE NASCIMENTO (OPCIONAL)
                  </label>
                  <input
                    id="matriz-dia-nasc"
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    value={formDiaNasc}
                    onChange={(e) => setFormDiaNasc(e.target.value)}
                    disabled={submitting}
                    placeholder="Ex.: 29 (opcional)"
                    className="input-well"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="matriz-mes-nasc" className="eyebrow block">
                    MÊS DE NASCIMENTO (OPCIONAL)
                  </label>
                  <select
                    id="matriz-mes-nasc"
                    value={formMesNasc}
                    onChange={(e) => setFormMesNasc(e.target.value)}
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

              {modal.kind === 'criar' && (
                <div className="space-y-1.5">
                  <label htmlFor="matriz-mae" className="eyebrow block">
                    MÃE DA MATRIZ (OPCIONAL)
                  </label>
                  <select
                    id="matriz-mae"
                    value={formMaeId}
                    onChange={(e) => setFormMaeId(e.target.value)}
                    disabled={submitting}
                    className="input-well text-sm"
                  >
                    <option value="">
                      Desconhecida / não informada (dado legado)
                    </option>
                    {motherOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        Matriz nº {m.numero_matriz} (
                        {formatAnimalCode(m)}) ·{' '}
                        {getRacaName(m.raca_id)}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Não exige reconstruir partos anteriores; deixe em branco
                    datas legadas desconhecidas.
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
                    ? 'Cadastrar matriz'
                    : 'Salvar alterações'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Brasa — Reportar Baixa de Matriz (Abate, Morte, Descarte) */}
      {modal && modal.kind === 'baixa' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-baixa-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[520px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">BAIXA DE MATRIZ</p>
                <h2
                  id="modal-baixa-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Reportar baixa · Matriz nº {modal.matriz.numero_matriz}
                </h2>
                <p className="font-mono-meta mt-0.5 text-xs text-[var(--ink-muted)]">
                  ID {formatAnimalCode(modal.matriz)} ·{' '}
                  {getRacaName(modal.matriz.raca_id)} ·{' '}
                  {getPastoLabel(modal.matriz.pasto_id)}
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

              {statusAoPeMap.get(modal.matriz.id)?.com_bezerro_ao_pe && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(240,122,46,0.32)] bg-[var(--tile-butter)] p-3.5 text-xs leading-relaxed text-[var(--ink-primary)]"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: 'var(--accent-hover)' }}
                  />
                  <div>
                    <p className="font-bold">
                      Atenção: esta matriz possui{' '}
                      {statusAoPeMap.get(modal.matriz.id)?.crias_ao_pe_count}{' '}
                      bezerro(s) ao pé.
                    </p>
                    <p className="mt-0.5 text-[var(--ink-secondary)]">
                      Você pode reportar a baixa mesmo assim. Os bezerros
                      continuarão vinculados à mãe para desmame posterior na
                      tela de Desmames.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <span className="eyebrow block">TIPO DA OCORRÊNCIA *</span>
                <div className="grid grid-cols-3 gap-2.5">
                  {TIPO_BAIXA_OPTIONS.map((opt) => {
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
                <label htmlFor="baixa-data" className="eyebrow block">
                  DATA DA OCORRÊNCIA *
                </label>
                <input
                  id="baixa-data"
                  type="date"
                  max={getTodayIsoLocal()}
                  value={formDataBaixa}
                  onChange={(e) => setFormDataBaixa(e.target.value)}
                  disabled={submitting}
                  className="input-well"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="baixa-obs" className="eyebrow block">
                  OBSERVAÇÃO / MOTIVO (OPCIONAL)
                </label>
                <textarea
                  id="baixa-obs"
                  rows={3}
                  maxLength={500}
                  value={formObsBaixa}
                  onChange={(e) => setFormObsBaixa(e.target.value)}
                  disabled={submitting}
                  placeholder="Ex.: frigorífico, causa suspeita da morte, motivo do descarte..."
                  className="input-well resize-none py-2.5 text-sm"
                />
              </div>

              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                O registro histórico é preservado integralmente. A matriz sairá
                das listas operacionais ativas e poderá ser visualizada no
                filtro <strong>Baixadas</strong> ou reativada se necessário.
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

      {/* Modal Brasa — Reverter Baixa de Matriz */}
      {modal && modal.kind === 'reverter_baixa' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-reverter-baixa-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[480px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">REVERSÃO DE BAIXA</p>
                <h2
                  id="modal-reverter-baixa-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Reverter baixa · Matriz nº {modal.matriz.numero_matriz}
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
                  {formatTipoBaixaLabel(modal.matriz.tipo_baixa)} em{' '}
                  {formatDateIsoPtBr(modal.matriz.data_baixa)}
                </p>
                {modal.matriz.observacao_baixa && (
                  <p className="mt-1 text-[var(--ink-secondary)]">
                    Observação original: {modal.matriz.observacao_baixa}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reverter-baixa-obs" className="eyebrow block">
                  MOTIVO DA REVERSÃO (OPCIONAL)
                </label>
                <textarea
                  id="reverter-baixa-obs"
                  rows={3}
                  maxLength={500}
                  value={formObsBaixa}
                  onChange={(e) => setFormObsBaixa(e.target.value)}
                  disabled={submitting}
                  placeholder="Ex.: lançamento realizado na matriz errada..."
                  className="input-well resize-none py-2.5 text-sm"
                />
              </div>

              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                A matriz voltará a aparecer na listagem de ativas e nas telas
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

      {/* Modal Brasa — Configurar Contador Global (Admin Only) */}
      {modal && modal.kind === 'contador' && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-contador-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[480px] flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-7 pt-6 pb-4">
              <div>
                <p className="eyebrow">CONFIGURAÇÃO ADMINISTRATIVA</p>
                <h2
                  id="modal-contador-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Configurar contador global de matrizes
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

              <div className="grid grid-cols-2 gap-2.5 rounded-[16px] bg-[var(--tile-sand)] px-4 py-3">
                <div>
                  <span className="eyebrow text-[11px]">CONTADOR ATUAL</span>
                  <div className="font-num mt-1 text-3xl text-[var(--ink-primary)]">
                    {metrics.ultimoContador}
                  </div>
                </div>
                <div>
                  <span className="eyebrow text-[11px]">PISO MONOTÔNICO</span>
                  <div className="font-num mt-1 text-3xl text-[var(--ink-primary)]">
                    {metrics.pisoContador}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contador-valor" className="eyebrow block">
                  NOVO ÚLTIMO NÚMERO USADO *
                </label>
                <input
                  id="contador-valor"
                  type="text"
                  inputMode="numeric"
                  value={formContador}
                  onChange={(e) => setFormContador(e.target.value)}
                  disabled={submitting}
                  placeholder={`Mínimo ${metrics.pisoContador}`}
                  className="input-well"
                />
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  O contador é global e estritamente monotônico: nunca pode ser
                  reduzido abaixo do último número já reservado ou da maior
                  matriz cadastrada ({metrics.pisoContador}). A próxima promoção
                  automática usará o próximo número após este valor.
                </p>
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
                {submitting ? 'Salvando...' : 'Salvar contador'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
