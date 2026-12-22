import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { SolteirosClient } from './SolteirosClient'

export const dynamic = 'force-dynamic'

export default async function SolteirosPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('SOLTEIROS')
  const supabase = await createClient()

  const [
    solteirosRes,
    desmamesRes,
    maesRes,
    racasRes,
    pastosRes,
    origensRes,
  ] = await Promise.all([
    supabase
      .from('animais')
      .select('*')
      .eq('categoria', 'SOLTEIRO')
      .order('created_at', { ascending: false }),
    supabase
      .from('desmames')
      .select('*')
      .order('data_desmame', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.rpc('ger_listar_maes_seletor_solteiros'),
    supabase.rpc('ger_listar_racas_seletor_solteiros'),
    supabase.rpc('ger_listar_pastos_seletor_solteiros'),
    supabase.rpc('ger_listar_origens_nascimento_solteiros'),
  ])

  const loadErrors = [
    solteirosRes.error?.message,
    desmamesRes.error?.message,
    maesRes.error?.message,
    racasRes.error?.message,
    pastosRes.error?.message,
    origensRes.error?.message,
  ].filter(Boolean)

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <SolteirosClient
        initialSolteiros={solteirosRes.data ?? []}
        initialDesmames={desmamesRes.data ?? []}
        initialMaes={maesRes.data ?? []}
        initialRacas={racasRes.data ?? []}
        initialPastos={pastosRes.data ?? []}
        initialOrigens={origensRes.data ?? []}
        initialError={
          loadErrors.length > 0
            ? `Não foi possível carregar integralmente o módulo de gado solteiro: ${loadErrors.join(' | ')}`
            : null
        }
      />
    </AppShell>
  )
}
