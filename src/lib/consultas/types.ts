import {
  formatAnimalCode,
  formatBirthDayMonth,
  formatCategoriaLabel,
  formatDateTimePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
} from '@/lib/animais/validation'
import { formatIsoDatePtBr } from '@/lib/nascimentos/validation'

export {
  formatAnimalCode,
  formatBirthDayMonth,
  formatCategoriaLabel,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
}

export type NascimentoPrecisao =
  | 'COMPLETA_PARTO'
  | 'PARCIAL_DIA_MES'
  | 'DESCONHECIDA_LEGADO'

export type OrdenacaoConsulta =
  | 'padrao'
  | 'matriz_asc'
  | 'matriz_desc'
  | 'recentes'
  | 'pasto_asc'

export interface PastoFiltroOption {
  id: string
  nome: string
  fazenda: string
  ativo: boolean
}

export interface RacaFiltroOption {
  id: string
  nome: string
  ativo: boolean
}

export interface FiltrosConsultasData {
  pastos: PastoFiltroOption[]
  fazendas: string[]
  racas: RacaFiltroOption[]
}

export interface ResumoTotaisGerais {
  total_animais: number
  matrizes: number
  matrizes_com_bezerro_ao_pe: number
  matrizes_sem_bezerro_ao_pe: number
  bezerros_ao_pe: number
  solteiros: number
  femeas: number
  machos: number
}

export interface ResumoPorPastoItem {
  pasto_id: string
  pasto_nome: string
  fazenda: string
  pasto_ativo: boolean
  total_animais: number
  matrizes: number
  matrizes_com_bezerro_ao_pe: number
  bezerros_ao_pe: number
  solteiros: number
}

export interface ResumoPorFazendaItem {
  fazenda: string
  total_pastos: number
  total_animais: number
  matrizes: number
  matrizes_com_bezerro_ao_pe: number
  bezerros_ao_pe: number
  solteiros: number
}

export interface ResumoEventosTotais {
  partos: number
  desmames: number
  movimentacoes_operacoes: number
  movimentacoes_registros: number
  aplicacoes_vacina_ativas: number
  aplicacoes_vacina_retificadas: number
}

export interface ResumoConsultasData {
  totais_gerais: ResumoTotaisGerais
  por_pasto: ResumoPorPastoItem[]
  por_fazenda: ResumoPorFazendaItem[]
  eventos_totais: ResumoEventosTotais
}

export interface AnimalConsultaItem {
  id: string
  codigo_identificacao: string
  sexo: string
  categoria: string
  origem_cadastro: string
  numero_matriz: number | null
  mes_matriz: number | null
  ano_matriz: number | null
  dia_nascimento: number | null
  mes_nascimento: number | null
  data_nascimento_completa: string | null
  nascimento_precisao: NascimentoPrecisao
  nascimento_parto_id: string | null
  desmame_id: string | null
  data_desmame: string | null
  mae_id: string | null
  mae_codigo_identificacao?: string | null
  mae_numero_matriz: number | null
  mae_categoria: string | null
  raca_id: string
  raca_nome: string
  raca_ativo: boolean
  pasto_id: string
  pasto_nome: string
  pasto_fazenda: string
  pasto_ativo: boolean
  com_bezerro_ao_pe: boolean
  crias_ao_pe_count: number
  crias_desmamadas_count: number
  crias_legadas_count: number
  total_crias_count: number
  total_partos_count: number
  total_movimentacoes_count: number
  vacinas_ativas_count: number
  vacinas_retificadas_count: number
  created_at: string
}

export interface ConsultaRebanhoResponse {
  total: number
  pagina: number
  por_pagina: number
  total_paginas: number
  itens: AnimalConsultaItem[]
}

export interface RastreabilidadeAnimalDetalhe {
  animal: {
    id: string
    codigo_identificacao?: string | null
    sexo: string
    categoria: string
    origem_cadastro: string
    numero_matriz: number | null
    mes_matriz: number | null
    ano_matriz: number | null
    dia_nascimento: number | null
    mes_nascimento: number | null
    data_nascimento_completa: string | null
    nascimento_precisao: NascimentoPrecisao
    raca_id: string
    raca_nome: string
    raca_ativo: boolean
    pasto_id: string
    pasto_nome: string
    pasto_fazenda: string
    pasto_ativo: boolean
    mae_id: string | null
    com_bezerro_ao_pe: boolean
    crias_ao_pe_count: number
    crias_desmamadas_count: number
    crias_legadas_count: number
    total_crias_count: number
    created_at: string
    updated_at: string
  }
  mae: {
    id: string
    codigo_identificacao?: string | null
    sexo: string
    categoria: string
    origem_cadastro: string
    numero_matriz: number | null
    raca_nome: string
    pasto_nome: string
    pasto_fazenda: string
  } | null
  nascimento_proprio: {
    parto_id: string
    mae_id: string
    data_parto: string
    origem: string
    promoveu_mae: boolean
    numero_matriz_atribuido: number | null
    operador_nome: string | null
    created_at: string
  } | null
  desmame_proprio: {
    id: string
    cria_id: string
    mae_id: string
    data_desmame: string
    operador_nome: string | null
    created_at: string
  } | null
  crias: Array<{
    id: string
    codigo_identificacao?: string | null
    sexo: string
    categoria: string
    origem_cadastro: string
    numero_matriz: number | null
    raca_nome: string
    pasto_nome: string
    pasto_fazenda: string
    dia_nascimento: number | null
    mes_nascimento: number | null
    data_nascimento_completa: string | null
    nascimento_precisao: NascimentoPrecisao
    parto_id: string | null
    desmame_id: string | null
    data_desmame: string | null
    tipo_vinculo:
      | 'AO_PE'
      | 'MATRIZ_FILHA'
      | 'DESMAMADA'
      | 'SOLTEIRO_LEGADO'
    created_at: string
  }>
  partos_como_mae: Array<{
    id: string
    data_parto: string
    origem: string
    promoveu_mae: boolean
    numero_matriz_atribuido: number | null
    operador_nome: string | null
    created_at: string
    crias: Array<{
      id: string
      codigo_identificacao?: string | null
      sexo: string
      categoria: string
      raca_nome: string
    }>
  }>
  desmames_das_crias: Array<{
    id: string
    cria_id: string
    cria_codigo_identificacao?: string | null
    cria_sexo: string
    cria_categoria: string
    data_desmame: string
    operador_nome: string | null
    created_at: string
  }>
  movimentacoes: Array<{
    id: string
    operacao_id: string
    pasto_origem_id: string
    pasto_origem_nome: string
    fazenda_origem: string
    pasto_destino_id: string
    pasto_destino_nome: string
    fazenda_destino: string
    data_movimentacao: string
    acompanhando_mae_id: string | null
    acompanhando_mae_codigo_identificacao?: string | null
    acompanhando_mae_numero_matriz: number | null
    operador_nome: string | null
    created_at: string
  }>
  vacinacoes: Array<{
    id: string
    vacina_id: string
    vacina_nome: string
    vacina_ativo: boolean
    data_aplicacao: string
    status: 'ATIVA' | 'RETIFICADA'
    confirmou_duplicidade_mesmo_dia: boolean
    motivo_correcao: string | null
    corrigido_em: string | null
    corrigido_por_nome: string | null
    substituida_por_id: string | null
    operador_nome: string | null
    created_at: string
  }>
}

export const EMPTY_FILTROS_CONSULTAS: FiltrosConsultasData = {
  pastos: [],
  fazendas: [],
  racas: [],
}

export const EMPTY_RESUMO_CONSULTAS: ResumoConsultasData = {
  totais_gerais: {
    total_animais: 0,
    matrizes: 0,
    matrizes_com_bezerro_ao_pe: 0,
    matrizes_sem_bezerro_ao_pe: 0,
    bezerros_ao_pe: 0,
    solteiros: 0,
    femeas: 0,
    machos: 0,
  },
  por_pasto: [],
  por_fazenda: [],
  eventos_totais: {
    partos: 0,
    desmames: 0,
    movimentacoes_operacoes: 0,
    movimentacoes_registros: 0,
    aplicacoes_vacina_ativas: 0,
    aplicacoes_vacina_retificadas: 0,
  },
}

export const EMPTY_CONSULTA_REBANHO: ConsultaRebanhoResponse = {
  total: 0,
  pagina: 1,
  por_pagina: 10,
  total_paginas: 1,
  itens: [],
}

export function parseFiltrosConsultas(raw: unknown): FiltrosConsultasData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return EMPTY_FILTROS_CONSULTAS
  }
  const obj = raw as Partial<FiltrosConsultasData>
  return {
    pastos: Array.isArray(obj.pastos) ? obj.pastos : [],
    fazendas: Array.isArray(obj.fazendas) ? obj.fazendas : [],
    racas: Array.isArray(obj.racas) ? obj.racas : [],
  }
}

export function parseResumoConsultas(raw: unknown): ResumoConsultasData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return EMPTY_RESUMO_CONSULTAS
  }
  const obj = raw as Partial<ResumoConsultasData>
  return {
    totais_gerais:
      obj.totais_gerais ?? EMPTY_RESUMO_CONSULTAS.totais_gerais,
    por_pasto: Array.isArray(obj.por_pasto) ? obj.por_pasto : [],
    por_fazenda: Array.isArray(obj.por_fazenda) ? obj.por_fazenda : [],
    eventos_totais:
      obj.eventos_totais ?? EMPTY_RESUMO_CONSULTAS.eventos_totais,
  }
}

export function parseConsultaRebanho(raw: unknown): ConsultaRebanhoResponse {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return EMPTY_CONSULTA_REBANHO
  }
  const obj = raw as Partial<ConsultaRebanhoResponse>
  return {
    total: typeof obj.total === 'number' ? obj.total : 0,
    pagina: typeof obj.pagina === 'number' ? obj.pagina : 1,
    por_pagina: typeof obj.por_pagina === 'number' ? obj.por_pagina : 10,
    total_paginas:
      typeof obj.total_paginas === 'number' ? obj.total_paginas : 1,
    itens: Array.isArray(obj.itens) ? obj.itens : [],
  }
}

export function parseRastreabilidadeAnimal(
  raw: unknown
): RastreabilidadeAnimalDetalhe | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null
  }
  const obj = raw as Partial<RastreabilidadeAnimalDetalhe>
  if (!obj.animal || typeof obj.animal.id !== 'string') {
    return null
  }
  return {
    animal: obj.animal,
    mae: obj.mae ?? null,
    nascimento_proprio: obj.nascimento_proprio ?? null,
    desmame_proprio: obj.desmame_proprio ?? null,
    crias: Array.isArray(obj.crias) ? obj.crias : [],
    partos_como_mae: Array.isArray(obj.partos_como_mae)
      ? obj.partos_como_mae
      : [],
    desmames_das_crias: Array.isArray(obj.desmames_das_crias)
      ? obj.desmames_das_crias
      : [],
    movimentacoes: Array.isArray(obj.movimentacoes) ? obj.movimentacoes : [],
    vacinacoes: Array.isArray(obj.vacinacoes) ? obj.vacinacoes : [],
  }
}

export function formatMesAnoMatriz(
  mes: number | null,
  ano: number | null
): string {
  if (mes == null || ano == null) return 'Não informado'
  return `${String(mes).padStart(2, '0')}/${ano}`
}

export function formatNascimentoComPrecisao(params: {
  dataCompleta: string | null
  diaNascimento: number | null
  mesNascimento: number | null
  precisao: NascimentoPrecisao
}): {
  principal: string
  observacao: string
  badgeLabel: string
} {
  if (params.precisao === 'COMPLETA_PARTO' && params.dataCompleta) {
    return {
      principal: formatIsoDatePtBr(params.dataCompleta),
      observacao: 'Data completa registrada em parto oficial',
      badgeLabel: 'Data completa',
    }
  }
  if (
    params.precisao === 'PARCIAL_DIA_MES' &&
    params.diaNascimento != null &&
    params.mesNascimento != null
  ) {
    return {
      principal: formatBirthDayMonth(
        params.diaNascimento,
        params.mesNascimento
      ),
      observacao: 'Data parcial (dia/mês) · Idade não inferida (ano ausente)',
      badgeLabel: 'Parcial · Legado',
    }
  }
  return {
    principal: 'Não informado',
    observacao: 'Registro legado sem data de nascimento · Idade não inferida',
    badgeLabel: 'Legado sem data',
  }
}

export function formatTipoVinculoCria(
  tipo: 'AO_PE' | 'MATRIZ_FILHA' | 'DESMAMADA' | 'SOLTEIRO_LEGADO'
): string {
  switch (tipo) {
    case 'AO_PE':
      return 'Bezerro ao pé'
    case 'MATRIZ_FILHA':
      return 'Matriz promovida'
    case 'DESMAMADA':
      return 'Desmamada (parto)'
    case 'SOLTEIRO_LEGADO':
    default:
      return 'Solteiro legado'
  }
}
