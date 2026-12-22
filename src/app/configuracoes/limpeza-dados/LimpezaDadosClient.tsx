'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Database,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  LIMPEZA_TABLES,
  LIMPEZA_TABLE_MAP,
  type LimpezaTableKey,
  type ResultadoLimpezaDados,
  type ResumoLimpezaDados,
  expandSelectionWithDependents,
  getBlockingParents,
  getTableRowCount,
  parseResultadoLimpeza,
  parseResumoLimpezaDados,
} from '@/lib/configuracoes/limpezaDados'

interface LimpezaDadosClientProps {
  initialResumo: ResumoLimpezaDados
  initialError?: string | null
}

const CONFIRM_WORD = 'EXCLUIR'

export function LimpezaDadosClient({
  initialResumo,
  initialError = null,
}: LimpezaDadosClientProps) {
  const router = useRouter()

  const [resumo, setResumo] = useState<ResumoLimpezaDados>(initialResumo)
  const [selected, setSelected] = useState<Set<LimpezaTableKey>>(
    () => new Set()
  )
  const [refreshing, setRefreshing] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError)
  const [modalError, setModalError] = useState<string | null>(null)
  const [lastResult, setLastResult] = useState<ResultadoLimpezaDados | null>(
    null
  )

  const cadastrosTables = useMemo(
    () => LIMPEZA_TABLES.filter((t) => t.group === 'CADASTROS'),
    []
  )
  const operacionaisTables = useMemo(
    () => LIMPEZA_TABLES.filter((t) => t.group === 'OPERACIONAIS'),
    []
  )

  const selectedList = useMemo(
    () => LIMPEZA_TABLES.filter((t) => selected.has(t.key)),
    [selected]
  )

  const totalInDatabase = useMemo(() => {
    return LIMPEZA_TABLES.reduce(
      (acc, t) => acc + getTableRowCount(t.key, resumo),
      0
    )
  }, [resumo])

  const totalToDelete = useMemo(() => {
    return selectedList.reduce(
      (acc, t) => acc + getTableRowCount(t.key, resumo),
      0
    )
  }, [selectedList, resumo])

  const willResetCounters = selected.has('animais')
  const isConfirmWordValid =
    confirmText.trim().toUpperCase() === CONFIRM_WORD

  async function reloadResumo() {
    setRefreshing(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.rpc(
        'ger_listar_resumo_limpeza_dados'
      )
      if (error) {
        if (error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setErrorMsg(
          `Não foi possível atualizar as contagens das tabelas: ${error.message}`
        )
        return
      }
      setResumo(parseResumoLimpezaDados(data))
      router.refresh()
    } finally {
      setRefreshing(false)
    }
  }

  function handleToggleTable(key: LimpezaTableKey) {
    setLastResult(null)
    setErrorMsg(null)

    setSelected((prev) => {
      if (prev.has(key)) {
        const blockers = getBlockingParents(key, prev)
        if (blockers.length > 0) {
          return prev
        }
        const next = new Set(prev)
        next.delete(key)
        return next
      }
      return expandSelectionWithDependents([...prev, key])
    })
  }

  function handleSelectAll() {
    setLastResult(null)
    setSelected(new Set(LIMPEZA_TABLES.map((t) => t.key)))
  }

  function handleSelectOperacionais() {
    setLastResult(null)
    setSelected(new Set(operacionaisTables.map((t) => t.key)))
  }

  function handleClearSelection() {
    setSelected(new Set())
  }

  function openConfirmModal() {
    if (selected.size === 0) return
    setConfirmText('')
    setModalError(null)
    setModalOpen(true)
  }

  function closeConfirmModal() {
    if (submitting) return
    setModalError(null)
    setModalOpen(false)
  }

  async function handleConfirmDelete(e: React.FormEvent) {
    e.preventDefault()
    if (submitting || !isConfirmWordValid || selected.size === 0) return

    setModalError(null)
    setErrorMsg(null)
    setSubmitting(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('ger_limpar_tabelas_sistema', {
        p_tabelas: Array.from(selected),
        p_confirmacao: confirmText.trim().toUpperCase(),
      })

      if (error) {
        if (error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setModalError(error.message)
        return
      }

      const resultado = parseResultadoLimpeza(data)
      setModalOpen(false)
      setConfirmText('')
      setSelected(new Set())
      setLastResult(resultado)
      await reloadResumo()
    } catch {
      setModalError(
        'Falha de comunicação ao executar a limpeza das tabelas selecionadas.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  function renderTableRow(tableKey: LimpezaTableKey) {
    const def = LIMPEZA_TABLE_MAP.get(tableKey)
    if (!def) return null
    const isChecked = selected.has(def.key)
    const blockers = isChecked ? getBlockingParents(def.key, selected) : []
    const isLockedByParent = blockers.length > 0
    const rowCount = getTableRowCount(def.key, resumo)
    const autoDependents = def.requires
      .map((req) => LIMPEZA_TABLE_MAP.get(req)?.label)
      .filter((l): l is string => Boolean(l))

    return (
      <label
        key={def.key}
        className={`flex items-start gap-3.5 rounded-[16px] border px-4 py-3.5 transition ${
          isLockedByParent
            ? 'cursor-not-allowed border-[rgba(184,66,51,0.28)] bg-[rgba(184,66,51,0.06)]'
            : isChecked
              ? 'cursor-pointer border-[var(--status-danger)] bg-[var(--status-danger-soft)]'
              : 'cursor-pointer border-[var(--border-subtle)] bg-white hover:bg-[rgba(239,232,220,0.4)]'
        }`}
      >
        <input
          type="checkbox"
          checked={isChecked}
          disabled={isLockedByParent || submitting}
          onChange={() => handleToggleTable(def.key)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--status-danger)]"
        />

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
                {def.label}
              </span>
              <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                {def.tableName}
              </span>
              {isLockedByParent && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--tile-butter)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-hover)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>
                    Incluída por {blockers.map((b) => b.label).join(', ')}
                  </span>
                </span>
              )}
            </div>

            <span className="font-mono-meta rounded-full bg-[var(--tile-sand)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink-primary)]">
              {def.key === 'partos'
                ? `${resumo.counts.partos} parto(s) + ${resumo.criasParto} cria(s)`
                : `${rowCount} registro(s)`}
            </span>
          </div>

          <p className="text-xs text-[var(--ink-secondary)]">
            {def.description}
          </p>

          {autoDependents.length > 0 && (
            <p className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
              Ao marcar, também inclui automaticamente:{' '}
              {autoDependents.join(', ')}.
            </p>
          )}

          {def.resetsCounters && (
            <p className="font-mono-meta text-[11px] font-semibold text-[var(--accent-hover)]">
              Contadores atuais: Animais = {resumo.contadorAnimal} · Matrizes ={' '}
              {resumo.contadorMatriz} (serão zerados automaticamente).
            </p>
          )}
        </div>
      </label>
    )
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">
            CONFIGURAÇÕES · ADMINISTRAÇÃO DO SISTEMA
          </p>
          <h1 className="font-display text-[32px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Limpeza de Dados
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Selecione as tabelas de cadastros e operacionais cujos registros
            devem ser excluídos definitivamente. Acesso exclusivo para
            administradores.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={reloadResumo}
            disabled={refreshing || submitting}
            className="btn-outline inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-xs"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Atualizando...' : 'Atualizar contagens'}</span>
          </button>

          <button
            type="button"
            onClick={openConfirmModal}
            disabled={selected.size === 0 || submitting}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[var(--status-danger)] px-5 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {selected.size > 0
                ? `Excluir selecionadas (${selected.size})`
                : 'Excluir selecionadas'}
            </span>
          </button>
        </div>
      </section>

      {/* Aviso de proteção */}
      <div className="flex items-start gap-3 rounded-[18px] border border-[rgba(30,74,61,0.16)] bg-[var(--tile-mint)] px-4 py-3 text-xs text-[var(--ink-primary)]">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0"
          style={{ color: 'var(--status-success)' }}
          aria-hidden="true"
        />
        <p>
          <strong>Tabelas protegidas (nunca listadas nem excluídas):</strong>{' '}
          <span className="font-mono-meta">
            usuarios, perfis, telas, perfil_telas, auditoria_acesso
          </span>
          . Toda execução desta rotina é registrada automaticamente no log de
          auditoria.
        </p>
      </div>

      {/* Feedback de sucesso */}
      {lastResult && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-[18px] border border-[rgba(22,121,78,0.28)] bg-[var(--tile-mint)] px-4 py-3 text-sm text-[var(--ink-primary)]"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: 'var(--status-success)' }}
            />
            <div className="space-y-1">
              <p className="font-semibold text-[var(--status-success)]">
                Limpeza concluída: {lastResult.totalExcluido} registro(s)
                excluído(s)
                {lastResult.contadoresZerados
                  ? ' · Contadores sequenciais de Animais e Matrizes zerados.'
                  : '.'}
              </p>
              <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
                {Object.entries(lastResult.excluidos)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastResult(null)}
            className="cursor-pointer rounded-full p-1 hover:bg-black/5"
            aria-label="Fechar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Erro */}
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
      <section className="grid grid-cols-3 gap-4">
        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sand)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">TOTAL NO BANCO</span>
            <Database className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {totalInDatabase}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Registros em cadastros e operações
          </span>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-peach)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">TABELAS MARCADAS</span>
            <Trash2
              className="h-4 w-4"
              style={{ color: 'var(--accent-hover)' }}
            />
          </div>
          <div className="font-num text-[32px] text-[var(--ink-primary)]">
            {selected.size}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            de {LIMPEZA_TABLES.length} disponíveis
          </span>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(184,66,51,0.18)] px-4 py-3"
          style={{ background: 'var(--status-danger-soft)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow text-[var(--status-danger)]">
              REGISTROS A EXCLUIR
            </span>
            <AlertTriangle className="h-4 w-4 text-[var(--status-danger)]" />
          </div>
          <div className="font-num text-[32px] text-[var(--status-danger)]">
            {totalToDelete}
          </div>
          <span className="text-xs text-[var(--status-danger)] opacity-90">
            {willResetCounters
              ? 'Inclui reset de contadores'
              : 'Ação definitiva e irreversível'}
          </span>
        </article>
      </section>

      {/* Card Principal */}
      <section className="bento-card space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSelectAll}
              disabled={submitting}
              className="btn-outline h-8 cursor-pointer px-3 text-xs"
            >
              Selecionar todas
            </button>
            <button
              type="button"
              onClick={handleSelectOperacionais}
              disabled={submitting}
              className="btn-outline h-8 cursor-pointer px-3 text-xs"
            >
              Apenas operacionais
            </button>
            <button
              type="button"
              onClick={handleClearSelection}
              disabled={selected.size === 0 || submitting}
              className="btn-outline h-8 cursor-pointer px-3 text-xs"
            >
              Limpar seleção
            </button>
          </div>

          {willResetCounters && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tile-butter)] px-3 py-1 text-xs font-semibold text-[var(--accent-hover)]">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Contadores de Animais e Matrizes serão zerados automaticamente
              </span>
            </div>
          )}
        </div>

        {/* Grupo 1: Cadastros */}
        <div className="space-y-2.5">
          <h2 className="eyebrow">TABELAS DE CADASTROS</h2>
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            {cadastrosTables.map((t) => renderTableRow(t.key))}
          </div>
        </div>

        {/* Grupo 2: Operacionais */}
        <div className="space-y-2.5">
          <h2 className="eyebrow">TABELAS OPERACIONAIS</h2>
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            {operacionaisTables.map((t) => renderTableRow(t.key))}
          </div>
        </div>
      </section>

      {/* Modal de confirmação definitiva */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-limpeza-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.48)] p-4"
        >
          <form
            onSubmit={handleConfirmDelete}
            className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[540px] flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-6 pt-5 pb-4">
              <div>
                <p className="eyebrow text-[var(--status-danger)]">
                  CONFIRMAÇÃO DE EXCLUSÃO DEFINITIVA
                </p>
                <h2
                  id="modal-limpeza-titulo"
                  className="font-display mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  Confirmar limpeza das tabelas
                </h2>
              </div>
              <button
                type="button"
                onClick={closeConfirmModal}
                disabled={submitting}
                className="rbtn h-9 w-9 shrink-0 cursor-pointer"
                aria-label="Fechar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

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

              <div className="space-y-2 rounded-[14px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] p-4 text-xs text-[var(--status-danger)]">
                <p className="font-bold">
                  Atenção: esta operação é irreversível e excluirá todos os
                  registros abaixo:
                </p>
                <ul className="space-y-1">
                  {selectedList.map((t) => (
                    <li
                      key={t.key}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {t.label}
                      </span>
                      <span className="font-mono-meta font-bold">
                        {t.key === 'partos'
                          ? `${resumo.counts.partos} parto(s) + ${resumo.criasParto} cria(s)`
                          : `${getTableRowCount(t.key, resumo)} registro(s)`}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-center justify-between border-t border-[rgba(184,66,51,0.2)] pt-2 font-bold">
                  <span>Total a excluir</span>
                  <span className="font-mono-meta">
                    {totalToDelete} registro(s)
                  </span>
                </div>
              </div>

              {willResetCounters && (
                <div className="flex items-start gap-2 rounded-[14px] border border-[rgba(240,122,46,0.3)] bg-[var(--tile-butter)] p-3 text-xs text-[var(--ink-primary)]">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: 'var(--accent-hover)' }}
                  />
                  <p>
                    Os contadores sequenciais de{' '}
                    <strong>Animais (#F00001 / #M00001)</strong> e de{' '}
                    <strong>Matrizes</strong> serão zerados automaticamente.
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="limpeza-confirm-input" className="eyebrow block">
                  DIGITE <span className="text-[var(--status-danger)]">EXCLUIR</span> PARA CONFIRMAR *
                </label>
                <input
                  id="limpeza-confirm-input"
                  type="text"
                  autoComplete="off"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  disabled={submitting}
                  placeholder="EXCLUIR"
                  className="input-well font-mono-meta font-bold uppercase"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-4">
              <button
                type="button"
                onClick={closeConfirmModal}
                disabled={submitting}
                className="btn-outline h-10 cursor-pointer px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting || !isConfirmWordValid}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[var(--status-danger)] px-5 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Excluindo...'
                    : 'Confirmar exclusão definitiva'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
