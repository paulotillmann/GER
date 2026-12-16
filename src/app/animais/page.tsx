import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { AnimaisClient } from './AnimaisClient'

export const dynamic = 'force-dynamic'

export default async function AnimaisPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('ANIMAIS')
  const supabase = await createClient()

  const [animaisRes, racasRes, pastosRes] = await Promise.all([
    supabase
      .from('animais')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase.rpc('ger_listar_racas_seletor_animais'),
    supabase.rpc('ger_listar_pastos_seletor_animais'),
  ])

  const loadErrors = [
    animaisRes.error?.message,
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
      <AnimaisClient
        initialAnimais={animaisRes.data ?? []}
        initialRacas={racasRes.data ?? []}
        initialPastos={pastosRes.data ?? []}
        initialError={
          loadErrors.length > 0
            ? `Não foi possível carregar integralmente os dados de animais: ${loadErrors.join(' | ')}`
            : null
        }
      />
    </AppShell>
  )
}

