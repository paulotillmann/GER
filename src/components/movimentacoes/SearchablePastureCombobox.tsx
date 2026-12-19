'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, MapPin, Search, X } from 'lucide-react'
import {
  formatPastureDisplayLabel,
  normalizeSearchText,
  type PastoOption,
} from '@/lib/movimentacoes/visual'

interface SearchablePastureComboboxProps {
  id: string
  label: string
  pastos: PastoOption[]
  selectedId: string
  oppositeSelectedId: string
  onSelect: (pastoId: string) => void
  placeholder?: string
  disabled?: boolean
}

export function SearchablePastureCombobox({
  id,
  label,
  pastos,
  selectedId,
  oppositeSelectedId,
  onSelect,
  placeholder = 'Selecione ou busque fazenda / pasto...',
  disabled = false,
}: SearchablePastureComboboxProps) {
  const listboxId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const selectedPasture = useMemo(
    () => pastos.find((p) => p.id === selectedId) ?? null,
    [pastos, selectedId]
  )

  const filteredPastos = useMemo(() => {
    const q = normalizeSearchText(query)
    if (!q) return pastos
    const tokens = q.split(' ').filter(Boolean)
    return pastos.filter((p) => {
      const hay = normalizeSearchText(
        `${p.fazenda} ${p.nome} ${p.ativo ? 'ativo' : 'inativo'}`
      )
      return tokens.every((tok) => hay.includes(tok))
    })
  }, [pastos, query])

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => {
      searchInputRef.current?.focus()
    }, 10)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [open])

  function handleSelectOption(pasto: PastoOption) {
    onSelect(pasto.id)
    setOpen(false)
    setQuery('')
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex(0)
        setOpen(true)
      }
      return
    }

    if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      setQuery('')
      return
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) =>
        filteredPastos.length === 0 ? 0 : (prev + 1) % filteredPastos.length
      )
      return
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) =>
        filteredPastos.length === 0
          ? 0
          : (prev - 1 + filteredPastos.length) % filteredPastos.length
      )
      return
    }

    if (e.key === 'Enter') {
      e.preventDefault()
      const candidate = filteredPastos[activeIndex]
      if (candidate) {
        handleSelectOption(candidate)
      }
    }
  }

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => {
          if (disabled) return
          setActiveIndex(0)
          setOpen((prev) => !prev)
        }}
        className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-[14px] border border-[rgba(30,74,61,0.18)] bg-[var(--surface-card-pure)] px-3 text-left text-sm font-semibold text-[var(--ink-primary)] transition hover:border-[rgba(30,74,61,0.34)] focus:border-[var(--accent-primary)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        style={
          open
            ? {
                borderColor: 'var(--accent-primary)',
                boxShadow: '0 0 0 3px var(--accent-ring)',
              }
            : undefined
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <MapPin
            className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <span className="truncate">
            {selectedPasture
              ? formatPastureDisplayLabel(selectedPasture)
              : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform ${
            open ? 'rotate-180 text-[var(--accent-primary)]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-[18px] border border-[rgba(30,74,61,0.14)] bg-[var(--surface-card-pure)]"
          style={{ boxShadow: 'var(--shadow-popover)' }}
        >
          {/* Campo de busca interna do combobox */}
          <div className="border-b border-[var(--border-subtle)] bg-[var(--surface-card)] p-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActiveIndex(0)
                }}
                placeholder="Filtrar por fazenda ou nome do pasto..."
                aria-label={`Pesquisar ${label}`}
                className="h-8 w-full rounded-[10px] border border-[rgba(30,74,61,0.16)] bg-white pr-7 pl-8 text-xs font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setActiveIndex(0)
                    searchInputRef.current?.focus()
                  }}
                  aria-label="Limpar busca de pasto"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Lista de opções */}
          <ul
            id={listboxId}
            role="listbox"
            aria-label={label}
            className="max-h-60 overflow-y-auto p-1.5"
          >
            {filteredPastos.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-[var(--ink-muted)]">
                Nenhum pasto encontrado para &ldquo;{query}&rdquo;.
              </li>
            ) : (
              filteredPastos.map((pasto, idx) => {
                const isSelected = pasto.id === selectedId
                const isOpposite = pasto.id === oppositeSelectedId
                const isHighlighted = idx === activeIndex
                return (
                  <li
                    key={pasto.id}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelectOption(pasto)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[12px] px-2.5 py-2 text-xs transition ${
                      isSelected
                        ? 'bg-[var(--brasa-verde-pinho)] text-[var(--ink-on-dark)]'
                        : isHighlighted
                          ? 'bg-[var(--tile-sand)] text-[var(--ink-primary)]'
                          : 'text-[var(--ink-primary)] hover:bg-[var(--tile-sand)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold">
                        {pasto.fazenda} — {pasto.nome}
                      </p>
                      <p
                        className={`font-mono-meta truncate text-[10.5px] ${
                          isSelected
                            ? 'text-[rgba(239,232,220,0.78)]'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {pasto.ativo
                          ? 'Pasto ativo elegível'
                          : 'Pasto inativo (somente saída)'}
                        {isOpposite ? ' · Selecionado na outra coluna' : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {isOpposite && !isSelected && (
                        <span className="rounded-full bg-[var(--tile-butter)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-hover)]">
                          Outra coluna
                        </span>
                      )}
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 text-[var(--accent-primary)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
