'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  ColumnSide,
  FilteredPastureCardGroup,
  PastureCardGroup,
  RacaOption,
} from '@/lib/movimentacoes/visual'
import {
  COMPACT_CARD_GAP,
  CompactAnimalCard,
  estimateCardHeight,
} from '@/components/movimentacoes/CompactAnimalCard'

interface VirtualizedAnimalListProps {
  items: FilteredPastureCardGroup[]
  side: ColumnSide
  racaMap: Map<string, RacaOption>
  expandedIds: Set<string>
  draggingAnimalId: string | null
  canTransfer: boolean
  onToggleExpand: (animalId: string) => void
  onDragStart: (
    e: React.DragEvent<HTMLDivElement>,
    group: PastureCardGroup,
    side: ColumnSide
  ) => void
  onDragEnd: () => void
  onQuickTransfer: (group: PastureCardGroup, side: ColumnSide) => void
  onBlockedCalfAttempt: (
    calfId: string,
    motherOperationalId: string | null
  ) => void
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
}

const OVERSCAN_COUNT = 8
const DEFAULT_VIEWPORT_HEIGHT = 440

/**
 * Lista virtualizada de alta densidade compatível com Drag and Drop nativo.
 * Suporta centenas ou milhares de cartões (5.000+) montando apenas a janela visível,
 * mantendo o cartão atualmente arrastado montado no DOM durante a rolagem.
 */
export function VirtualizedAnimalList({
  items,
  side,
  racaMap,
  expandedIds,
  draggingAnimalId,
  canTransfer,
  onToggleExpand,
  onDragStart,
  onDragEnd,
  onQuickTransfer,
  onBlockedCalfAttempt,
  scrollContainerRef,
}: VirtualizedAnimalListProps) {
  const [scrollTop, setScrollTop] = useState(0)
  const [viewportHeight, setViewportHeight] = useState(DEFAULT_VIEWPORT_HEIGHT)
  const rafRef = useRef<number | null>(null)

  // Observa altura real do contêiner de rolagem
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return

    const updateHeight = () => {
      const h = el.clientHeight
      if (h > 0) setViewportHeight(h)
    }

    updateHeight()

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateHeight)
      observer.observe(el)
      return () => observer.disconnect()
    }
    return undefined
  }, [scrollContainerRef])

  // Sincroniza scrollTop com requestAnimationFrame para 60fps suaves
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return

    const onScroll = () => {
      if (rafRef.current != null) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        setScrollTop(el.scrollTop)
      })
    }

    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [scrollContainerRef])

  // Pré-calcula offsets acumulados (prefix sums) para busca binária O(log N)
  const layout = useMemo(() => {
    const count = items.length
    const offsets = new Float64Array(count)
    const heights = new Float64Array(count)
    let cursor = 0

    for (let i = 0; i < count; i++) {
      const entry = items[i]
      const h = estimateCardHeight(entry.group, expandedIds.has(entry.group.id))
      offsets[i] = cursor
      heights[i] = h
      cursor += h + COMPACT_CARD_GAP
    }

    return {
      offsets,
      heights,
      totalHeight: count > 0 ? Math.max(0, cursor - COMPACT_CARD_GAP) : 0,
    }
  }, [items, expandedIds])

  const findStartIndex = useCallback(
    (targetY: number): number => {
      const n = items.length
      if (n === 0) return 0
      let lo = 0
      let hi = n - 1
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (layout.offsets[mid] + layout.heights[mid] < targetY) {
          lo = mid + 1
        } else {
          hi = mid
        }
      }
      return lo
    },
    [items.length, layout]
  )

  const visibleIndices = useMemo(() => {
    const n = items.length
    if (n === 0) return [] as number[]

    const rawStart = findStartIndex(scrollTop)
    const startIdx = Math.max(0, rawStart - OVERSCAN_COUNT)
    const maxY = scrollTop + viewportHeight

    let endIdx = rawStart
    while (endIdx < n && layout.offsets[endIdx] <= maxY) {
      endIdx++
    }
    endIdx = Math.min(n - 1, endIdx + OVERSCAN_COUNT)

    const indices: number[] = []
    let draggingIncluded = false
    for (let i = startIdx; i <= endIdx; i++) {
      indices.push(i)
      if (draggingAnimalId && items[i].group.id === draggingAnimalId) {
        draggingIncluded = true
      }
    }

    // Mantém o cartão atualmente arrastado montado no DOM mesmo se o usuário rolar para longe
    if (draggingAnimalId && !draggingIncluded) {
      const dragIdx = items.findIndex((it) => it.group.id === draggingAnimalId)
      if (dragIdx >= 0) {
        indices.push(dragIdx)
      }
    }

    return indices
  }, [items, scrollTop, viewportHeight, layout, findStartIndex, draggingAnimalId])

  return (
    <div
      data-testid={`virtualized-list-${side}`}
      data-total-cards={items.length}
      data-rendered-cards={visibleIndices.length}
      className="relative w-full"
      style={{ height: `${layout.totalHeight}px` }}
    >
      {visibleIndices.map((idx) => {
        const entry = items[idx]
        const top = layout.offsets[idx]
        const isExpanded = expandedIds.has(entry.group.id)
        const isDragging = draggingAnimalId === entry.group.id

        return (
          <div
            key={entry.group.id}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              transform: `translate3d(0, ${top}px, 0)`,
            }}
          >
            <CompactAnimalCard
              group={entry.group}
              side={side}
              racaMap={racaMap}
              isExpanded={isExpanded}
              isDragging={isDragging}
              canTransfer={canTransfer}
              matchedCalfIds={entry.matchedCalfIds}
              matchedByCalf={entry.matchedByCalf}
              onToggleExpand={onToggleExpand}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onQuickTransfer={onQuickTransfer}
              onBlockedCalfAttempt={onBlockedCalfAttempt}
            />
          </div>
        )
      })}
    </div>
  )
}
