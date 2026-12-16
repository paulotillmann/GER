import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { PastosClient } from './PastosClient'

export const dynamic = 'force-dynamic'

export default async function PastosPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('PASTOS')
  const supabase = await createClient()

  const { data: pastosLista } = await supabase
    .from('pastos')
    .select('*')
    .order('fazenda', { ascending: true })
    .order('nome', { ascending: true })

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <PastosClient initialPastos={pastosLista ?? []} />
    </AppShell>
  )
}
