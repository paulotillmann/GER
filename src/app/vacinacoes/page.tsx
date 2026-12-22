import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { VacinacoesClient } from './VacinacoesClient'

export const dynamic = 'force-dynamic'

export default async function VacinacoesPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('VACINACOES')
  const supabase = await createClient()

  const [
    aplicacoesRes,
    animaisRes,
    vacinasRes,
    pastosRes,
    racasRes,
    operadoresRes,
    origensRes,
  ] = await Promise.all([
    supabase
      .from('aplicacoes_vacina')
      .select('*')
      .order('data_aplicacao', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('animais')
      .select('*')
      .eq('ativo', true)
      .order('numero_matriz', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false }),
    supabase.rpc('ger_listar_vacinas_seletor_vacinacoes'),
    supabase.rpc('ger_listar_pastos_seletor_vacinacoes'),
    supabase.rpc('ger_listar_racas_seletor_vacinacoes'),
    supabase.rpc('ger_listar_operadores_seletor_vacinacoes'),
    supabase.rpc('ger_listar_origens_nascimento_vacinacoes'),
  ])

  const loadErrors = [
    aplicacoesRes.error?.message,
    animaisRes.error?.message,
    vacinasRes.error?.message,
    pastosRes.error?.message,
    racasRes.error?.message,
    operadoresRes.error?.message,
    origensRes.error?.message,
  ].filter(Boolean)

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <VacinacoesClient
        initialAplicacoes={aplicacoesRes.data ?? []}
        initialAnimais={animaisRes.data ?? []}
        initialVacinas={vacinasRes.data ?? []}
        initialPastos={pastosRes.data ?? []}
        initialRacas={racasRes.data ?? []}
        initialOperadores={operadoresRes.data ?? []}
        initialOrigens={origensRes.data ?? []}
        initialError={
          loadErrors.length > 0
            ? `Não foi possível carregar integralmente o módulo de vacinação: ${loadErrors.join(' | ')}`
            : null
        }
      />
    </AppShell>
  )
}
