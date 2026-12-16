import Link from 'next/link'
import { ShieldX } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { LogoutButton } from '@/components/auth/LogoutButton'
import { getServerAuthContext } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export default async function AcessoNegadoPage() {
  const { user, usuario } = await getServerAuthContext()

  const fallbackHref = !user
    ? '/login'
    : usuario?.status === 'ATIVO'
      ? usuario.trocar_senha_obrigatorio
        ? '/redefinir-senha?motivo=troca-obrigatoria'
        : '/'
      : usuario?.status === 'BLOQUEADO'
        ? '/bloqueado'
        : '/pendente'

  return (
    <AuthShell
      eyebrow="AUTORIZAÇÃO"
      title="Acesso negado"
      subtitle="Você não possui permissão ou status ativo para acessar o recurso solicitado."
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-[18px] border border-[rgba(184,66,51,0.22)] bg-[var(--tile-blush)] px-4 py-3.5">
          <div className="space-y-1">
            <span className="eyebrow block text-[11px]">CÓDIGO HTTP</span>
            <p
              className="font-num text-[52px]"
              style={{ color: 'var(--status-danger)' }}
            >
              403
            </p>
          </div>
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{
              background: 'var(--status-danger-soft)',
              color: 'var(--status-danger)',
            }}
          >
            <ShieldX className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          Todas as rotas e consultas são verificadas no banco de dados. Se você
          acredita que deveria ter acesso a esta tela, solicite revisão de
          perfil ao administrador.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Link
            href={fallbackHref}
            className="btn-pine inline-flex h-10 items-center px-5"
          >
            Voltar para área permitida
          </Link>
          {user && <LogoutButton label="Sair" />}
        </div>
      </div>
    </AuthShell>
  )
}
