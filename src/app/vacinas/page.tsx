import { AppShell } from '@/components/shell/AppShell'
import { CatalogoSimplesClient } from '@/components/cadastros/CatalogoSimplesClient'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function VacinasPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('VACINAS')
  const supabase = await createClient()

  const { data: vacinasLista } = await supabase
    .from('vacinas')
    .select('id, nome, ativo, created_at, updated_at')
    .order('nome', { ascending: true })

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <CatalogoSimplesClient
        entity="vacina"
        initialItems={vacinasLista ?? []}
      />
    </AppShell>
  )
}
