'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  History,
  KeyRound,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Database, Tables } from '@/types/database.types'

type AdminUserRow =
  Database['public']['Functions']['ger_listar_usuarios_admin']['Returns'][number]
type PerfilRow = Tables<'perfis'>
type AuditoriaRow = Tables<'auditoria_acesso'>

interface UsuariosClientProps {
  currentUserId: string
  initialUsers: AdminUserRow[]
  perfis: PerfilRow[]
  initialAudit: AuditoriaRow[]
}

type StatusFilter = 'TODOS' | 'PENDENTE' | 'ATIVO' | 'BLOQUEADO'
type ActiveTab = 'usuarios' | 'auditoria'
type ModalState =
  | { kind: 'aprovar'; user: AdminUserRow }
  | { kind: 'editar'; user: AdminUserRow }
  | { kind: 'bloquear'; user: AdminUserRow }
  | { kind: 'reativar'; user: AdminUserRow }
  | { kind: 'redefinir-senha'; user: AdminUserRow }
  | {
      kind: 'senha-temporaria'
      user: { id: string; nome: string; email: string; status: string }
      temporaryPassword: string
    }
  | null

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso))
}

function getStatusStyle(status: string) {
  switch (status) {
    case 'ATIVO':
      return {
        bg: 'var(--tile-mint)',
        color: 'var(--status-success)',
        label: 'ATIVO',
      }
    case 'BLOQUEADO':
      return {
        bg: 'var(--status-danger-soft)',
        color: 'var(--status-danger)',
        label: 'BLOQUEADO',
      }
    case 'PENDENTE':
    default:
      return {
        bg: 'var(--accent-soft)',
        color: 'var(--accent-hover)',
        label: 'PENDENTE',
      }
  }
}

function formatAuditTarget(
  log: AuditoriaRow,
  userNameMap: Map<string, string>
): string {
  if (log.alvo_usuario_id) {
    return (
      userNameMap.get(log.alvo_usuario_id) ?? log.alvo_usuario_id.slice(0, 8)
    )
  }
  if (log.alvo_perfil_id) {
    return `Perfil ${log.alvo_perfil_id.slice(0, 8)}`
  }
  if (
    log.detalhes &&
    typeof log.detalhes === 'object' &&
    !Array.isArray(log.detalhes)
  ) {
    const entidade = log.detalhes.entidade
    const nome = log.detalhes.nome
    const fazenda = log.detalhes.fazenda
    if (entidade === 'ANIMAL' && typeof log.detalhes.registro_id === 'string') {
      const shortId =
        typeof log.detalhes.codigo_identificacao === 'string'
          ? log.detalhes.codigo_identificacao
          : `#${log.detalhes.registro_id.slice(0, 8).toUpperCase()}`
      const numMatriz =
        typeof log.detalhes.numero_matriz === 'number'
          ? `Matriz nº ${log.detalhes.numero_matriz}`
          : null
      const sexoLabel =
        log.detalhes.sexo === 'M'
          ? 'Macho'
          : log.detalhes.sexo === 'F'
            ? 'Fêmea'
            : ''
      const catLabel =
        typeof log.detalhes.categoria === 'string' ? log.detalhes.categoria : ''
      const meta = [numMatriz, catLabel, sexoLabel].filter(Boolean).join(' · ')
      return meta ? `Animal ${shortId} (${meta})` : `Animal ${shortId}`
    }
    if (entidade === 'CONTADOR_MATRIZ') {
      const ant = log.detalhes.ultimo_numero_anterior
      const novo = log.detalhes.ultimo_numero_novo
      return typeof ant === 'number' && typeof novo === 'number'
        ? `Contador Global: ${ant} → ${novo}`
        : 'Contador Global de Matrizes'
    }
    if (entidade === 'PARTO' && typeof log.detalhes.registro_id === 'string') {
      const shortId = `#${log.detalhes.registro_id.slice(0, 8).toUpperCase()}`
      const numMatriz =
        typeof log.detalhes.numero_matriz === 'number'
          ? `Matriz nº ${log.detalhes.numero_matriz}`
          : null
      const qtd =
        typeof log.detalhes.quantidade_crias === 'number'
          ? `${log.detalhes.quantidade_crias} cria(s)`
          : null
      const promo = log.detalhes.promoveu_mae === true ? '1º parto / promoção' : null
      const meta = [numMatriz, qtd, promo].filter(Boolean).join(' · ')
      return meta ? `Parto ${shortId} (${meta})` : `Parto ${shortId}`
    }
    if (entidade === 'DESMAME' && typeof log.detalhes.registro_id === 'string') {
      const shortId = `#${log.detalhes.registro_id.slice(0, 8).toUpperCase()}`
      const criaShort =
        typeof log.detalhes.cria_codigo_identificacao === 'string'
          ? `Cria ${log.detalhes.cria_codigo_identificacao}`
          : typeof log.detalhes.cria_id === 'string'
            ? `Cria #${log.detalhes.cria_id.slice(0, 8).toUpperCase()}`
            : null
      const numMatriz =
        typeof log.detalhes.numero_matriz === 'number'
          ? `Matriz nº ${log.detalhes.numero_matriz}`
          : null
      const dataBr =
        typeof log.detalhes.data_desmame === 'string'
          ? log.detalhes.data_desmame.split('-').reverse().join('/')
          : null
      const meta = [criaShort, numMatriz, dataBr].filter(Boolean).join(' · ')
      return meta ? `Desmame ${shortId} (${meta})` : `Desmame ${shortId}`
    }
    if (
      entidade === 'MOVIMENTACAO' &&
      typeof log.detalhes.registro_id === 'string'
    ) {
      const shortOp = `#${log.detalhes.registro_id.slice(0, 8).toUpperCase()}`
      const animalLabel =
        typeof log.detalhes.numero_matriz === 'number'
          ? `Matriz nº ${log.detalhes.numero_matriz}`
          : typeof log.detalhes.codigo_identificacao === 'string'
            ? `Animal ${log.detalhes.codigo_identificacao}`
            : typeof log.detalhes.animal_id === 'string'
              ? `Animal #${log.detalhes.animal_id.slice(0, 8).toUpperCase()}`
              : null
      const qtd =
        typeof log.detalhes.quantidade_animais === 'number'
          ? `${log.detalhes.quantidade_animais} animal(is)`
          : null
      const dataBr =
        typeof log.detalhes.data_movimentacao === 'string'
          ? log.detalhes.data_movimentacao.split('-').reverse().join('/')
          : null
      const meta = [animalLabel, qtd, dataBr].filter(Boolean).join(' · ')
      return meta ? `Movimentação ${shortOp} (${meta})` : `Movimentação ${shortOp}`
    }
    if (
      entidade === 'VACINACAO' &&
      typeof log.detalhes.registro_id === 'string'
    ) {
      const shortId = `#${log.detalhes.registro_id.slice(0, 8).toUpperCase()}`
      const animalLabel =
        typeof log.detalhes.numero_matriz === 'number'
          ? `Matriz nº ${log.detalhes.numero_matriz}`
          : typeof log.detalhes.codigo_identificacao === 'string'
            ? `Animal ${log.detalhes.codigo_identificacao}`
            : typeof log.detalhes.animal_id === 'string'
              ? `Animal #${log.detalhes.animal_id.slice(0, 8).toUpperCase()}`
              : null
      const vacinaNome =
        typeof log.detalhes.vacina_nome === 'string'
          ? log.detalhes.vacina_nome
          : null
      const dataBr =
        typeof log.detalhes.data_aplicacao === 'string'
          ? log.detalhes.data_aplicacao.split('-').reverse().join('/')
          : null
      const tipoCorr =
        log.evento === 'CORRECAO_VACINACAO'
          ? log.detalhes.tipo_correcao === 'SUBSTITUICAO'
            ? 'retificação'
            : 'estorno'
          : null
      const meta = [animalLabel, vacinaNome, dataBr, tipoCorr]
        .filter(Boolean)
        .join(' · ')
      return meta ? `Vacinação ${shortId} (${meta})` : `Vacinação ${shortId}`
    }
    if (typeof entidade === 'string' && typeof nome === 'string') {
      const label =
        entidade === 'PASTO'
          ? 'Pasto'
          : entidade === 'RACA'
            ? 'Raça'
            : entidade === 'VACINA'
              ? 'Vacina'
              : entidade
      return typeof fazenda === 'string' && fazenda.length > 0
        ? `${label}: ${nome} (${fazenda})`
        : `${label}: ${nome}`
    }
  }
  return '—'
}

export function UsuariosClient({
  currentUserId,
  initialUsers,
  perfis,
  initialAudit,
}: UsuariosClientProps) {
  const router = useRouter()
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers)
  const [auditLogs, setAuditLogs] = useState<AuditoriaRow[]>(initialAudit)
  const [activeTab, setActiveTab] = useState<ActiveTab>('usuarios')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('TODOS')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<ModalState>(null)
  const [selectedPerfilId, setSelectedPerfilId] = useState<string>('')
  const [editNome, setEditNome] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [bannerFeedback, setBannerFeedback] = useState<string | null>(null)
  const [bannerError, setBannerError] = useState<string | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)
  const [copiedTempPassword, setCopiedTempPassword] = useState(false)

  const counts = useMemo(() => {
    return {
      total: users.length,
      pendentes: users.filter((u) => u.status === 'PENDENTE').length,
      ativos: users.filter((u) => u.status === 'ATIVO').length,
      bloqueados: users.filter((u) => u.status === 'BLOQUEADO').length,
    }
  }, [users])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (statusFilter !== 'TODOS' && u.status !== statusFilter) {
        return false
      }
      if (!q) return true
      return (
        u.nome.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.perfil_nome ?? '').toLowerCase().includes(q)
      )
    })
  }, [users, statusFilter, search])

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const u of users) {
      map.set(u.id, u.nome)
    }
    return map
  }, [users])

  async function reloadData() {
    setRefreshing(true)
    try {
      const supabase = createClient()
      const [usersRes, auditRes] = await Promise.all([
        supabase.rpc('ger_listar_usuarios_admin'),
        supabase
          .from('auditoria_acesso')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
      ])

      if (usersRes.error) {
        if (usersRes.error.code === '42501') {
          router.push('/acesso-negado')
          router.refresh()
          return
        }
        setBannerError(usersRes.error.message)
        return
      }

      setUsers(usersRes.data ?? [])
      if (!auditRes.error && auditRes.data) {
        setAuditLogs(auditRes.data)
      }
      router.refresh()
    } finally {
      setRefreshing(false)
    }
  }

  function openApproveModal(user: AdminUserRow) {
    const defaultPerfil =
      perfis.find((p) => !p.is_admin)?.id ?? perfis[0]?.id ?? ''
    setSelectedPerfilId(defaultPerfil)
    setModalError(null)
    setModal({ kind: 'aprovar', user })
  }

  function openEditModal(user: AdminUserRow) {
    setEditNome(user.nome)
    setSelectedPerfilId(user.perfil_id ?? perfis[0]?.id ?? '')
    setModalError(null)
    setModal({ kind: 'editar', user })
  }

  function openBlockModal(user: AdminUserRow) {
    setModalError(null)
    setModal({ kind: 'bloquear', user })
  }

  function openReactivateModal(user: AdminUserRow) {
    setSelectedPerfilId(
      user.perfil_id ??
        perfis.find((p) => !p.is_admin)?.id ??
        perfis[0]?.id ??
        ''
    )
    setModalError(null)
    setModal({ kind: 'reativar', user })
  }

  function openResetPasswordModal(user: AdminUserRow) {
    setModalError(null)
    setCopiedTempPassword(false)
    setModal({ kind: 'redefinir-senha', user })
  }

  function closeModal() {
    setCopiedTempPassword(false)
    setModalError(null)
    setModal(null)
  }

  async function handleCopyTemporaryPassword(password: string) {
    try {
      await navigator.clipboard.writeText(password)
      setCopiedTempPassword(true)
    } catch {
      setCopiedTempPassword(false)
    }
  }

  async function handleConfirmModal() {
    if (!modal || submitting) return
    setModalError(null)
    setBannerError(null)
    setBannerFeedback(null)
    setSubmitting(true)

    try {
      const supabase = createClient()

      if (modal.kind === 'aprovar') {
        if (!selectedPerfilId) {
          setModalError('Selecione um perfil para aprovar o usuário.')
          return
        }
        const { error } = await supabase.rpc('ger_aprovar_usuario', {
          p_usuario_id: modal.user.id,
          p_perfil_id: selectedPerfilId,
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
        setBannerFeedback(
          `Usuário "${modal.user.nome}" aprovado e ativado com sucesso.`
        )
      } else if (modal.kind === 'editar') {
        const trimmedName = editNome.trim()
        if (trimmedName.length < 2 || trimmedName.length > 120) {
          setModalError('O nome deve ter entre 2 e 120 caracteres.')
          return
        }
        if (!selectedPerfilId) {
          setModalError('Selecione um perfil válido.')
          return
        }
        const { error } = await supabase.rpc('ger_atualizar_usuario', {
          p_usuario_id: modal.user.id,
          p_nome: trimmedName,
          p_perfil_id: selectedPerfilId,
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
        setBannerFeedback(
          `Cadastro de "${trimmedName}" atualizado com sucesso.`
        )
      } else if (modal.kind === 'bloquear') {
        const { error } = await supabase.rpc('ger_bloquear_usuario', {
          p_usuario_id: modal.user.id,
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
        setBannerFeedback(`Acesso de "${modal.user.nome}" bloqueado.`)
      } else if (modal.kind === 'reativar') {
        if (!selectedPerfilId) {
          setModalError('Selecione um perfil para reativar o usuário.')
          return
        }
        const { error } = await supabase.rpc('ger_reativar_usuario', {
          p_usuario_id: modal.user.id,
          p_perfil_id: selectedPerfilId,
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
        setBannerFeedback(`Usuário "${modal.user.nome}" reativado com sucesso.`)
      } else if (modal.kind === 'redefinir-senha') {
        const res = await fetch(
          `/api/admin/usuarios/${modal.user.id}/redefinir-senha`,
          {
            method: 'POST',
            headers: {
              Accept: 'application/json',
            },
          }
        )
        const payload = (await res.json().catch(() => null)) as {
          error?: string
          temporaryPassword?: string
          usuario?: { id: string; nome: string; email: string; status: string }
        } | null

        if (!res.ok) {
          if (res.status === 401) {
            router.push('/login')
            router.refresh()
            return
          }
          if (res.status === 403) {
            router.push('/acesso-negado')
            router.refresh()
            return
          }
          setModalError(
            payload?.error ?? 'Não foi possível redefinir a senha do usuário.'
          )
          return
        }

        if (!payload?.temporaryPassword || !payload.usuario) {
          setModalError('Resposta incompleta ao gerar senha temporária.')
          return
        }

        setCopiedTempPassword(false)
        setModal({
          kind: 'senha-temporaria',
          user: payload.usuario,
          temporaryPassword: payload.temporaryPassword,
        })
        setBannerFeedback(
          `Senha temporária gerada para "${payload.usuario.nome}". Entregue por meio seguro.`
        )
        await reloadData()
        return
      }

      closeModal()
      await reloadData()
    } catch {
      setModalError('Falha ao processar operação administrativa.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner da Tela (Tendra Desktop) */}
      <section className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">GOVERNANÇA DE ACESSOS</p>
          <h1 className="font-display text-[34px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Gestão de Usuários
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Aprove solicitações de cadastro pendentes, atribua perfis, controle
            bloqueios e realize redefinições administrativas de senha.
          </p>
        </div>

        <button
          type="button"
          onClick={reloadData}
          disabled={refreshing}
          className="btn-outline inline-flex h-10 cursor-pointer items-center gap-2 px-4"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{refreshing ? 'Atualizando...' : 'Atualizar lista'}</span>
        </button>
      </section>

      {/* Sub-tabs de Seção */}
      <nav
        aria-label="Sections"
        className="flex items-center gap-6 border-b border-[var(--border-subtle)]"
      >
        <button
          type="button"
          onClick={() => setActiveTab('usuarios')}
          className={`inline-flex cursor-pointer items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${
            activeTab === 'usuarios'
              ? 'border-[var(--brasa-verde-pinho)] text-[var(--ink-primary)]'
              : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Usuários</span>
          <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-xs">
            {counts.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('auditoria')}
          className={`inline-flex cursor-pointer items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${
            activeTab === 'auditoria'
              ? 'border-[var(--brasa-verde-pinho)] text-[var(--ink-primary)]'
              : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          <span>Auditoria de Acesso</span>
          <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-xs">
            {auditLogs.length}
          </span>
        </button>
      </nav>

      {bannerFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[16px] border border-[rgba(42,107,86,0.22)] bg-[var(--tile-mint)] px-4 py-3 text-sm text-[var(--ink-primary)]"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2
              className="h-4 w-4 shrink-0"
              style={{ color: 'var(--status-success)' }}
            />
            <span>{bannerFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerFeedback(null)}
            className="btn-ghost px-2 py-1 text-xs"
            aria-label="Fechar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {bannerError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[16px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{bannerError}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="btn-ghost px-2 py-1 text-xs"
            aria-label="Fechar erro"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === 'usuarios' ? (
        <>
          {/* 4 KPIs Clicáveis (.ikpi) */}
          <section className="grid grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setStatusFilter('TODOS')}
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
                <span className="eyebrow">TOTAL CADASTRADOS</span>
                <Users className="h-4 w-4 text-[var(--ink-primary)]" />
              </div>
              <div className="font-num text-[30px] text-[var(--ink-primary)]">
                {counts.total}
              </div>
              <span className="text-xs text-[var(--ink-secondary)]">
                Todos os status
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('PENDENTE')}
              className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
              style={{
                background: 'var(--tile-peach)',
                borderColor:
                  statusFilter === 'PENDENTE'
                    ? 'var(--accent-primary)'
                    : 'rgba(240, 122, 46, 0.25)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="eyebrow">AGUARDANDO</span>
                <Clock
                  className="h-4 w-4"
                  style={{ color: 'var(--accent-hover)' }}
                />
              </div>
              <div className="font-num text-[30px] text-[var(--ink-primary)]">
                {counts.pendentes}
              </div>
              <span className="text-xs text-[var(--ink-secondary)]">
                Pendentes de aprovação
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('ATIVO')}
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
                <UserCheck
                  className="h-4 w-4"
                  style={{ color: 'var(--status-success)' }}
                />
              </div>
              <div className="font-num text-[30px] text-[var(--ink-primary)]">
                {counts.ativos}
              </div>
              <span className="text-xs text-[var(--ink-secondary)]">
                Com perfil atribuído
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('BLOQUEADO')}
              className="flex cursor-pointer flex-col justify-between gap-1 rounded-[18px] border px-4 py-3 text-left transition"
              style={{
                background: 'var(--tile-blush)',
                borderColor:
                  statusFilter === 'BLOQUEADO'
                    ? 'var(--status-danger)'
                    : 'rgba(184, 66, 51, 0.18)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="eyebrow">BLOQUEADOS</span>
                <Ban
                  className="h-4 w-4"
                  style={{ color: 'var(--status-danger)' }}
                />
              </div>
              <div
                className="font-num text-[30px]"
                style={{ color: 'var(--status-danger)' }}
              >
                {counts.bloqueados}
              </div>
              <span className="text-xs text-[var(--ink-secondary)]">
                Acesso revogado
              </span>
            </button>
          </section>

          {/* Card Bento com Barra de Filtros e Tabela */}
          <section className="bento-card space-y-3 px-5 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {(
                  [
                    ['TODOS', `Todos (${counts.total})`],
                    ['PENDENTE', `Pendentes (${counts.pendentes})`],
                    ['ATIVO', `Ativos (${counts.ativos})`],
                    ['BLOQUEADO', `Bloqueados (${counts.bloqueados})`],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={statusFilter === value}
                    onClick={() => setStatusFilter(value)}
                    className="chip-btn cursor-pointer px-3.5 py-1.5"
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
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nome, e-mail ou perfil..."
                  aria-label="Buscar usuários"
                  className="input-well h-10 pl-10 text-sm"
                />
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="rounded-[18px] bg-[var(--tile-sand)] px-6 py-5 text-center">
                <p className="font-display text-base font-bold text-[var(--ink-primary)]">
                  Nenhum usuário encontrado
                </p>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  Ajuste o filtro de status ou o termo de pesquisa.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs uppercase">
                      <th className="eyebrow py-3 pr-3">Usuário</th>
                      <th className="eyebrow py-3 pr-3">Status</th>
                      <th className="eyebrow py-3 pr-3">Segurança</th>
                      <th className="eyebrow py-3 pr-3">Perfil</th>
                      <th className="eyebrow py-3 pr-3">Aprovação</th>
                      <th className="eyebrow py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredUsers.map((u) => {
                      const badge = getStatusStyle(u.status)
                      const isSelf = u.id === currentUserId
                      return (
                        <tr
                          key={u.id}
                          className="transition hover:bg-[rgba(230,221,208,0.28)]"
                        >
                          <td className="max-w-[210px] py-3.5 pr-3">
                            <div className="flex items-center gap-2">
                              <span
                                className="truncate font-semibold text-[var(--ink-primary)]"
                                title={u.nome}
                              >
                                {u.nome}
                              </span>
                              {isSelf && (
                                <span className="font-mono-meta shrink-0 rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-primary)]">
                                  Você
                                </span>
                              )}
                            </div>
                            <span
                              className="font-mono-meta block truncate text-xs text-[var(--ink-muted)]"
                              title={u.email}
                            >
                              {u.email}
                            </span>
                          </td>

                          <td className="py-3.5 pr-3 whitespace-nowrap">
                            <span
                              className="status-pill"
                              style={{
                                background: badge.bg,
                                color: badge.color,
                              }}
                            >
                              {badge.label}
                            </span>
                          </td>

                          <td className="py-3.5 pr-3 whitespace-nowrap">
                            {u.trocar_senha_obrigatorio ? (
                              <span
                                className="status-pill"
                                style={{
                                  background: 'var(--accent-soft)',
                                  color: 'var(--accent-hover)',
                                }}
                              >
                                Troca obrigatória
                              </span>
                            ) : (
                              <span className="font-mono-meta text-xs font-medium text-[var(--status-success)]">
                                Regular
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 pr-3 whitespace-nowrap">
                            {u.perfil_nome ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(30,74,61,0.16)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                                {u.perfil_is_admin && (
                                  <ShieldCheck
                                    className="h-3.5 w-3.5"
                                    style={{ color: 'var(--accent-primary)' }}
                                  />
                                )}
                                {u.perfil_nome}
                              </span>
                            ) : (
                              <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
                                Sem perfil
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 pr-3 whitespace-nowrap">
                            {u.aprovado_em ? (
                              <div>
                                <p className="text-xs font-medium text-[var(--ink-primary)]">
                                  {u.aprovado_por_nome ?? 'Sistema'}
                                </p>
                                <p className="font-mono-meta text-[11.5px] text-[var(--ink-muted)]">
                                  {formatDateTime(u.aprovado_em)}
                                </p>
                              </div>
                            ) : (
                              <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
                                —
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {u.status === 'PENDENTE' && (
                                <button
                                  type="button"
                                  onClick={() => openApproveModal(u)}
                                  title="Aprovar usuário e atribuir perfil"
                                  className="btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs whitespace-nowrap"
                                >
                                  <UserCheck className="h-3.5 w-3.5 shrink-0" />
                                  <span>Aprovar</span>
                                </button>
                              )}

                              {u.status !== 'PENDENTE' && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(u)}
                                  className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-2.5 text-xs whitespace-nowrap"
                                >
                                  <Edit3 className="h-3.5 w-3.5 shrink-0" />
                                  <span>Editar</span>
                                </button>
                              )}

                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => openResetPasswordModal(u)}
                                  title="Gerar senha temporária e exigir troca no próximo acesso"
                                  className="btn-outline inline-flex h-8 cursor-pointer items-center gap-1.5 px-2.5 text-xs whitespace-nowrap"
                                >
                                  <KeyRound className="h-3.5 w-3.5 shrink-0" />
                                  <span>Redefinir senha</span>
                                </button>
                              )}

                              {u.status !== 'BLOQUEADO' ? (
                                <button
                                  type="button"
                                  onClick={() => openBlockModal(u)}
                                  className="btn-ghost inline-flex h-8 cursor-pointer items-center gap-1.5 px-2.5 text-xs whitespace-nowrap text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)] hover:text-[var(--status-danger)]"
                                >
                                  <Ban className="h-3.5 w-3.5 shrink-0" />
                                  <span>Bloquear</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openReactivateModal(u)}
                                  className="btn-pine inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs whitespace-nowrap"
                                >
                                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                                  <span>Reativar</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        /* Aba Auditoria de Acesso */
        <section className="bento-card space-y-3 px-5 py-4">
          <div>
            <p className="eyebrow">TRILHA IMUTÁVEL</p>
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Eventos recentes de governança
            </h2>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-sm text-[var(--ink-secondary)]">
              Nenhum evento registrado até o momento.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs uppercase">
                    <th className="eyebrow py-3 pr-4">Data / Hora</th>
                    <th className="eyebrow py-3 pr-4">Evento</th>
                    <th className="eyebrow py-3 pr-4">Ator</th>
                    <th className="eyebrow py-3 pr-4">Alvo</th>
                    <th className="eyebrow py-3">Origem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="font-mono-meta py-3 pr-4 text-xs text-[var(--ink-muted)]">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="font-mono-meta rounded-full bg-[var(--tile-sand)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                          {log.detalhes &&
                          typeof log.detalhes === 'object' &&
                          !Array.isArray(log.detalhes) &&
                          typeof log.detalhes.subevento === 'string'
                            ? log.detalhes.subevento
                            : log.evento}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[var(--ink-primary)]">
                        {log.ator_id
                          ? (userNameMap.get(log.ator_id) ??
                            log.ator_id.slice(0, 8))
                          : 'Sistema'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[var(--ink-secondary)]">
                        {formatAuditTarget(log, userNameMap)}
                      </td>
                      <td className="font-mono-meta py-3 text-xs text-[var(--ink-muted)]">
                        {log.ator_origem}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Modal Central Brasa */}
      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-usuario-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,55,45,0.45)] p-6"
        >
          <div className="bento-card max-h-[calc(100vh-3rem)] w-full max-w-[480px] space-y-4 overflow-y-auto px-6 py-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">AÇÃO ADMINISTRATIVA</p>
                <h2
                  id="modal-usuario-titulo"
                  className="font-display text-xl font-extrabold text-[var(--ink-primary)]"
                >
                  {modal.kind === 'aprovar' && 'Aprovar usuário pendente'}
                  {modal.kind === 'editar' && 'Editar usuário e perfil'}
                  {modal.kind === 'bloquear' && 'Confirmar bloqueio de acesso'}
                  {modal.kind === 'reativar' && 'Reativar conta bloqueada'}
                  {modal.kind === 'redefinir-senha' &&
                    'Redefinir senha do usuário'}
                  {modal.kind === 'senha-temporaria' &&
                    'Senha temporária gerada'}
                </h2>
                <p className="font-mono-meta mt-0.5 text-xs text-[var(--ink-muted)]">
                  {modal.user.nome} · {modal.user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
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

            {modal.kind === 'editar' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="modal-edit-nome"
                  className="block text-[13.5px] font-semibold text-[var(--ink-primary)]"
                >
                  Nome completo
                </label>
                <input
                  id="modal-edit-nome"
                  type="text"
                  value={editNome}
                  onChange={(e) => setEditNome(e.target.value)}
                  disabled={submitting}
                  className="input-well"
                />
              </div>
            )}

            {(modal.kind === 'aprovar' ||
              modal.kind === 'editar' ||
              modal.kind === 'reativar') && (
              <div className="space-y-1.5">
                <label
                  htmlFor="modal-select-perfil"
                  className="block text-[13.5px] font-semibold text-[var(--ink-primary)]"
                >
                  Perfil de acesso
                </label>
                <select
                  id="modal-select-perfil"
                  value={selectedPerfilId}
                  onChange={(e) => setSelectedPerfilId(e.target.value)}
                  disabled={submitting}
                  className="input-well"
                >
                  {perfis.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                      {p.is_admin ? ' (Administrador)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {modal.kind === 'bloquear' && (
              <p className="rounded-[14px] bg-[var(--tile-blush)] p-4 text-sm leading-relaxed text-[var(--ink-primary)]">
                O bloqueio revoga imediatamente qualquer acesso operacional ou
                administrativo desta conta nas próximas requisições, inclusive
                em sessões já abertas. O último administrador ativo é protegido
                pelo banco de dados.
              </p>
            )}

            {modal.kind === 'redefinir-senha' && (
              <div className="space-y-3 rounded-[14px] bg-[var(--tile-butter)] p-4 text-sm leading-relaxed text-[var(--ink-primary)]">
                <p>
                  Antes de continuar, confirme que você verificou a identidade
                  do usuário solicitante.
                </p>
                <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--ink-secondary)]">
                  <li>
                    Uma senha temporária segura será gerada no servidor e
                    exibida apenas uma vez.
                  </li>
                  <li>
                    Todas as sessões ativas e tokens anteriores do usuário serão
                    invalidados imediatamente.
                  </li>
                  <li>
                    No próximo login, o usuário será obrigado a definir uma nova
                    senha pessoal antes de acessar o sistema.
                  </li>
                </ul>
              </div>
            )}

            {modal.kind === 'senha-temporaria' && (
              <div className="space-y-4">
                <div className="rounded-[14px] border border-[rgba(42,107,86,0.22)] bg-[var(--tile-mint)] p-4 text-xs leading-relaxed text-[var(--ink-primary)]">
                  Entregue esta senha temporária ao usuário por um meio seguro.
                  Ela <strong>não é armazenada</strong> em tabelas ou logs e não
                  poderá ser exibida novamente após fechar esta janela.
                </div>

                <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[rgba(30,74,61,0.16)] bg-[var(--tile-butter)] px-4 py-3">
                  <code className="font-mono-meta text-base font-bold tracking-wide text-[var(--ink-primary)] select-all">
                    {modal.temporaryPassword}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyTemporaryPassword(modal.temporaryPassword)
                    }
                    className="btn-outline inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 px-3 text-xs"
                  >
                    {copiedTempPassword ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copiada</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-4">
              {modal.kind === 'senha-temporaria' ? (
                <button
                  type="button"
                  onClick={closeModal}
                  className="btn-pine inline-flex h-10 cursor-pointer items-center gap-2 px-5"
                >
                  Concluir e ocultar senha
                </button>
              ) : (
                <>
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
                      modal.kind === 'bloquear' ? 'btn-danger' : 'btn-primary'
                    } inline-flex h-10 cursor-pointer items-center gap-2 px-5`}
                  >
                    {submitting
                      ? 'Processando...'
                      : modal.kind === 'aprovar'
                        ? 'Aprovar e ativar'
                        : modal.kind === 'editar'
                          ? 'Salvar alterações'
                          : modal.kind === 'bloquear'
                            ? 'Confirmar bloqueio'
                            : modal.kind === 'redefinir-senha'
                              ? 'Gerar senha temporária'
                              : 'Reativar conta'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
