import { AuthShell } from '@/components/auth/AuthShell'
import { CadastroForm } from './CadastroForm'

export const dynamic = 'force-dynamic'

export default function CadastroPage() {
  return (
    <AuthShell
      eyebrow="CADASTRO PÚBLICO"
      title="Solicitar acesso ao GER"
      subtitle="Crie sua solicitação informando nome, e-mail e senha. O acesso ao sistema é liberado somente após aprovação de um administrador."
    >
      <CadastroForm />
    </AuthShell>
  )
}
