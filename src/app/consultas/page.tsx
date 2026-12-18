import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import {
  EMPTY_CONSULTA_REBANHO,
  EMPTY_FILTROS_CONSULTAS,
  EMPTY_RESUMO_CONSULTAS,
  parseConsultaRebanho,
  parseFiltrosConsultas,
  parseResumoConsultas,
} from '@/lib/consultas/types'
import { createClient } from '@/lib/supabase/server'
import { ConsultasClient } from './ConsultasClient'

export const dynamic = 'force-dynamic'

export default async function ConsultasPage() {
  const { usuario, perfil, navItems } = await requireActiveUser('CONSULTAS')
  const supabase = await createClient()

  const [filtrosRes, resumoRes, consultaRes] = await Promise.all([
    supabase.rpc('ger_listar_filtros_consultas'),
    supabase.rpc('ger_resumo_consultas_rebanho'),
    supabase.rpc('ger_consultar_rebanho', {
      p_ordenacao: 'padrao',
      p_pagina: 1,
      p_por_pagina: 10,
    }),
  ])

  const loadErrors = [
    filtrosRes.error?.message,
    resumoRes.error?.message,
    consultaRes.error?.message,
  ].filter(Boolean)

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      <ConsultasClient
        initialFiltros={
          filtrosRes.error
            ? EMPTY_FILTROS_CONSULTAS
            : parseFiltrosConsultas(filtrosRes.data)
        }
        initialResumo={
          resumoRes.error
            ? EMPTY_RESUMO_CONSULTAS
            : parseResumoConsultas(resumoRes.data)
        }
        initialConsulta={
          consultaRes.error
            ? EMPTY_CONSULTA_REBANHO
            : parseConsultaRebanho(consultaRes.data)
        }
        initialError={
          loadErrors.length > 0
            ? `Não foi possível carregar integralmente o módulo de consultas: ${loadErrors.join(' | ')}`
            : null
        }
      />
    </AppShell>
  )
}
