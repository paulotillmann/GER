import { AppShell } from '@/components/shell/AppShell'
import { CatalogoSimplesClient } from '@/components/cadastros/CatalogoSimplesClient'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function RacasPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('RACAS')
  const supabase = await createClient()

  const { data: racasLista } = await supabase
    .from('racas')
    .select('id, nome, ativo, created_at, updated_at')
    .order('nome', { ascending: true })

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <CatalogoSimplesClient entity="raca" initialItems={racasLista ?? []} />
    </AppShell>
  )
}
