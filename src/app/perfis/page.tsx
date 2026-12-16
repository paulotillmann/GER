import { AppShell } from '@/components/shell/AppShell'
import { requireAdminUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { PerfisClient } from './PerfisClient'

export const dynamic = 'force-dynamic'

export default async function PerfisPage() {
  const { usuario, perfil, navItems } = await requireAdminUser()
  const supabase = await createClient()

  const [
    { data: perfisLista },
    { data: perfilTelasLista },
    { data: telasLista },
    { data: usuariosPerfis },
  ] = await Promise.all([
    supabase
      .from('perfis')
      .select('*')
      .order('is_admin', { ascending: false })
      .order('nome', { ascending: true }),
    supabase.from('perfil_telas').select('*'),
    supabase
      .from('telas')
      .select('*')
      .eq('implementada', true)
      .eq('somente_admin', false)
      .order('ordem', { ascending: true }),
    supabase.from('usuarios').select('id, perfil_id'),
  ])

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <PerfisClient
        initialPerfis={perfisLista ?? []}
        initialPerfilTelas={perfilTelasLista ?? []}
        configurableScreens={telasLista ?? []}
        userLinks={usuariosPerfis ?? []}
      />
    </AppShell>
  )
}
