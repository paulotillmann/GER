'use client'

import { useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Search,
  Syringe,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'
import {
  formatAnimalCode,
  formatCategoriaLabel,
  formatIsoDatePtBr,
  formatSexoLabel,
  mapVacinacaoError,
  matchesAnimalCodeQuery,
  validateDataAplicacao,
} from '@/lib/vacinacoes/validation'

type AplicacaoRow = Tables<'aplicacoes_vacina'>
type AnimalRow = Tables<'animais'>
type VacinaOption =
  Database['public']['Functions']['ger_listar_vacinas_seletor_vacinacoes']['Returns'][number]
type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_vacinacoes']['Returns'][number]
type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_vacinacoes']['Returns'][number]
type OrigemOption =
  Database['public']['Functions']['ger_listar_origens_nascimento_vacinacoes']['Returns'][number]

export interface VacinarLoteSummary {
  successCount: number
  skippedCount: number
  vacinaNome: string
  pastoLabel: string
  dataIso: string
}

interface VacinarLotePastoModalProps {
  animais: AnimalRow[]
  aplicacoes: AplicacaoRow[]
  vacinas: VacinaOption[]
  pastos: PastoOption[]
  racas: RacaOption[]
  origens: OrigemOption[]
  todayIso: string
  initialPastoId?: string
  onClose: (didRegisterAny: boolean) => void
  onCompleted: (summary: VacinarLoteSummary) => Promise<void>
  onAccessDenied: () => void
}

interface BatchFailure {
  animalId: string
  label: string
  message: string
}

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

const CATEGORIA_ORDER: Record<string, number> = {
  MATRIZ: 0,
  BEZERRO_AO_PE: 1,
  SOLTEIRO: 2,
}

export function VacinarLotePastoModal({
  animais,
  aplicacoes,
  vacinas,
  pastos,
  racas,
  origens,
  todayIso,
  initialPastoId = '',
  onClose,
  onCompleted,
  onAccessDenied,
}: VacinarLotePastoModalProps) {
  const activeVacinas = useMemo(
    () => vacinas.filter((v) => v.ativo),
    [vacinas]
  )

  const animalCountByPasto = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of animais) {
      map.set(a.pasto_id, (map.get(a.pasto_id) ?? 0) + 1)
    }
    return map
  }, [animais])

  const selectablePastos = useMemo(() => {
    return pastos.filter(
      (p) => p.ativo || (animalCountByPasto.get(p.id) ?? 0) > 0
    )
  }, [pastos, animalCountByPasto])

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

  const vacinaMap = useMemo(() => {
    const map = new Map<string, VacinaOption>()
    for (const v of vacinas) map.set(v.id, v)
    return map
  }, [vacinas])

  const birthIsoByAnimalId = useMemo(() => {
    const map = new Map<string, string>()
    for (const o of origens) map.set(o.cria_id, o.data_parto)
    return map
  }, [origens])

  const [pastoId, setPastoId] = useState<string>(() => {
    if (initialPastoId && selectablePastos.some((p) => p.id === initialPastoId)) {
      return initialPastoId
    }
    const firstWithAnimals = selectablePastos.find(
      (p) => (animalCountByPasto.get(p.id) ?? 0) > 0
    )
    return firstWithAnimals?.id ?? selectablePastos[0]?.id ?? ''
  })
  const [vacinaId, setVacinaId] = useState<string>(
    activeVacinas.length === 1 ? activeVacinas[0].id : ''
  )
  const [dataAplicacao, setDataAplicacao] = useState<string>(todayIso)
  const [animalSearch, setAnimalSearch] = useState('')

  const [deselectedEligibleIds, setDeselectedEligibleIds] = useState<
    Set<string>
  >(() => new Set())
  const [includedDuplicateIds, setIncludedDuplicateIds] = useState<Set<string>>(
    () => new Set()
  )

  const [modalError, setModalError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  })
  const [completedIds, setCompletedIds] = useState<Set<string>>(
    () => new Set()
  )
  const [failures, setFailures] = useState<BatchFailure[]>([])
  const [didRegisterAny, setDidRegisterAny] = useState(false)
  const [lastSkippedCount, setLastSkippedCount] = useState(0)

  const idemKeysRef = useRef<Map<string, string>>(new Map())

  const pastureAnimals = useMemo(() => {
    if (!pastoId) return []
    return animais
      .filter((a) => a.pasto_id === pastoId)
      .sort((a, b) => {
        const catCmp =
          (CATEGORIA_ORDER[a.categoria] ?? 9) -
          (CATEGORIA_ORDER[b.categoria] ?? 9)
        if (catCmp !== 0) return catCmp
        if (a.categoria === 'MATRIZ' && b.categoria === 'MATRIZ') {
          return (a.numero_matriz ?? 0) - (b.numero_matriz ?? 0)
        }
        return formatAnimalCode(a).localeCompare(formatAnimalCode(b))
      })
  }, [animais, pastoId])

  const duplicateAnimalIds = useMemo(() => {
    const set = new Set<string>()
    if (!vacinaId || !dataAplicacao) return set
    for (const ap of aplicacoes) {
      if (
        ap.status === 'ATIVA' &&
        ap.vacina_id === vacinaId &&
        ap.data_aplicacao === dataAplicacao
      ) {
        set.add(ap.animal_id)
      }
    }
    return set
  }, [aplicacoes, vacinaId, dataAplicacao])

  const classifiedAnimals = useMemo(() => {
    return pastureAnimals.map((animal) => {
      const birthIso = birthIsoByAnimalId.get(animal.id) ?? null
      const bornAfterDate =
        Boolean(birthIso) &&
        Boolean(dataAplicacao) &&
        birthIso! > dataAplicacao
      const isDuplicate =
        !bornAfterDate && duplicateAnimalIds.has(animal.id)
      const isCompleted = completedIds.has(animal.id)

      let status: 'completed' | 'born_after' | 'duplicate' | 'eligible'
      if (isCompleted) {
        status = 'completed'
      } else if (bornAfterDate) {
        status = 'born_after'
      } else if (isDuplicate) {
        status = 'duplicate'
      } else {
        status = 'eligible'
      }

      const checked =
        status === 'eligible'
          ? !deselectedEligibleIds.has(animal.id)
          : status === 'duplicate'
            ? includedDuplicateIds.has(animal.id)
            : false

      return {
        animal,
        birthIso,
        status,
        checked,
      }
    })
  }, [
    pastureAnimals,
    birthIsoByAnimalId,
    dataAplicacao,
    duplicateAnimalIds,
    completedIds,
    deselectedEligibleIds,
    includedDuplicateIds,
  ])

  const visibleAnimals = useMemo(() => {
    const q = animalSearch.trim().toLowerCase()
    if (!q) return classifiedAnimals
    return classifiedAnimals.filter(({ animal }) => {
      const racaNome = (racaMap.get(animal.raca_id)?.nome ?? '').toLowerCase()
      const catLabel = formatCategoriaLabel(animal.categoria).toLowerCase()
      const matrizNum =
        animal.numero_matriz != null
          ? `matriz ${animal.numero_matriz} nº ${animal.numero_matriz}`
          : ''
      return (
        matchesAnimalCodeQuery(animal.codigo_identificacao, q) ||
        matrizNum.includes(q) ||
        racaNome.includes(q) ||
        catLabel.includes(q)
      )
    })
  }, [classifiedAnimals, animalSearch, racaMap])

  const counts = useMemo(() => {
    let eligible = 0
    let duplicate = 0
    let bornAfter = 0
    let selected = 0
    let selectedDuplicates = 0
    let completed = 0

    for (const item of classifiedAnimals) {
      if (item.status === 'completed') {
        completed += 1
      } else if (item.status === 'born_after') {
        bornAfter += 1
      } else if (item.status === 'duplicate') {
        duplicate += 1
        if (item.checked) {
          selected += 1
          selectedDuplicates += 1
        }
      } else {
        eligible += 1
        if (item.checked) {
          selected += 1
        }
      }
    }

    return {
      total: classifiedAnimals.length,
      eligible,
      duplicate,
      bornAfter,
      selected,
      selectedDuplicates,
      completed,
      skipped: classifiedAnimals.length - selected - completed,
    }
  }, [classifiedAnimals])

  const allDuplicatesIncluded =
    counts.duplicate > 0 && counts.selectedDuplicates === counts.duplicate

  function resetRunState() {
    idemKeysRef.current = new Map()
    setCompletedIds(new Set())
    setFailures([])
    setProgress({ done: 0, total: 0 })
    setModalError(null)
    setLastSkippedCount(0)
  }

  function handleChangePasto(nextPastoId: string) {
    setPastoId(nextPastoId)
    setDeselectedEligibleIds(new Set())
    setIncludedDuplicateIds(new Set())
    setAnimalSearch('')
    resetRunState()
  }

  function handleChangeVacina(nextVacinaId: string) {
    setVacinaId(nextVacinaId)
    setIncludedDuplicateIds(new Set())
    resetRunState()
  }

  function handleChangeData(nextDate: string) {
    setDataAplicacao(nextDate)
    setIncludedDuplicateIds(new Set())
    resetRunState()
  }

  function toggleAnimal(animalId: string, status: 'eligible' | 'duplicate') {
    if (status === 'eligible') {
      setDeselectedEligibleIds((prev) => {
        const next = new Set(prev)
        if (next.has(animalId)) {
          next.delete(animalId)
        } else {
          next.add(animalId)
        }
        return next
      })
    } else {
      setIncludedDuplicateIds((prev) => {
        const next = new Set(prev)
        if (next.has(animalId)) {
          next.delete(animalId)
        } else {
          next.add(animalId)
        }
        return next
      })
    }
  }

  function handleMarkAllEligible() {
    setDeselectedEligibleIds(new Set())
  }

  function handleUnmarkAll() {
    setDeselectedEligibleIds(
      new Set(
        classifiedAnimals
          .filter((item) => item.status === 'eligible')
          .map((item) => item.animal.id)
      )
    )
    setIncludedDuplicateIds(new Set())
  }

  function handleToggleAllDuplicates(include: boolean) {
    if (include) {
      setIncludedDuplicateIds(
        new Set(
          classifiedAnimals
            .filter((item) => item.status === 'duplicate')
            .map((item) => item.animal.id)
        )
      )
    } else {
      setIncludedDuplicateIds(new Set())
    }
  }

  function formatAnimalTitle(animal: AnimalRow): string {
    if (animal.categoria === 'MATRIZ' && animal.numero_matriz != null) {
      return `Matriz nº ${animal.numero_matriz} · ${formatAnimalCode(animal)}`
    }
    return formatAnimalCode(animal)
  }

  function getPastoLabel(id: string): string {
    const p = pastoMap.get(id)
    if (!p) return 'Pasto selecionado'
    return p.ativo ? `${p.nome} · ${p.fazenda}` : `${p.nome} · ${p.fazenda} (Inativo)`
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setModalError(null)

    if (!pastoId) {
      setModalError('Selecione o pasto que receberá a vacinação em lote.')
      return
    }
    if (!vacinaId) {
      setModalError('Selecione a vacina aplicada ao lote.')
      return
    }
    const vacinaSel = vacinaMap.get(vacinaId)
    if (!vacinaSel || !vacinaSel.ativo) {
      setModalError('Selecione uma vacina ativa para registrar aplicações.')
      return
    }

    const { error: dateError, isoDate } = validateDataAplicacao(
      dataAplicacao,
      null
    )
    if (dateError || !isoDate) {
      setModalError(dateError ?? 'Informe uma data válida para a vacinação.')
      return
    }

    const targets = classifiedAnimals.filter(
      (item) =>
        item.checked &&
        (item.status === 'eligible' || item.status === 'duplicate')
    )

    if (targets.length === 0) {
      setModalError(
        'Selecione ao menos um animal elegível do pasto para registrar a vacinação.'
      )
      return
    }

    const skippedCount = counts.bornAfter + (counts.eligible + counts.duplicate - targets.length)
    setLastSkippedCount(skippedCount)
    setSubmitting(true)
    setFailures([])
    setProgress({ done: 0, total: targets.length })

    const supabase = createClient()
    const nextCompleted = new Set(completedIds)
    const nextFailures: BatchFailure[] = []
    let registeredAnyInRun = didRegisterAny

    try {
      for (let i = 0; i < targets.length; i += 1) {
        const target = targets[i]
        let idemKey = idemKeysRef.current.get(target.animal.id)
        if (!idemKey) {
          idemKey = generateIdempotencyKey()
          idemKeysRef.current.set(target.animal.id, idemKey)
        }

        const { error } = await supabase.rpc('ger_registrar_aplicacao_vacina', {
          p_animal_id: target.animal.id,
          p_vacina_id: vacinaId,
          p_data_aplicacao: isoDate,
          p_chave_idempotencia: idemKey,
          p_confirmar_duplicidade_mesmo_dia: target.status === 'duplicate',
        })

        if (error) {
          if (error.code === '42501') {
            onAccessDenied()
            return
          }
          nextFailures.push({
            animalId: target.animal.id,
            label: formatAnimalTitle(target.animal),
            message: mapVacinacaoError(
              error,
              'Falha ao registrar vacinação para este animal.'
            ),
          })
        } else {
          nextCompleted.add(target.animal.id)
          registeredAnyInRun = true
        }

        setProgress({ done: i + 1, total: targets.length })
      }

      setCompletedIds(nextCompleted)
      setFailures(nextFailures)
      if (registeredAnyInRun) {
        setDidRegisterAny(true)
      }

      if (nextFailures.length === 0) {
        await onCompleted({
          successCount: nextCompleted.size,
          skippedCount,
          vacinaNome: vacinaSel.nome,
          pastoLabel: getPastoLabel(pastoId),
          dataIso: isoDate,
        })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const progressPct =
    progress.total > 0
      ? Math.round((progress.done / progress.total) * 100)
      : 0

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-vacinar-lote-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[760px] flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-6 pt-5 pb-4">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>VACINAÇÃO EM LOTE POR PASTO</span>
            </p>
            <h2
              id="modal-vacinar-lote-titulo"
              className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
            >
              Vacinar lote de um pasto
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Todos os animais ativos do pasto são carregados marcados por
              padrão; desmarque exceções antes de confirmar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose(didRegisterAny)}
            disabled={submitting}
            className="rbtn h-9 w-9 shrink-0 cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          {modalError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(180,35,24,0.28)] bg-[var(--status-danger-soft)] p-3 text-sm font-medium text-[var(--status-danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          {failures.length > 0 && (
            <div
              role="alert"
              className="space-y-2 rounded-[14px] border border-[rgba(180,35,24,0.28)] bg-[var(--status-danger-soft)] p-3.5 text-xs text-[var(--status-danger)]"
            >
              <p className="font-bold">
                {completedIds.size} aplicação(ões) registrada(s) ·{' '}
                {failures.length} falha(s) · {lastSkippedCount} pulado(s).
              </p>
              <ul className="max-h-28 space-y-1 overflow-y-auto pl-4 list-disc">
                {failures.map((f) => (
                  <li key={f.animalId}>
                    <strong>{f.label}:</strong> {f.message}
                  </li>
                ))}
              </ul>
              <p className="text-[11px] opacity-90">
                Os animais já registrados não serão duplicados se você clicar em
                tentar novamente.
              </p>
            </div>
          )}

          {/* Campos principais */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="lote-pasto-select"
                className="eyebrow mb-1 block text-[11px]"
              >
                Pasto *
              </label>
              <select
                id="lote-pasto-select"
                value={pastoId}
                onChange={(e) => handleChangePasto(e.target.value)}
                disabled={submitting}
                className="input-well text-xs"
                required
              >
                {selectablePastos.length === 0 && (
                  <option value="">Nenhum pasto disponível</option>
                )}
                {selectablePastos.map((p) => {
                  const total = animalCountByPasto.get(p.id) ?? 0
                  return (
                    <option key={p.id} value={p.id}>
                      {p.nome} · {p.fazenda} ({total})
                      {!p.ativo ? ' (Inativo)' : ''}
                    </option>
                  )
                })}
              </select>
            </div>

            <div>
              <label
                htmlFor="lote-vacina-select"
                className="eyebrow mb-1 block text-[11px]"
              >
                Vacina *
              </label>
              <select
                id="lote-vacina-select"
                value={vacinaId}
                onChange={(e) => handleChangeVacina(e.target.value)}
                disabled={submitting}
                className="input-well text-xs"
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
                htmlFor="lote-data-input"
                className="eyebrow mb-1 block text-[11px]"
              >
                Data da aplicação *
              </label>
              <input
                id="lote-data-input"
                type="date"
                value={dataAplicacao}
                min="1900-01-01"
                max={todayIso}
                onChange={(e) => handleChangeData(e.target.value)}
                disabled={submitting}
                className="input-well font-mono-meta text-xs"
                required
              />
            </div>
          </div>

          {/* Resumo de contagens */}
          <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[rgba(30,74,61,0.08)] bg-[var(--tile-sand)] px-3.5 py-2.5 text-xs">
            <span className="font-mono-meta font-semibold text-[var(--ink-primary)]">
              {counts.total} no pasto
            </span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span className="font-mono-meta font-bold text-[var(--status-success)]">
              {counts.selected} selecionado(s)
            </span>
            {counts.completed > 0 && (
              <>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="font-mono-meta inline-flex items-center gap-1 font-semibold text-[var(--status-success)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {counts.completed} registrado(s)
                </span>
              </>
            )}
            {counts.duplicate > 0 && (
              <>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="font-mono-meta inline-flex items-center gap-1 font-semibold text-[var(--accent-hover)]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {counts.duplicate} já vacinado(s) na data
                </span>
              </>
            )}
            {counts.bornAfter > 0 && (
              <>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="font-mono-meta font-semibold text-[var(--status-danger)]">
                  {counts.bornAfter} inelegível(is) (nasc. após a data)
                </span>
              </>
            )}
          </div>

          {/* Aviso de duplicados */}
          {counts.duplicate > 0 && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-[14px] border border-[rgba(240,122,46,0.3)] bg-[var(--tile-butter)] px-3.5 py-2.5 text-xs text-[var(--ink-primary)]">
              <input
                type="checkbox"
                checked={allDuplicatesIncluded}
                disabled={submitting}
                onChange={(e) => handleToggleAllDuplicates(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span>
                <strong>
                  Incluir {counts.duplicate} animal(is) já vacinado(s) em{' '}
                  {formatIsoDatePtBr(dataAplicacao)}
                </strong>{' '}
                como dose adicional intencional no mesmo dia (por padrão, eles
                ficam desmarcados e são pulados).
              </span>
            </label>
          )}

          {/* Barra de progresso durante envio */}
          {submitting && (
            <div className="space-y-1.5 rounded-[14px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-mint)] px-4 py-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink-primary)]">
                <span>Registrando vacinação do lote...</span>
                <span className="font-mono-meta">
                  {progress.done} de {progress.total} ({progressPct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/70">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${progressPct}%`,
                    background: 'var(--brasa-verde-pinho)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Controles da lista */}
          {pastureAnimals.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative min-w-[220px] flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={animalSearch}
                    onChange={(e) => setAnimalSearch(e.target.value)}
                    disabled={submitting}
                    placeholder="Filtrar animais do pasto por ID, nº matriz, raça..."
                    className="h-9 w-full rounded-full border border-[rgba(30,74,61,0.16)] bg-white pr-3 pl-8 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleMarkAllEligible}
                    disabled={submitting || counts.eligible === 0}
                    className="btn-outline h-8 cursor-pointer px-3 text-xs"
                  >
                    Marcar elegíveis
                  </button>
                  <button
                    type="button"
                    onClick={handleUnmarkAll}
                    disabled={submitting || counts.selected === 0}
                    className="btn-outline h-8 cursor-pointer px-3 text-xs"
                  >
                    Desmarcar todos
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-white">
                {visibleAnimals.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[var(--ink-muted)]">
                    Nenhum animal do pasto corresponde ao filtro digitado.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border-subtle)]">
                    {visibleAnimals.map(({ animal, birthIso, status, checked }) => {
                      const disabled =
                        submitting ||
                        status === 'born_after' ||
                        status === 'completed'
                      const racaNome =
                        racaMap.get(animal.raca_id)?.nome ?? '—'
                      return (
                        <li
                          key={animal.id}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition ${
                            status === 'born_after'
                              ? 'bg-[var(--surface-subtle)] opacity-75'
                              : status === 'duplicate'
                                ? 'bg-[rgba(240,122,46,0.08)]'
                                : status === 'completed'
                                  ? 'bg-[rgba(22,121,78,0.08)]'
                                  : 'hover:bg-[rgba(239,232,220,0.4)]'
                          }`}
                        >
                          <label
                            className={`flex flex-1 items-center gap-3 ${
                              disabled ? 'cursor-not-allowed' : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked || status === 'completed'}
                              disabled={disabled}
                              onChange={() => {
                                if (
                                  status === 'eligible' ||
                                  status === 'duplicate'
                                ) {
                                  toggleAnimal(animal.id, status)
                                }
                              }}
                              className="h-4 w-4 shrink-0 accent-[var(--brasa-verde-pinho)]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                                  {formatAnimalTitle(animal)}
                                </span>
                                <span className="rounded-full bg-[var(--tile-sand)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-primary)]">
                                  {formatCategoriaLabel(animal.categoria)}
                                </span>
                                <span className="font-mono-meta text-[11px] text-[var(--ink-secondary)]">
                                  {formatSexoLabel(animal.sexo)} · {racaNome}
                                </span>
                              </div>
                            </div>
                          </label>

                          <div className="shrink-0 text-right">
                            {status === 'completed' && (
                              <span className="status-pill bg-[var(--tile-mint)] text-[10px] text-[var(--status-success)]">
                                Registrado
                              </span>
                            )}
                            {status === 'born_after' && birthIso && (
                              <span className="font-mono-meta rounded-full bg-[var(--status-danger-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--status-danger)]">
                                Nasceu em {formatIsoDatePtBr(birthIso)} (após a
                                data da vacina)
                              </span>
                            )}
                            {status === 'duplicate' && (
                              <span className="font-mono-meta rounded-full bg-[var(--tile-butter)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-hover)]">
                                Já vacinado em{' '}
                                {formatIsoDatePtBr(dataAplicacao)}
                              </span>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {pastoId && pastureAnimals.length === 0 && (
            <div className="rounded-[16px] border border-dashed border-[rgba(30,74,61,0.2)] bg-[var(--tile-sand)] p-6 text-center text-xs text-[var(--ink-secondary)]">
              Não há animais ativos neste pasto no momento.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-4">
          <span className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            {counts.selected > 0
              ? `${counts.selected} animal(is) serão vacinado(s)`
              : 'Nenhum animal selecionado'}
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onClose(didRegisterAny)}
              disabled={submitting}
              className="btn-outline h-10 cursor-pointer px-4 text-xs"
            >
              {didRegisterAny && failures.length > 0 ? 'Fechar' : 'Cancelar'}
            </button>
            <button
              type="submit"
              disabled={
                submitting ||
                !pastoId ||
                !vacinaId ||
                counts.selected === 0
              }
              className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-xs"
            >
              <Syringe className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? `Registrando (${progress.done}/${progress.total})...`
                  : failures.length > 0
                    ? `Tentar novamente (${counts.selected})`
                    : `Vacinar ${counts.selected} animal(is)`}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
