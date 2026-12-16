'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Power,
  RefreshCw,
  Search,
  Syringe,
  Tag,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  formatDateTimePtBr,
  mapCadastroError,
  normalizeCatalogText,
  validateCatalogField,
} from '@/lib/cadastros/validation'

export interface CatalogoSimplesItem {
  id: string
  nome: string
  ativo: boolean
  created_at: string
  updated_at: string
}

interface CatalogoSimplesClientProps {
  entity: 'raca' | 'vacina'
  initialItems: CatalogoSimplesItem[]
}

type StatusFilter = 'TODOS' | 'ATIVO' | 'INATIVO'
type SortField = 'nome' | 'ativo' | 'updated_at'
type SortDirection = 'asc' | 'desc'

type ModalState =
  | { kind: 'criar' }
  | { kind: 'editar'; item: CatalogoSimplesItem }
  | { kind: 'status'; item: CatalogoSimplesItem; targetAtivo: boolean }
  | null

const PAGE_SIZE = 10

const ENTITY_CONFIG = {
  raca: {
    table: 'racas' as const,
    saveRpc: 'ger_salvar_raca' as const,
    statusRpc: 'ger_alterar_status_raca' as const,
    eyebrow: 'CADASTROS BÁSICOS · SPEC-02',
    title: 'Cadastro de Raças',
    subtitle:
      'Mantenha o catálogo padronizado de raças bovinas para utilização nos registros e consultas do rebanho.',
    singular: 'raça',
    singularCap: 'Raça',
    plural: 'raças',
    pluralCap: 'Raças',
    newButton: 'Nova raça',
    inputLabel: 'Nome da raça',
    inputPlaceholder: 'Ex.: Nelore, Angus, Guzerá...',
    searchPlaceholder: 'Buscar raça por nome...',
    emptyTitle: 'Nenhuma raça cadastrada',
    emptySubtitle:
      'Cadastre a primeira raça para disponibilizá-la nos registros futuros do rebanho.',
    selectorNote: 'Disponíveis em seletores futuros',
  },
  vacina: {
    table: 'vacinas' as const,
    saveRpc: 'ger_salvar_vacina' as const,
    statusRpc: 'ger_alterar_status_vacina' as const,
    eyebrow: 'CADASTROS BÁSICOS · SPEC-02',
    title: 'Cadastro de Vacinas',
    subtitle:
      'Gerencie o catálogo de vacinas sanitárias utilizado no controle e histórico de vacinação individual.',
    singular: 'vacina',
    singularCap: 'Vacina',
    plural: 'vacinas',
    pluralCap: 'Vacinas',
    newButton: 'Nova vacina',
    inputLabel: 'Nome da vacina',
    inputPlaceholder: 'Ex.: Febre Aftosa, Brucelose B19...',
    searchPlaceholder: 'Buscar vacina por nome...',
    emptyTitle: 'Nenhuma vacina cadastrada',
    emptySubtitle:
      'Cadastre a primeira vacina para preparação do histórico sanitário do rebanho.',
    selectorNote: 'Disponíveis em seletores futuros',
  },
} as const

export function CatalogoSimplesClient({
  entity,
  initialItems,
}: CatalogoSimplesClientProps) {
  const cfg = ENTITY_CONFIG[entity]
  const EntityIcon = entity === 'raca' ? Tag : Syringe
  const router = useRouter()

  const [items, setItems] = useState<CatalogoSimplesItem[]>(initialItems)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('TODOS')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('nome')
  const [sortDir, setSortDir] = useState<SortDirection>('asc')
  const [page, setPage] = useState(1)

  const [modal, setModal] = useState<ModalState>(null)
  const [nome, setNome] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)

  const counts = useMemo(() => {
    const ativos = items.filter((item) => item.ativo).length
    return {
      total: items.length,
      ativos,
      inativos: items.length - ativos,
    }
  }, [items])

  const filteredAndSorted = useMemo(() => {
    const q = normalizeCatalogText(search).toLowerCase()
    const filtered = items.filter((item) => {
      if (statusFilter === 'ATIVO' && !item.ativo) return false
      if (statusFilter === 'INATIVO' && item.ativo) return false
      if (!q) return true
      return item.nome.toLowerCase().includes(q)
    })

    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortField === 'nome') {
        cmp = a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' })
      } else if (sortField === 'ativo') {
        cmp = Number(b.ativo) - Number(a.ativo)
        if (cmp === 0) {
          cmp = a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' })
        }
      } else {
        cmp =
          new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [items, statusFilter, search, sortField, sortDir])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSorted.length / PAGE_SIZE)
  )
  const safePage = Math.min(page, totalPages)
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredAndSorted.slice(start, start + PAGE_SIZE)
  }, [filteredAndSorted, safePage])

  function handleStatusFilterChange(next: StatusFilter) {
    setStatusFilter(next)
    setPage(1)
  }

  function handleSearchChange(value: string) {
    setSearch(value)
    setPage(1)
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir(field === 'updated_at' ? 'desc' : 'asc')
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

  async function reloadItems() {
    setRefreshing(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from(cfg.table)
        .select('id, nome, ativo, created_at, updated_at')
        .order('nome', { ascending: true })

      if (error) {
        if (error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setErrorMsg(
          mapCadastroError(
            error,
            `Não foi possível atualizar a listagem de ${cfg.plural}.`
          )
        )
        return
      }

      setItems(data ?? [])
      router.refresh()
    } catch {
      setErrorMsg(
        `Falha de comunicação ao consultar o cadastro de ${cfg.plural}.`
      )
    } finally {
      setRefreshing(false)
    }
  }

  function openCreateModal() {
    setNome('')
    setModalError(null)
    setModal({ kind: 'criar' })
  }

  function openEditModal(item: CatalogoSimplesItem) {
    setNome(item.nome)
    setModalError(null)
    setModal({ kind: 'editar', item })
  }

  function openStatusModal(item: CatalogoSimplesItem, targetAtivo: boolean) {
    setModalError(null)
    setModal({ kind: 'status', item, targetAtivo })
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

      if (modal.kind === 'criar' || modal.kind === 'editar') {
        const nameErr = validateCatalogField(nome, `o nome da ${cfg.singular}`)
        if (nameErr) {
          setModalError(nameErr)
          return
        }

        const normalizedName = normalizeCatalogText(nome)
        const { error } = await supabase.rpc(cfg.saveRpc, {
          p_id:
            modal.kind === 'editar'
              ? modal.item.id
              : (null as unknown as string),
          p_nome: normalizedName,
        })

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapCadastroError(
              error,
              `Não foi possível salvar a ${cfg.singular}.`
            )
          )
          return
        }

        setFeedback(
          modal.kind === 'criar'
            ? `${cfg.singularCap} "${normalizedName}" cadastrada com sucesso.`
            : `${cfg.singularCap} "${normalizedName}" atualizada com sucesso.`
        )
      } else {
        const { error } = await supabase.rpc(cfg.statusRpc, {
          p_id: modal.item.id,
          p_ativo: modal.targetAtivo,
        })

        if (error) {
          if (error.code === '42501') {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            mapCadastroError(
              error,
              `Não foi possível alterar o status da ${cfg.singular}.`
            )
          )
          return
        }

        setFeedback(
          modal.targetAtivo
            ? `${cfg.singularCap} "${modal.item.nome}" reativada com sucesso.`
            : `${cfg.singularCap} "${modal.item.nome}" inativada com preservação de histórico.`
        )
      }

      setModal(null)
      await reloadItems()
    } catch {
      setModalError(
        `Falha de comunicação ao processar a operação de ${cfg.singular}.`
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner da Tela (Tendra Desktop) */}
      <section className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">{cfg.eyebrow}</p>
          <h1 className="font-display text-[34px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            {cfg.title}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {cfg.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={reloadItems}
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
            <span>{cfg.newButton}</span>
          </button>
        </div>
      </section>

      {/* 3 KPIs Clicáveis (.ikpi) */}
      <section className="grid grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => handleStatusFilterChange('TODOS')}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
          style={{
            background: 'var(--tile-sand)',
            borderColor:
              statusFilter === 'TODOS'
                ? 'var(--brasa-verde-pinho)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">TOTAL CADASTRADO</span>
            <EntityIcon className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {counts.total}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Registros no catálogo de {cfg.plural}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleStatusFilterChange('ATIVO')}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
          style={{
            background: 'var(--tile-mint)',
            borderColor:
              statusFilter === 'ATIVO'
                ? 'var(--status-success)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">ATIVOS</span>
            <CheckCircle2
              className="h-4 w-4"
              style={{ color: 'var(--status-success)' }}
            />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {counts.ativos}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            {cfg.selectorNote}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleStatusFilterChange('INATIVO')}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
          style={{
            background: 'var(--tile-butter)',
            borderColor:
              statusFilter === 'INATIVO'
                ? 'var(--accent-primary)'
                : 'rgba(30, 74, 61, 0.08)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">INATIVOS</span>
            <Power
              className="h-4 w-4"
              style={{ color: 'var(--accent-hover)' }}
            />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {counts.inativos}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Preservados para histórico e rastreabilidade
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
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {(
              [
                ['TODOS', `Todos (${counts.total})`],
                ['ATIVO', `Ativos (${counts.ativos})`],
                ['INATIVO', `Inativos (${counts.inativos})`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={statusFilter === value}
                onClick={() => handleStatusFilterChange(value)}
                className="chip-btn cursor-pointer px-3.5 py-1.5 whitespace-nowrap"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={cfg.searchPlaceholder}
              aria-label={`Buscar ${cfg.plural}`}
              className="input-well h-10 pl-10 text-sm"
            />
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-5 text-center">
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              {cfg.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              {cfg.emptySubtitle}
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="btn-primary mt-4 inline-flex h-10 cursor-pointer items-center gap-2 px-5"
            >
              <Plus className="h-4 w-4" />
              <span>{cfg.newButton}</span>
            </button>
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-5 text-center">
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              Nenhum registro encontrado
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Ajuste o filtro de status ou o termo pesquisado.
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
                        onClick={() => toggleSort('nome')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>{cfg.singularCap}</span>
                        {renderSortIcon('nome')}
                      </button>
                    </th>
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('ativo')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Status</span>
                        {renderSortIcon('ativo')}
                      </button>
                    </th>
                    <th className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('updated_at')}
                        className="eyebrow inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--ink-primary)]"
                      >
                        <span>Atualizado em</span>
                        {renderSortIcon('updated_at')}
                      </button>
                    </th>
                    <th className="eyebrow py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {paginatedItems.map((item) => (
                    <tr
                      key={item.id}
                      className="transition hover:bg-[rgba(230,221,208,0.28)]"
                    >
                      <td className="py-3.5 pr-4">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {item.nome}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <span
                          className="status-pill"
                          style={
                            item.ativo
                              ? {
                                  background: 'var(--tile-mint)',
                                  color: 'var(--status-success)',
                                }
                              : {
                                  background: 'var(--tile-butter)',
                                  color: 'var(--accent-hover)',
                                }
                          }
                        >
                          {item.ativo ? 'ATIVO' : 'INATIVO'}
                        </span>
                      </td>
                      <td className="font-mono-meta py-3.5 pr-4 text-xs whitespace-nowrap text-[var(--ink-muted)]">
                        {formatDateTimePtBr(item.updated_at)}
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Editar</span>
                          </button>

                          {item.ativo ? (
                            <button
                              type="button"
                              onClick={() => openStatusModal(item, false)}
                              className="btn-ghost inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)] hover:text-[var(--status-danger)]"
                            >
                              <Power className="h-3.5 w-3.5" />
                              <span>Inativar</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openStatusModal(item, true)}
                              className="btn-pine inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                            >
                              <Power className="h-3.5 w-3.5" />
                              <span>Reativar</span>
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
                {filteredAndSorted.length} registro(s)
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

      {/* Modal Brasa */}
      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-catalogo-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-6"
        >
          <div className="bento-card max-h-[calc(100vh-3rem)] w-full max-w-[480px] space-y-4 overflow-y-auto px-6 py-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">{cfg.eyebrow}</p>
                <h2
                  id="modal-catalogo-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {modal.kind === 'criar' && cfg.newButton}
                  {modal.kind === 'editar' && `Editar ${cfg.singular}`}
                  {modal.kind === 'status' &&
                    (modal.targetAtivo
                      ? `Reativar ${cfg.singular}`
                      : `Inativar ${cfg.singular}`)}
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

            {modalError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] p-3.5 text-sm font-medium text-[var(--status-danger)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {modal.kind === 'status' ? (
              <div
                className="space-y-2 rounded-[14px] p-4 text-sm leading-relaxed text-[var(--ink-primary)]"
                style={{
                  background: modal.targetAtivo
                    ? 'var(--tile-mint)'
                    : 'var(--tile-butter)',
                }}
              >
                {modal.targetAtivo ? (
                  <p>
                    Confirma a reativação de <strong>{modal.item.nome}</strong>?
                    O registro voltará a ficar disponível nos seletores de novos
                    lançamentos.
                  </p>
                ) : (
                  <p>
                    Confirma a inativação controlada de{' '}
                    <strong>{modal.item.nome}</strong>? O registro não será
                    excluído e todas as referências e históricos existentes
                    permanecerão preservados.
                  </p>
                )}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleConfirmModal()
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="catalogo-nome"
                    className="block text-[13.5px] font-semibold text-[var(--ink-primary)]"
                  >
                    {cfg.inputLabel}
                  </label>
                  <input
                    id="catalogo-nome"
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder={cfg.inputPlaceholder}
                    maxLength={120}
                    disabled={submitting}
                    autoFocus
                    className="input-well"
                  />
                </div>
              </form>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="btn-ghost h-10 cursor-pointer px-4"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmModal}
                disabled={submitting}
                className={`${
                  modal.kind === 'status' && !modal.targetAtivo
                    ? 'btn-danger'
                    : 'btn-primary'
                } inline-flex h-10 cursor-pointer items-center gap-2 px-5`}
              >
                {submitting
                  ? 'Salvando...'
                  : modal.kind === 'status'
                    ? modal.targetAtivo
                      ? 'Confirmar reativação'
                      : 'Confirmar inativação'
                    : `Salvar ${cfg.singular}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
