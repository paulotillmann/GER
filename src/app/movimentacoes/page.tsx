import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { MovimentacoesClient } from './MovimentacoesClient'

export const dynamic = 'force-dynamic'

export default async function MovimentacoesPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('MOVIMENTACOES')
  const supabase = await createClient()

  const [
    movimentacoesRes,
    animaisRes,
    pastosRes,
    racasRes,
    operadoresRes,
  ] = await Promise.all([
    supabase
      .from('movimentacoes')
      .select('*')
      .order('data_movimentacao', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('animais')
      .select('*')
      .eq('ativo', true)
      .order('numero_matriz', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false }),
    supabase.rpc('ger_listar_pastos_seletor_movimentacoes'),
    supabase.rpc('ger_listar_racas_seletor_movimentacoes'),
    supabase.rpc('ger_listar_operadores_seletor_movimentacoes'),
  ])

  const loadErrors = [
    movimentacoesRes.error?.message,
    animaisRes.error?.message,
    pastosRes.error?.message,
    racasRes.error?.message,
    operadoresRes.error?.message,
  ].filter(Boolean)

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <MovimentacoesClient
        initialMovimentacoes={movimentacoesRes.data ?? []}
        initialAnimais={animaisRes.data ?? []}
        initialPastos={pastosRes.data ?? []}
        initialRacas={racasRes.data ?? []}
        initialOperadores={operadoresRes.data ?? []}
        initialError={
          loadErrors.length > 0
            ? `Não foi possível carregar integralmente o módulo de movimentações: ${loadErrors.join(' | ')}`
            : null
        }
      />
    </AppShell>
  )
}
