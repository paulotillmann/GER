'use client'

import { useEffect } from 'react'
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react'
import {
  formatCalvesSummaryLabel,
  formatPastureDisplayLabel,
  type PendingVisualTransfer,
  type RacaOption,
} from '@/lib/movimentacoes/visual'
import {
  formatAnimalCode,
  formatCategoriaLabel,
  formatIsoDatePtBr,
  formatSexoLabel,
} from '@/lib/movimentacoes/validation'

interface ConfirmTransferModalProps {
  pending: PendingVisualTransfer | null
  racaMap: Map<string, RacaOption>
  submitting: boolean
  reconciling: boolean
  modalError: string | null
  inconclusiveState: boolean
  onConfirm: () => void
  onVerifyStatus: () => void
  onCancel: () => void
}

export function ConfirmTransferModal({
  pending,
  racaMap,
  submitting,
  reconciling,
  modalError,
  inconclusiveState,
  onConfirm,
  onVerifyStatus,
  onCancel,
}: ConfirmTransferModalProps) {
  useEffect(() => {
    if (!pending) return
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting && !reconciling) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [pending, submitting, reconciling, onCancel])

  if (!pending) return null

  const { group, sourcePasture, targetPasture, dataMovimentacao } = pending
  const { animal, crias } = group
  const isMatriz = animal.categoria === 'MATRIZ'
  const totalInvolved = group.totalAnimals
  const busy = submitting || reconciling

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-visual-confirm-titulo"
      data-testid="confirm-transfer-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-4"
    >
      <div className="bento-card max-h-[92vh] w-full max-w-[540px] overflow-y-auto p-4 sm:p-5">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-2.5">
          <div>
            <p className="eyebrow">CONFIRMAÇÃO DE MOVIMENTAÇÃO · SPEC-07</p>
            <h2
              id="modal-visual-confirm-titulo"
              className="font-display mt-0.5 text-lg font-extrabold text-[var(--ink-primary)]"
            >
              Confirmar transferência entre pastos
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rbtn h-8 w-8 shrink-0 cursor-pointer disabled:opacity-50"
            aria-label="Fechar confirmação"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-2.5 text-xs">
          {/* Alerta de erro ou reconciliação */}
          {reconciling && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-[14px] border border-[rgba(240,122,46,0.35)] bg-[var(--tile-butter)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-primary)]"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent-primary)]" />
              <span>
                Verificando no servidor o estado real da operação antes de
                liberar nova tentativa...
              </span>
            </div>
          )}

          {modalError && !reconciling && (
            <div
              role="alert"
              data-testid="confirm-modal-error"
              className="flex items-start gap-2 rounded-[14px] border border-[rgba(180,35,24,0.28)] bg-[var(--status-danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1.5">
                <p>{modalError}</p>
                {inconclusiveState && (
                  <button
                    type="button"
                    onClick={onVerifyStatus}
                    disabled={busy}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[rgba(180,35,24,0.3)] bg-white px-2.5 py-1 text-[11px] font-bold text-[var(--status-danger)] hover:bg-[var(--tile-sand)]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Verificar estado real no servidor</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Resumo do animal + quantidade envolvida */}
          <div className="flex items-center justify-between gap-3 rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-sand)] px-3.5 py-3">
            <div className="min-w-0">
              <span className="eyebrow text-[10.5px]">ANIMAL SELECIONADO</span>
              <p className="font-mono-meta mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
                {isMatriz
                  ? `Matriz ${group.operationalId}`
                  : group.operationalId}{' '}
                <span className="font-sans text-xs font-semibold text-[var(--ink-secondary)]">
                  · {group.racaNome}
                </span>
              </p>
              <p className="mt-0.5 text-[11.5px] text-[var(--ink-secondary)]">
                {formatCategoriaLabel(animal.categoria)} ·{' '}
                {formatSexoLabel(animal.sexo)}
                {isMatriz ? ` · ${formatCalvesSummaryLabel(crias.length)}` : ''}
              </p>
            </div>

            <div className="shrink-0 rounded-[14px] border border-[rgba(30,74,61,0.1)] bg-white px-3 py-2 text-right">
              <span className="eyebrow block text-[10px]">ENVOLVIDOS</span>
              <span
                data-testid="confirm-total-animals"
                className="font-num text-[26px] text-[var(--ink-primary)]"
              >
                {totalInvolved}
              </span>
              <span className="block text-[10.5px] font-medium text-[var(--ink-secondary)]">
                {totalInvolved === 1 ? 'animal' : 'animais'}
              </span>
            </div>
          </div>

          {/* Trajeto Origem → Destino */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-[16px] border border-[rgba(30,74,61,0.12)] bg-white p-3">
            <div className="min-w-0 rounded-[12px] bg-[var(--tile-sand)] px-2.5 py-2">
              <span className="eyebrow block text-[10px]">ORIGEM</span>
              <p className="mt-0.5 truncate font-bold text-[var(--ink-primary)]">
                {sourcePasture.nome}
              </p>
              <p className="truncate text-[11px] text-[var(--ink-secondary)]">
                {sourcePasture.fazenda}
              </p>
            </div>

            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </div>

            <div className="min-w-0 rounded-[12px] bg-[var(--tile-mint)] px-2.5 py-2">
              <span className="eyebrow block text-[10px]">DESTINO</span>
              <p className="mt-0.5 truncate font-bold text-[var(--status-success)]">
                {targetPasture.nome}
              </p>
              <p className="truncate text-[11px] text-[var(--ink-secondary)]">
                {targetPasture.fazenda}
              </p>
            </div>
          </div>

          {/* Crias acompanhantes (quando aplicável) */}
          {crias.length > 0 && (
            <div
              data-testid="confirm-accompanying-calves"
              className="rounded-[14px] border border-[rgba(240,122,46,0.38)] bg-[var(--tile-peach)] p-3"
            >
              <p className="font-bold text-[var(--ink-primary)]">
                Transferência atômica com {crias.length}{' '}
                {crias.length === 1 ? 'cria ao pé' : 'crias ao pé'} acompanhante
                {crias.length === 1 ? '' : 's'}:
              </p>
              <ul className="mt-1.5 space-y-1">
                {crias.map((c) => (
                  <li
                    key={c.id}
                    className="font-mono-meta text-[11px] font-semibold text-[var(--ink-primary)]"
                  >
                    • {formatAnimalCode(c)} ({formatSexoLabel(c.sexo)} ·{' '}
                    {racaMap.get(c.raca_id)?.nome ?? '—'}) — acompanha a matriz
                    com histórico individual
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Data da movimentação */}
          <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[rgba(30,74,61,0.12)] bg-white px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <Calendar
                className="h-4 w-4 text-[var(--ink-secondary)]"
                aria-hidden="true"
              />
              <div>
                <span className="eyebrow block text-[10.5px]">
                  DATA DA MOVIMENTAÇÃO
                </span>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Regra SPEC-07: registro na data atual (sem alteração retroativa)
                </span>
              </div>
            </div>
            <span
              data-testid="confirm-date"
              className="font-mono-meta shrink-0 rounded-full bg-[var(--tile-sand)] px-2.5 py-1 text-xs font-bold text-[var(--ink-primary)]"
            >
              {formatIsoDatePtBr(dataMovimentacao)}
            </span>
          </div>

          <p className="text-[11px] text-[var(--ink-muted)]">
            Nenhuma alteração é gravada no banco de dados antes da confirmação.
            Destino completo:{' '}
            <strong className="text-[var(--ink-secondary)]">
              {formatPastureDisplayLabel(targetPasture)}
            </strong>
            .
          </p>
        </div>

        {/* Rodapé de ações */}
        <div className="mt-3 flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="btn-outline h-10 cursor-pointer px-4 text-xs"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || inconclusiveState}
            data-testid="confirm-transfer-submit"
            className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Confirmando...</span>
              </>
            ) : (
              <>
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                <span>Confirmar movimentação</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
