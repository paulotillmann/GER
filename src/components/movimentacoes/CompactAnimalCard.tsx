'use client'

import { memo } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Lock,
} from 'lucide-react'
import {
  formatCalvesSummaryLabel,
  type ColumnSide,
  type PastureCardGroup,
  type RacaOption,
} from '@/lib/movimentacoes/visual'
import {
  formatAnimalCode,
  formatSexoLabel,
} from '@/lib/movimentacoes/validation'

export const COMPACT_CARD_BASE_HEIGHT = 48
export const COMPACT_CARD_GAP = 6
export const CALF_ROW_HEIGHT = 28
export const CALF_PANEL_CHROME_HEIGHT = 26

export function estimateCardHeight(
  group: PastureCardGroup,
  isExpanded: boolean
): number {
  if (!isExpanded || group.crias.length === 0) {
    return COMPACT_CARD_BASE_HEIGHT
  }
  return (
    COMPACT_CARD_BASE_HEIGHT +
    CALF_PANEL_CHROME_HEIGHT +
    group.crias.length * CALF_ROW_HEIGHT
  )
}

interface CompactAnimalCardProps {
  group: PastureCardGroup
  side: ColumnSide
  racaMap: Map<string, RacaOption>
  isExpanded: boolean
  isDragging: boolean
  canTransfer: boolean
  matchedCalfIds: string[]
  matchedByCalf: boolean
  onToggleExpand: (animalId: string) => void
  onDragStart: (
    e: React.DragEvent<HTMLDivElement>,
    group: PastureCardGroup,
    side: ColumnSide
  ) => void
  onDragEnd: () => void
  onQuickTransfer: (group: PastureCardGroup, side: ColumnSide) => void
  onBlockedCalfAttempt: (
    calfCode: string,
    motherOperationalId: string | null
  ) => void
}

export const CompactAnimalCard = memo(function CompactAnimalCard({
  group,
  side,
  racaMap,
  isExpanded,
  isDragging,
  canTransfer,
  matchedCalfIds,
  matchedByCalf,
  onToggleExpand,
  onDragStart,
  onDragEnd,
  onQuickTransfer,
  onBlockedCalfAttempt,
}: CompactAnimalCardProps) {
  const { animal, crias } = group
  const isMatriz = animal.categoria === 'MATRIZ'
  const isSolteiro = animal.categoria === 'SOLTEIRO'
  const hasCalves = isMatriz && crias.length > 0
  const draggableEnabled = group.isDraggable && canTransfer

  const matchedCalfSet =
    matchedCalfIds.length > 0 ? new Set(matchedCalfIds) : null

  // Faixa lateral discreta por categoria (nunca única forma de diferenciação — há badges e rótulos textuais)
  const accentStripColor = isMatriz
    ? hasCalves
      ? 'var(--accent-primary)'
      : 'var(--status-success)'
    : isSolteiro
      ? 'var(--brasa-verde-pinho)'
      : 'var(--status-warning)'

  const directionArrow =
    side === 'left' ? (
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    ) : (
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
    )

  const directionLabel =
    side === 'left'
      ? `Mover ${isMatriz ? `Matriz ${group.operationalId}` : group.operationalId} para o pasto de destino`
      : `Mover ${isMatriz ? `Matriz ${group.operationalId}` : group.operationalId} para o pasto de origem`

  return (
    <div
      data-testid={`animal-card-${group.operationalId}`}
      data-animal-id={animal.id}
      data-categoria={animal.categoria}
      draggable={draggableEnabled}
      onDragStart={(e) => {
        if (!group.isDraggable) {
          e.preventDefault()
          onBlockedCalfAttempt(
            formatAnimalCode(animal),
            group.maeNumero != null ? String(group.maeNumero) : group.maeShortId
          )
          return
        }
        if (!canTransfer) {
          e.preventDefault()
          return
        }
        onDragStart(e, group, side)
      }}
      onDragEnd={onDragEnd}
      className={`group relative overflow-hidden rounded-[12px] border transition-all select-none ${
        isDragging
          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] opacity-55 shadow-md ring-2 ring-[var(--accent-ring)]'
          : draggableEnabled
            ? 'cursor-grab border-[rgba(30,74,61,0.14)] bg-[var(--surface-card-pure)] hover:border-[rgba(30,74,61,0.34)] hover:shadow-sm active:cursor-grabbing'
            : 'border-[rgba(30,74,61,0.12)] bg-[var(--surface-card-pure)] opacity-90'
      }`}
    >
      {/* Indicador lateral discreto de categoria */}
      <span
        aria-hidden="true"
        className="absolute top-0 bottom-0 left-0 w-[3px]"
        style={{ background: accentStripColor }}
      />

      {/* Corpo compacto de 2 linhas (alta densidade visual) */}
      <div className="flex items-center gap-2 py-1.5 pr-2 pl-2.5">
        {/* Alça discreta de arraste */}
        <span
          aria-hidden="true"
          className={`flex shrink-0 items-center ${
            draggableEnabled
              ? 'text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)]'
              : 'text-[rgba(100,127,118,0.45)]'
          }`}
          title={
            group.isOrphanCalf
              ? 'Cria ao pé não pode ser movida isoladamente'
              : draggableEnabled
                ? 'Arraste para movimentar'
                : 'Selecione dois pastos diferentes para arrastar'
          }
        >
          {group.isOrphanCalf ? (
            <Lock className="h-3.5 w-3.5 text-[var(--accent-hover)]" />
          ) : (
            <GripVertical className="h-3.5 w-3.5" />
          )}
        </span>

        {/* Conteúdo principal em 2 linhas compactas */}
        <div className="min-w-0 flex-1">
          {/* Linha 1: Identificação operacional + Raça */}
          <div className="flex items-center justify-between gap-2 leading-tight">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="font-mono-meta truncate text-[13.5px] font-bold text-[var(--ink-primary)]">
                {group.operationalId}
              </span>
              {matchedByCalf && (
                <span className="rounded-full bg-[var(--tile-peach)] px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--accent-hover)]">
                  Cria encontrada
                </span>
              )}
            </div>
            <span className="shrink-0 truncate text-[11.5px] font-semibold text-[var(--ink-secondary)]">
              {group.racaNome}
            </span>
          </div>

          {/* Linha 2: Categoria · Sexo · Crias ao pé */}
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] leading-tight">
            {isMatriz ? (
              <>
                <span className="inline-flex items-center rounded-full bg-[var(--tile-mint)] px-1.5 py-[1px] text-[10.5px] font-bold text-[var(--status-success)]">
                  Matriz
                </span>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="text-[var(--ink-secondary)]">Fêmea</span>
                <span className="text-[var(--ink-muted)]">·</span>
                {hasCalves ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleExpand(animal.id)
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    aria-expanded={isExpanded}
                    aria-label={`${formatCalvesSummaryLabel(crias.length)} vinculada(s) à matriz ${group.operationalId}. Clique para ${isExpanded ? 'ocultar' : 'expandir'} detalhes.`}
                    className="inline-flex cursor-pointer items-center gap-0.5 rounded-full bg-[var(--tile-peach)] px-1.5 py-[1px] text-[10.5px] font-bold text-[var(--accent-hover)] transition hover:bg-[var(--accent-soft)]"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{formatCalvesSummaryLabel(crias.length)}</span>
                  </button>
                ) : (
                  <span className="text-[var(--ink-muted)]">Sem cria</span>
                )}
              </>
            ) : isSolteiro ? (
              <>
                <span className="inline-flex items-center rounded-full bg-[var(--tile-sky)] px-1.5 py-[1px] text-[10.5px] font-bold text-[var(--ink-primary)]">
                  Solteiro
                </span>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="font-medium text-[var(--ink-secondary)]">
                  {formatSexoLabel(animal.sexo)}
                </span>
                {group.maeNumero != null && (
                  <>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <span className="font-mono-meta text-[10.5px] text-[var(--ink-muted)]">
                      Mãe {group.maeNumero}
                    </span>
                  </>
                )}
              </>
            ) : (
              <>
                <span className="inline-flex items-center rounded-full bg-[var(--tile-butter)] px-1.5 py-[1px] text-[10.5px] font-bold text-[var(--accent-hover)]">
                  Cria ao pé
                </span>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="text-[var(--ink-secondary)]">
                  {formatSexoLabel(animal.sexo)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onBlockedCalfAttempt(
                      formatAnimalCode(animal),
                      group.maeNumero != null
                        ? String(group.maeNumero)
                        : group.maeShortId
                    )
                  }}
                  className="ml-auto cursor-pointer text-[10px] font-semibold text-[var(--accent-hover)] underline"
                >
                  Move com a mãe
                </button>
              </>
            )}
          </div>
        </div>

        {/* Alternativa acessível por teclado / clique / toque ao Drag and Drop */}
        {group.isDraggable && (
          <button
            type="button"
            disabled={!canTransfer}
            onClick={(e) => {
              e.stopPropagation()
              onQuickTransfer(group, side)
            }}
            onMouseDown={(e) => e.stopPropagation()}
            aria-label={directionLabel}
            title={
              canTransfer
                ? directionLabel
                : 'Selecione dois pastos ativos e diferentes para movimentar'
            }
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,74,61,0.14)] bg-[var(--surface-card)] text-[var(--ink-primary)] transition hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white focus:border-[var(--accent-primary)] focus:bg-[var(--accent-primary)] focus:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            {directionArrow}
          </button>
        )}
      </div>

      {/* Expansão discreta das crias ao pé vinculadas à matriz */}
      {hasCalves && isExpanded && (
        <div
          className="border-t border-[rgba(30,74,61,0.1)] bg-[var(--tile-sand)] px-2.5 py-1.5"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <p className="font-mono-meta mb-1 text-[10px] font-semibold tracking-[0.04em] text-[var(--ink-secondary)] uppercase">
            Crias ao pé acompanhantes (movem junto à matriz {group.operationalId})
          </p>
          <ul className="space-y-1">
            {crias.map((cria) => {
              const criaRaca = racaMap.get(cria.raca_id)?.nome ?? '—'
              const isMatched = matchedCalfSet?.has(cria.id) ?? false
              const criaCode = formatAnimalCode(cria)
              return (
                <li
                  key={cria.id}
                  data-testid={`calf-row-${criaCode}`}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation()
                    e.preventDefault()
                    onBlockedCalfAttempt(criaCode, group.operationalId)
                  }}
                  className={`flex items-center justify-between gap-2 rounded-[8px] px-2 py-1 text-[11px] ${
                    isMatched
                      ? 'border border-[rgba(240,122,46,0.45)] bg-[var(--tile-peach)]'
                      : 'bg-[var(--surface-card-pure)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-mono-meta font-bold text-[var(--ink-primary)]">
                      {criaCode}
                    </span>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <span className="text-[var(--ink-secondary)]">
                      {formatSexoLabel(cria.sexo)}
                    </span>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <span className="truncate text-[var(--ink-secondary)]">
                      {criaRaca}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onBlockedCalfAttempt(criaCode, group.operationalId)
                    }}
                    title="Crias ao pé não podem ser movidas individualmente. Movimente a matriz."
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[var(--tile-butter)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-hover)] transition hover:bg-[var(--accent-soft)]"
                  >
                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>Com a mãe</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
})
