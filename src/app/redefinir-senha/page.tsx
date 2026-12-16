import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AuthShell } from '@/components/auth/AuthShell'
import { LogoutButton } from '@/components/auth/LogoutButton'
import { getServerAuthContext } from '@/lib/auth/session'
import { RedefinirSenhaForm } from './RedefinirSenhaForm'

export const dynamic = 'force-dynamic'

export default async function RedefinirSenhaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { user, usuario, authError } = await getServerAuthContext()
  const motivo = typeof params.motivo === 'string' ? params.motivo : undefined

  if (!user) {
    redirect('/login')
  }

  if (authError || !usuario) {
    redirect('/acesso-negado')
  }

  if (usuario.status === 'PENDENTE') {
    redirect('/pendente')
  }

  if (usuario.status === 'BLOQUEADO') {
    redirect('/bloqueado')
  }

  if (usuario.status !== 'ATIVO' || !usuario.perfil_id) {
    redirect('/acesso-negado')
  }

  const forcedFirstChange = Boolean(usuario.trocar_senha_obrigatorio)

  if (motivo === 'troca-obrigatoria' && !forcedFirstChange) {
    redirect('/')
  }

  return (
    <AuthShell
      eyebrow={
        forcedFirstChange
          ? 'TROCA OBRIGATÓRIA DE SENHA'
          : 'SEGURANÇA DA CONTA'
      }
      title={
        forcedFirstChange
          ? 'Atualize sua senha temporária'
          : 'Alterar senha de acesso'
      }
      subtitle={
        forcedFirstChange
          ? 'Por segurança, defina uma nova senha pessoal antes de acessar os módulos do GER.'
          : 'Escolha uma nova senha forte para atualizar sua credencial de acesso ao GER.'
      }
    >
      <div className="space-y-4">
        <RedefinirSenhaForm forcedFirstChange={forcedFirstChange} />

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
          {forcedFirstChange ? (
            <span className="text-xs text-[var(--ink-muted)]">
              O acesso às telas permanece bloqueado até concluir esta troca.
            </span>
          ) : (
            <Link href="/" className="linkbtn text-sm">
              ← Voltar ao painel
            </Link>
          )}
          <LogoutButton label="Sair da conta" />
        </div>
      </div>
    </AuthShell>
  )
}
