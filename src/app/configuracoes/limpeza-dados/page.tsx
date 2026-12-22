import { AppShell } from '@/components/shell/AppShell'
import { requireAdminUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { parseResumoLimpezaDados } from '@/lib/configuracoes/limpezaDados'
import { LimpezaDadosClient } from './LimpezaDadosClient'

export const dynamic = 'force-dynamic'

export default async function LimpezaDadosPage() {
  const { usuario, perfil, navItems } = await requireAdminUser()
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('ger_listar_resumo_limpeza_dados')

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <LimpezaDadosClient
        initialResumo={parseResumoLimpezaDados(data)}
        initialError={
          error
            ? `Não foi possível carregar as contagens das tabelas: ${error.message}`
            : null
        }
      />
    </AppShell>
  )
}
