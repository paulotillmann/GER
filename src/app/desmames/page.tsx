import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { DesmamesClient } from './DesmamesClient'

export const dynamic = 'force-dynamic'

export default async function DesmamesPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('DESMAMES')
  const supabase = await createClient()

  const [
    desmamesRes,
    bezerrosRes,
    solteirosRes,
    maesRes,
    racasRes,
    pastosRes,
    origensRes,
  ] = await Promise.all([
    supabase
      .from('desmames')
      .select('*')
      .order('data_desmame', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('animais')
      .select('*')
      .eq('categoria', 'BEZERRO_AO_PE')
      .order('created_at', { ascending: false }),
    supabase
      .from('animais')
      .select('*')
      .eq('categoria', 'SOLTEIRO')
      .order('created_at', { ascending: false }),
    supabase.rpc('ger_listar_maes_seletor_desmames'),
    supabase.rpc('ger_listar_racas_seletor_desmames'),
    supabase.rpc('ger_listar_pastos_seletor_desmames'),
    supabase.rpc('ger_listar_origens_nascimento_desmames'),
  ])

  const loadErrors = [
    desmamesRes.error?.message,
    bezerrosRes.error?.message,
    solteirosRes.error?.message,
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
      <DesmamesClient
        initialDesmames={desmamesRes.data ?? []}
        initialBezerros={bezerrosRes.data ?? []}
        initialSolteiros={solteirosRes.data ?? []}
        initialMaes={maesRes.data ?? []}
        initialRacas={racasRes.data ?? []}
        initialPastos={pastosRes.data ?? []}
        initialOrigens={origensRes.data ?? []}
        initialError={
          loadErrors.length > 0
            ? `Não foi possível carregar integralmente o módulo de desmames: ${loadErrors.join(' | ')}`
            : null
        }
      />
    </AppShell>
  )
}
