import { AppShell } from '@/components/shell/AppShell'
import { requireAdminUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { UsuariosClient } from './UsuariosClient'

export const dynamic = 'force-dynamic'

export default async function UsuariosPage() {
  const { usuario, perfil, navItems } = await requireAdminUser()
  const supabase = await createClient()

  const [{ data: usuariosLista }, { data: perfisLista }, { data: auditoriaLista }] =
    await Promise.all([
      supabase.rpc('ger_listar_usuarios_admin'),
      supabase
        .from('perfis')
        .select('*')
        .order('is_admin', { ascending: false })
        .order('nome', { ascending: true }),
      supabase
        .from('auditoria_acesso')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
    ])

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <UsuariosClient
        currentUserId={usuario.id}
        initialUsers={usuariosLista ?? []}
        perfis={perfisLista ?? []}
        initialAudit={auditoriaLista ?? []}
      />
    </AppShell>
  )
}
