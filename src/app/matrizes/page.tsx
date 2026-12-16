import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { MatrizesClient } from './MatrizesClient'

export const dynamic = 'force-dynamic'

export default async function MatrizesPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('MATRIZES')
  const supabase = await createClient()

  const [matrizesRes, contadorRes, racasRes, pastosRes, statusAoPeRes] =
    await Promise.all([
      supabase
        .from('animais')
        .select('*')
        .eq('categoria', 'MATRIZ')
        .order('numero_matriz', { ascending: false }),
      supabase
        .from('contador_matriz')
        .select('*')
        .eq('chave', 'GLOBAL')
        .maybeSingle(),
      supabase.rpc('ger_listar_racas_seletor_matrizes'),
      supabase.rpc('ger_listar_pastos_seletor_matrizes'),
      supabase.rpc('ger_listar_status_ao_pe_matrizes'),
    ])

  const loadErrors = [
    matrizesRes.error?.message,
    contadorRes.error?.message,
    racasRes.error?.message,
    pastosRes.error?.message,
    statusAoPeRes.error?.message,
  ].filter(Boolean)

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <MatrizesClient
        isAdmin={perfil.is_admin}
        initialMatrizes={matrizesRes.data ?? []}
        initialContador={contadorRes.data ?? null}
        initialRacas={racasRes.data ?? []}
        initialPastos={pastosRes.data ?? []}
        initialStatusAoPe={statusAoPeRes.data ?? []}
        initialError={
          loadErrors.length > 0
            ? `Não foi possível carregar integralmente o módulo de matrizes: ${loadErrors.join(' | ')}`
            : null
        }
      />
    </AppShell>
  )
}

