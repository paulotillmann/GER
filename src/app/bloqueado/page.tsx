import { redirect } from 'next/navigation'
import { Ban } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { LogoutButton } from '@/components/auth/LogoutButton'
import { requireAuthenticatedUser } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export default async function BloqueadoPage() {
  const { user, usuario } = await requireAuthenticatedUser()

  if (usuario?.status === 'PENDENTE') {
    redirect('/pendente')
  }

  if (usuario?.status === 'ATIVO' && usuario.perfil_id) {
    redirect('/')
  }

  return (
    <AuthShell
      eyebrow="CONTA BLOQUEADA"
      title="Acesso suspenso"
      subtitle="Esta conta está com acesso bloqueado pela administração do GER e não pode utilizar o sistema no momento."
    >
      <div className="space-y-5">
        <div className="rounded-[18px] border border-[rgba(184,66,51,0.22)] bg-[var(--tile-blush)] px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Ban
                className="mt-0.5 h-5 w-5 shrink-0"
                style={{ color: 'var(--status-danger)' }}
              />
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
                background: 'var(--status-danger-soft)',
                color: 'var(--status-danger)',
              }}
            >
              BLOQUEADO
            </span>
          </div>
          <p className="mt-3 border-t border-[rgba(184,66,51,0.16)] pt-3 text-xs leading-relaxed text-[var(--ink-primary)]">
            Caso necessite restabelecer o acesso, entre em contato com o
            administrador responsável pela fazenda.
          </p>
        </div>

        <div className="flex justify-end">
          <LogoutButton variant="pine" label="Encerrar sessão" />
        </div>
      </div>
    </AuthShell>
  )
}
