export type LimpezaTableKey =
  | 'pastos'
  | 'racas'
  | 'vacinas'
  | 'animais'
  | 'partos'
  | 'desmames'
  | 'movimentacoes'
  | 'aplicacoes_vacina'

export type LimpezaTableGroup = 'CADASTROS' | 'OPERACIONAIS'

export interface LimpezaTableDefinition {
  key: LimpezaTableKey
  label: string
  tableName: string
  group: LimpezaTableGroup
  description: string
  /** Tabelas que precisam ser excluídas junto por integridade referencial (FK). */
  requires: readonly LimpezaTableKey[]
  /** Se true, zera os contadores sequenciais de Animais e Matrizes automaticamente. */
  resetsCounters?: boolean
}

export const LIMPEZA_TABLES: readonly LimpezaTableDefinition[] = [
  {
    key: 'pastos',
    label: 'Pastos',
    tableName: 'public.pastos',
    group: 'CADASTROS',
    description: 'Cadastro de pastos e fazendas vinculadas.',
    requires: ['animais', 'movimentacoes'],
  },
  {
    key: 'racas',
    label: 'Raças',
    tableName: 'public.racas',
    group: 'CADASTROS',
    description: 'Cadastro de raças utilizadas nos animais.',
    requires: ['animais'],
  },
  {
    key: 'vacinas',
    label: 'Vacinas',
    tableName: 'public.vacinas',
    group: 'CADASTROS',
    description: 'Catálogo de vacinas cadastradas.',
    requires: ['aplicacoes_vacina'],
  },
  {
    key: 'animais',
    label: 'Animais',
    tableName: 'public.animais',
    group: 'CADASTROS',
    description:
      'Matrizes, bezerros ao pé e gado solteiro (zera os contadores de Animais e Matrizes).',
    requires: ['partos', 'desmames', 'movimentacoes', 'aplicacoes_vacina'],
    resetsCounters: true,
  },
  {
    key: 'partos',
    label: 'Nascimentos (Partos e vínculo de crias)',
    tableName: 'public.partos · public.crias_parto',
    group: 'OPERACIONAIS',
    description: 'Eventos de parto e vínculos entre parto e crias registradas.',
    requires: [],
  },
  {
    key: 'desmames',
    label: 'Desmames',
    tableName: 'public.desmames',
    group: 'OPERACIONAIS',
    description: 'Histórico de transições de desmame registradas.',
    requires: [],
  },
  {
    key: 'movimentacoes',
    label: 'Movimentações',
    tableName: 'public.movimentacoes',
    group: 'OPERACIONAIS',
    description: 'Histórico de transferências de animais entre pastos.',
    requires: [],
  },
  {
    key: 'aplicacoes_vacina',
    label: 'Vacinações',
    tableName: 'public.aplicacoes_vacina',
    group: 'OPERACIONAIS',
    description: 'Registros e retificações de aplicações de vacinas.',
    requires: [],
  },
] as const

export const LIMPEZA_TABLE_MAP: ReadonlyMap<
  LimpezaTableKey,
  LimpezaTableDefinition
> = new Map(LIMPEZA_TABLES.map((t) => [t.key, t]))

export interface ResumoLimpezaDados {
  counts: Record<LimpezaTableKey, number>
  criasParto: number
  contadorMatriz: number
  contadorAnimal: number
}

export interface ResultadoLimpezaDados {
  tabelas: string[]
  excluidos: Record<string, number>
  totalExcluido: number
  contadoresZerados: boolean
}

function toSafeNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

export function parseResumoLimpezaDados(raw: unknown): ResumoLimpezaDados {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {}

  return {
    counts: {
      pastos: toSafeNumber(obj.pastos),
      racas: toSafeNumber(obj.racas),
      vacinas: toSafeNumber(obj.vacinas),
      animais: toSafeNumber(obj.animais),
      partos: toSafeNumber(obj.partos),
      desmames: toSafeNumber(obj.desmames),
      movimentacoes: toSafeNumber(obj.movimentacoes),
      aplicacoes_vacina: toSafeNumber(obj.aplicacoes_vacina),
    },
    criasParto: toSafeNumber(obj.crias_parto),
    contadorMatriz: toSafeNumber(obj.contador_matriz),
    contadorAnimal: toSafeNumber(obj.contador_animal),
  }
}

export function parseResultadoLimpeza(raw: unknown): ResultadoLimpezaDados {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {}
  const excluidosRaw =
    obj.excluidos &&
    typeof obj.excluidos === 'object' &&
    !Array.isArray(obj.excluidos)
      ? (obj.excluidos as Record<string, unknown>)
      : {}
  const excluidos: Record<string, number> = {}
  for (const [key, val] of Object.entries(excluidosRaw)) {
    excluidos[key] = toSafeNumber(val)
  }

  return {
    tabelas: Array.isArray(obj.tabelas)
      ? obj.tabelas.filter((t): t is string => typeof t === 'string')
      : [],
    excluidos,
    totalExcluido: toSafeNumber(obj.total_excluido),
    contadoresZerados: Boolean(obj.contadores_zerados),
  }
}

/**
 * Expande recursivamente uma lista de tabelas incluindo todas as dependentes obrigatórias.
 */
export function expandSelectionWithDependents(
  initial: Iterable<LimpezaTableKey>
): Set<LimpezaTableKey> {
  const result = new Set<LimpezaTableKey>(initial)
  const queue: LimpezaTableKey[] = Array.from(result)

  while (queue.length > 0) {
    const key = queue.shift()!
    const def = LIMPEZA_TABLE_MAP.get(key)
    if (!def) continue
    for (const req of def.requires) {
      if (!result.has(req)) {
        result.add(req)
        queue.push(req)
      }
    }
  }

  return result
}

/**
 * Retorna os rótulos das tabelas atualmente selecionadas que exigem `targetKey`.
 */
export function getBlockingParents(
  targetKey: LimpezaTableKey,
  selected: ReadonlySet<LimpezaTableKey>
): LimpezaTableDefinition[] {
  const blockers: LimpezaTableDefinition[] = []
  for (const key of selected) {
    if (key === targetKey) continue
    const deps = expandSelectionWithDependents([key])
    deps.delete(key)
    if (deps.has(targetKey)) {
      const def = LIMPEZA_TABLE_MAP.get(key)
      if (def) blockers.push(def)
    }
  }
  return blockers
}

export function getTableRowCount(
  key: LimpezaTableKey,
  resumo: ResumoLimpezaDados
): number {
  if (key === 'partos') {
    return resumo.counts.partos + resumo.criasParto
  }
  return resumo.counts[key]
}
