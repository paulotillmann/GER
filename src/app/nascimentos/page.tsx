import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { NascimentosClient } from './NascimentosClient'

export const dynamic = 'force-dynamic'

export default async function NascimentosPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('NASCIMENTOS')
  const supabase = await createClient()

  const [partosRes, criasPartoRes, bezerrosRes, maesRes, racasRes, pastosRes] =
    await Promise.all([
      supabase
        .from('partos')
        .select('*')
        .order('data_parto', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('crias_parto').select('*'),
      supabase
        .from('animais')
        .select('*')
        .eq('categoria', 'BEZERRO_AO_PE')
        .order('created_at', { ascending: false }),
      supabase.rpc('ger_listar_maes_seletor_nascimentos'),
      supabase.rpc('ger_listar_racas_seletor_nascimentos'),
      supabase.rpc('ger_listar_pastos_seletor_nascimentos'),
    ])

  const loadErrors = [
    partosRes.error?.message,
    criasPartoRes.error?.message,
    bezerrosRes.error?.message,
    maesRes.error?.message,
    racasRes.error?.message,
    pastosRes.error?.message,
  ].filter(Boolean)

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <NascimentosClient
        initialPartos={partosRes.data ?? []}
        initialCriasParto={criasPartoRes.data ?? []}
        initialBezerros={bezerrosRes.data ?? []}
        initialMaes={maesRes.data ?? []}
        initialRacas={racasRes.data ?? []}
        initialPastos={pastosRes.data ?? []}
        initialError={
          loadErrors.length > 0
            ? `Não foi possível carregar integralmente o módulo de nascimentos: ${loadErrors.join(' | ')}`
            : null
        }
      />
    </AppShell>
  )
}
