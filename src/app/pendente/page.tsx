import { redirect } from 'next/navigation'
import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { LogoutButton } from '@/components/auth/LogoutButton'
import { requireAuthenticatedUser } from '@/lib/auth/session'
import { RefreshStatusButton } from './RefreshStatusButton'

export const dynamic = 'force-dynamic'

export default async function PendentePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { user, usuario } = await requireAuthenticatedUser()

  if (usuario?.status === 'BLOQUEADO') {
    redirect('/bloqueado')
  }

  if (usuario?.status === 'ATIVO' && usuario.perfil_id) {
    redirect(
      usuario.trocar_senha_obrigatorio
        ? '/redefinir-senha?motivo=troca-obrigatoria'
        : '/'
    )
  }

  const fromSignup = params.origem === 'cadastro'
  const createdAt = usuario?.created_at ?? user.created_at
  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(createdAt))

  return (
    <AuthShell
      eyebrow="AGUARDANDO APROVAÇÃO"
      title="Cadastro em análise"
      subtitle="Sua solicitação de acesso foi registrada, mas a liberação dos módulos do GER depende de aprovação e atribuição de perfil por um administrador."
    >
      <div className="space-y-5">
        {fromSignup && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(42,107,86,0.22)] bg-[var(--tile-mint)] p-3.5 text-sm font-medium text-[var(--ink-primary)]"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: 'var(--status-success)' }}
            />
            <span>
              Cadastro solicitado com sucesso! Aguarde a aprovação do
              administrador para acessar o sistema.
            </span>
          </div>
        )}

        <div className="rounded-[18px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-butter)] px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ink-primary)]" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[var(--ink-primary)]">
                  {usuario?.nome ?? user.email}
                </p>
                <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
                  {usuario?.email ?? user.email}
                </p>
              </div>
            </div>
            <span
              className="status-pill"
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent-hover)',
              }}
            >
              PENDENTE
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[rgba(30,74,61,0.12)] pt-3 text-xs">
            <div>
              <span className="eyebrow block text-[10.5px]">LIBERAÇÃO</span>
              <span className="font-mono-meta font-medium text-[var(--accent-hover)]">
                Aguardando administrador
              </span>
            </div>
            <div>
              <span className="eyebrow block text-[10.5px]">SOLICITAÇÃO</span>
              <span className="font-mono-meta text-[var(--ink-primary)]">
                {formattedDate}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-sand)] p-3.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-primary)]" />
          <span>
            Enquanto o status permanecer{' '}
            <strong className="font-mono-meta text-[var(--ink-primary)]">
              PENDENTE
            </strong>
            , você pode consultar apenas os dados básicos desta solicitação.
            Nenhuma operação de rebanho ou configuração está acessível.
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <RefreshStatusButton />
          <LogoutButton label="Sair da conta" />
        </div>
      </div>
    </AuthShell>
  )
}
