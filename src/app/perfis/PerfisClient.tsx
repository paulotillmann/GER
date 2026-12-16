'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Edit3,
  Lock,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Tables } from '@/types/database.types'

type PerfilRow = Tables<'perfis'>
type PerfilTelaRow = Tables<'perfil_telas'>
type TelaRow = Tables<'telas'>

interface PerfisClientProps {
  initialPerfis: PerfilRow[]
  initialPerfilTelas: PerfilTelaRow[]
  configurableScreens: TelaRow[]
  userLinks: { id: string; perfil_id: string | null }[]
}

type ModalState =
  | { kind: 'criar' }
  | { kind: 'editar'; perfil: PerfilRow }
  | { kind: 'excluir'; perfil: PerfilRow }
  | null

export function PerfisClient({
  initialPerfis,
  initialPerfilTelas,
  configurableScreens,
  userLinks,
}: PerfisClientProps) {
  const router = useRouter()
  const [perfis, setPerfis] = useState<PerfilRow[]>(initialPerfis)
  const [perfilTelas, setPerfilTelas] =
    useState<PerfilTelaRow[]>(initialPerfilTelas)
  const [links, setLinks] = useState(userLinks)
  const [modal, setModal] = useState<ModalState>(null)
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [selectedScreens, setSelectedScreens] = useState<string[]>(['INICIO'])
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)

  const screenMap = useMemo(() => {
    const map = new Map<string, TelaRow>()
    for (const t of configurableScreens) {
      map.set(t.codigo, t)
    }
    return map
  }, [configurableScreens])

  const userCountByPerfil = useMemo(() => {
    const map = new Map<string, number>()
    for (const u of links) {
      if (!u.perfil_id) continue
      map.set(u.perfil_id, (map.get(u.perfil_id) ?? 0) + 1)
    }
    return map
  }, [links])

  const screensByPerfil = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const pt of perfilTelas) {
      const list = map.get(pt.perfil_id) ?? []
      list.push(pt.tela_codigo)
      map.set(pt.perfil_id, list)
    }
    return map
  }, [perfilTelas])

  async function reloadPerfis() {
    const supabase = createClient()
    const [pRes, ptRes, uRes] = await Promise.all([
      supabase
        .from('perfis')
        .select('*')
        .order('is_admin', { ascending: false })
        .order('nome', { ascending: true }),
      supabase.from('perfil_telas').select('*'),
      supabase.from('usuarios').select('id, perfil_id'),
    ])

    if (pRes.error) {
      if (pRes.error.code === '42501') {
        router.push('/acesso-negado')
        router.refresh()
        return
      }
      setErrorMsg(pRes.error.message)
      return
    }

    setPerfis(pRes.data ?? [])
    if (!ptRes.error && ptRes.data) setPerfilTelas(ptRes.data)
    if (!uRes.error && uRes.data) setLinks(uRes.data)
    router.refresh()
  }

  function openCreateModal() {
    setNome('')
    setDescricao('')
    setSelectedScreens(
      configurableScreens.some((s) => s.codigo === 'INICIO') ? ['INICIO'] : []
    )
    setModalError(null)
    setModal({ kind: 'criar' })
  }

  function openEditModal(perfil: PerfilRow) {
    setNome(perfil.nome)
    setDescricao(perfil.descricao ?? '')
    setSelectedScreens(screensByPerfil.get(perfil.id) ?? [])
    setModalError(null)
    setModal({ kind: 'editar', perfil })
  }

  function toggleScreen(codigo: string) {
    setSelectedScreens((prev) =>
      prev.includes(codigo)
        ? prev.filter((item) => item !== codigo)
        : [...prev, codigo]
    )
  }

  async function handleSaveOrDelete() {
    if (!modal || submitting) return
    setModalError(null)
    setErrorMsg(null)
    setFeedback(null)
    setSubmitting(true)

    try {
      const supabase = createClient()

      if (modal.kind === 'criar' || modal.kind === 'editar') {
        const trimmedName = nome.trim()
        if (trimmedName.length < 2 || trimmedName.length > 80) {
          setModalError('O nome do perfil deve ter entre 2 e 80 caracteres.')
          return
        }

        const { error } = await supabase.rpc('ger_salvar_perfil', {
          p_perfil_id:
            modal.kind === 'editar'
              ? modal.perfil.id
              : (null as unknown as string),
          p_nome: trimmedName,
          p_descricao: descricao.trim(),
          p_telas_codigos: selectedScreens,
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

        setFeedback(
          modal.kind === 'criar'
            ? `Perfil "${trimmedName}" criado com sucesso.`
            : `Perfil "${trimmedName}" atualizado com sucesso.`
        )
      } else if (modal.kind === 'excluir') {
        const { error } = await supabase.rpc('ger_excluir_perfil', {
          p_perfil_id: modal.perfil.id,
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

        setFeedback(`Perfil "${modal.perfil.nome}" removido com sucesso.`)
      }

      setModal(null)
      await reloadPerfis()
    } catch {
      setModalError('Falha ao salvar alteração de perfil.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner da Tela */}
      <section className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">AUTORIZAÇÃO POR TELA · SPEC-01</p>
          <h1 className="font-display text-[34px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Perfis e Permissões
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Gerencie perfis personalizados e defina exclusivamente quais telas
            implementadas cada perfil pode acessar.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="btn-primary inline-flex h-10 cursor-pointer items-center gap-2 px-5"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo perfil</span>
        </button>
      </section>

      {/* 3 KPIs (.ikpi) */}
      <section className="grid grid-cols-3 gap-4">
        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sand)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">PERFIS CADASTRADOS</span>
            <Shield className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {perfis.length}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Inclui 1 perfil Administrador protegido
          </span>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sky)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">TELAS CONFIGURÁVEIS</span>
            <Lock className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {configurableScreens.length}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Módulos futuros permanecem ocultos até sua SPEC
          </span>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-mint)' }}
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow">VÍNCULOS ATIVOS</span>
            <Users
              className="h-4 w-4"
              style={{ color: 'var(--status-success)' }}
            />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            {links.filter((l) => Boolean(l.perfil_id)).length}
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Usuários vinculados a perfis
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
            className="btn-ghost px-2 py-1 text-xs"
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
            className="btn-ghost px-2 py-1 text-xs"
            aria-label="Fechar erro"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Lista de Perfis em Bento Cards */}
      <section className="bento-card space-y-3 px-5 py-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="eyebrow">CATÁLOGO DE PERFIS</p>
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Perfis configurados no GER
            </h2>
          </div>
          <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
            PERMISSÕES EXCLUSIVAMENTE POR TELA
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {perfis.map((p) => {
            const linkedCount = userCountByPerfil.get(p.id) ?? 0
            const codes = screensByPerfil.get(p.id) ?? []

            return (
              <article
                key={p.id}
                className="flex flex-col justify-between gap-2.5 rounded-[18px] border border-[rgba(30,74,61,0.1)] px-4 py-3"
                style={{
                  background: p.protegido
                    ? 'var(--tile-mint)'
                    : 'var(--surface-card-pure)',
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {p.is_admin ? (
                        <ShieldCheck
                          className="h-5 w-5 shrink-0"
                          style={{ color: 'var(--accent-primary)' }}
                        />
                      ) : (
                        <Shield className="h-5 w-5 shrink-0 text-[var(--ink-primary)]" />
                      )}
                      <div>
                        <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                          {p.nome}
                        </h3>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          {p.descricao || 'Sem descrição informada.'}
                        </p>
                      </div>
                    </div>

                    {p.protegido && (
                      <span
                        className="status-pill shrink-0"
                        style={{
                          background: 'var(--brasa-verde-pinho)',
                          color: 'var(--brasa-areia-fina)',
                        }}
                      >
                        PROTEGIDO
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                    <span className="eyebrow block text-[10.5px]">
                      TELAS AUTORIZADAS
                    </span>
                    {p.is_admin ? (
                      <span className="font-mono-meta inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                        Acesso integral a todas as telas implementadas
                      </span>
                    ) : codes.length === 0 ? (
                      <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
                        Nenhuma tela atribuída (acesso operacional bloqueado)
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {codes.map((cod) => {
                          const screen = screenMap.get(cod)
                          return (
                            <span
                              key={cod}
                              className="font-mono-meta rounded-full bg-[var(--tile-sand)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)]"
                            >
                              {screen?.nome ?? cod} ({screen?.rota ?? cod})
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                  <span className="font-mono-meta text-xs text-[var(--ink-secondary)]">
                    {linkedCount} usuário(s) vinculado(s)
                  </span>

                  {p.protegido || p.is_admin ? (
                    <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
                      Imutável
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModalError(null)
                          setModal({ kind: 'excluir', perfil: p })
                        }}
                        disabled={linkedCount > 0}
                        title={
                          linkedCount > 0
                            ? 'Não é permitido excluir perfil em uso por usuários'
                            : 'Excluir perfil'
                        }
                        className="btn-ghost inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)] hover:text-[var(--status-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Excluir</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* Modal Criar / Editar / Excluir Perfil */}
      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-perfil-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-6"
        >
          <div className="bento-card flex max-h-[calc(100vh-2rem)] w-full max-w-[540px] flex-col gap-3 overflow-hidden px-5 py-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">GESTÃO DE PERFIS</p>
                <h2
                  id="modal-perfil-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {modal.kind === 'criar' && 'Novo perfil de acesso'}
                  {modal.kind === 'editar' &&
                    `Editar perfil: ${modal.perfil.nome}`}
                  {modal.kind === 'excluir' &&
                    `Excluir perfil: ${modal.perfil.nome}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rbtn h-9 w-9 cursor-pointer"
                aria-label="Fechar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] p-3.5 text-sm font-medium text-[var(--status-danger)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {modal.kind === 'excluir' ? (
                <p className="rounded-[14px] bg-[var(--tile-blush)] p-4 text-sm leading-relaxed text-[var(--ink-primary)]">
                  Confirma a exclusão do perfil{' '}
                  <strong>{modal.perfil.nome}</strong>? Perfis vinculados a
                  qualquer usuário (ativo, pendente ou bloqueado) são protegidos
                  contra exclusão.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="perfil-nome"
                      className="block text-[13.5px] font-semibold text-[var(--ink-primary)]"
                    >
                      Nome do perfil
                    </label>
                    <input
                      id="perfil-nome"
                      type="text"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="Ex.: Operador de Campo"
                      disabled={submitting}
                      className="input-well"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="perfil-descricao"
                      className="block text-[13.5px] font-semibold text-[var(--ink-primary)]"
                    >
                      Descrição (opcional)
                    </label>
                    <input
                      id="perfil-descricao"
                      type="text"
                      value={descricao}
                      onChange={(e) => setDescricao(e.target.value)}
                      placeholder="Finalidade operacional do perfil"
                      disabled={submitting}
                      className="input-well"
                    />
                  </div>

                  <div className="space-y-2">
                    <span className="block text-[13.5px] font-semibold text-[var(--ink-primary)]">
                      Telas autorizadas (sem permissões por operação)
                    </span>
                    <div className="max-h-[240px] space-y-2 overflow-y-auto rounded-[16px] bg-[var(--tile-sand)] p-3">
                      {configurableScreens.map((screen) => {
                        const checked = selectedScreens.includes(screen.codigo)
                        return (
                          <button
                            key={screen.codigo}
                            type="button"
                            onClick={() => toggleScreen(screen.codigo)}
                            aria-pressed={checked}
                            className="flex w-full cursor-pointer items-center justify-between rounded-[12px] border px-3.5 py-2.5 text-left transition"
                            style={{
                              background: checked
                                ? 'var(--brasa-verde-pinho)'
                                : 'var(--surface-card-pure)',
                              color: checked
                                ? 'var(--brasa-areia-fina)'
                                : 'var(--ink-primary)',
                              borderColor: checked
                                ? 'var(--brasa-verde-pinho)'
                                : 'rgba(30, 74, 61, 0.14)',
                            }}
                          >
                            <div>
                              <p className="text-sm font-semibold">
                                {screen.nome}
                              </p>
                              <p className="font-mono-meta text-xs opacity-75">
                                {screen.rota} · {screen.codigo}
                              </p>
                            </div>
                            <span
                              className="flex h-6 w-6 items-center justify-center rounded-full"
                              style={{
                                background: checked
                                  ? 'var(--accent-primary)'
                                  : 'var(--surface-subtle)',
                                color: checked ? '#FFFFFF' : 'var(--ink-muted)',
                              }}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={submitting}
                className="btn-ghost h-10 cursor-pointer px-4"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveOrDelete}
                disabled={submitting}
                className={`${
                  modal.kind === 'excluir' ? 'btn-danger' : 'btn-primary'
                } inline-flex h-10 cursor-pointer items-center gap-2 px-5`}
              >
                {submitting
                  ? 'Salvando...'
                  : modal.kind === 'excluir'
                    ? 'Confirmar exclusão'
                    : 'Salvar perfil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
