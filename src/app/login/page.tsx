import { AuthShell } from '@/components/auth/AuthShell'
import { sanitizeNextPath } from '@/lib/auth/validation'
import { LoginForm } from './LoginForm'

export const dynamic = 'force-dynamic'

const NOTICE_MAP: Record<string, string> = {
  'sessao-encerrada': 'Sessão encerrada com segurança.',
  'senha-redefinida':
    'Senha atualizada com sucesso. Faça login com sua nova credencial.',
}

const ERROR_MAP: Record<string, string> = {
  'sessao-expirada':
    'Sua sessão foi encerrada ou expirou. Faça login novamente.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const nextRaw = typeof params.next === 'string' ? params.next : undefined
  const mensagemRaw =
    typeof params.mensagem === 'string' ? params.mensagem : undefined
  const erroRaw = typeof params.erro === 'string' ? params.erro : undefined

  const nextPath = sanitizeNextPath(nextRaw, '/')
  const initialNotice = mensagemRaw ? NOTICE_MAP[mensagemRaw] ?? null : null
  const initialError = erroRaw ? ERROR_MAP[erroRaw] ?? null : null

  return (
    <AuthShell
      eyebrow="AUTENTICAÇÃO SEGURA"
      title="Entrar no GER"
      subtitle="Acesse com seu e-mail e senha. Solicitações de cadastro passam por aprovação administrativa antes de liberar o sistema."
    >
      <LoginForm
        nextPath={nextPath}
        initialNotice={initialNotice}
        initialError={initialError}
      />
    </AuthShell>
  )
}
