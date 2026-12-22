import type { Database, Tables } from '@/types/database.types'
import {
  calculateAgeInMonths,
  formatAgeInMonths,
  formatAnimalCode,
  formatBirthDayMonth,
  formatCategoriaLabel,
  formatIsoDatePtBr,
  formatSexoLabel,
  stripAnimalCodePrefix,
} from '@/lib/movimentacoes/validation'

export type AnimalRow = Tables<'animais'>
export type MovimentacaoRow = Tables<'movimentacoes'>
export type PastoOption =
  Database['public']['Functions']['ger_listar_pastos_seletor_movimentacoes']['Returns'][number]
export type RacaOption =
  Database['public']['Functions']['ger_listar_racas_seletor_movimentacoes']['Returns'][number]
export type OperadorOption =
  Database['public']['Functions']['ger_listar_operadores_seletor_movimentacoes']['Returns'][number]

export type ColumnSide = 'left' | 'right'

export interface PastureCardGroup {
  /** ID do animal principal do cartão (matriz, solteiro ou, defensivamente, cria órfã) */
  id: string
  animal: AnimalRow
  /** Identificação operacional exibida no topo do cartão (ex.: "800" ou "#M00001") */
  operationalId: string
  /** Nome da raça já resolvido */
  racaNome: string
  /** Crias ao pé agrupadas sob esta matriz */
  crias: AnimalRow[]
  /** Número da mãe (quando o animal principal possui mae_id resolvido) */
  maeNumero: number | null
  /** ID curto da mãe (fallback quando mae_id existe mas sem numero_matriz) */
  maeShortId: string | null
  /** Quantidade total de animais representados por este cartão (1 + crias.length) */
  totalAnimals: number
  /** Somente MATRIZ e SOLTEIRO podem ser arrastados/movimentados diretamente */
  isDraggable: boolean
  /** Caso defensivo: cria ao pé encontrada sem a matriz no mesmo pasto */
  isOrphanCalf: boolean
  /** Índice de busca normalizado pré-computado para filtragem rápida em grandes volumes */
  searchHaystack: string
  /** Índice de busca individual por cria agrupada para destacar resultados em crias */
  calfSearchEntries: Array<{ calfId: string; haystack: string }>
}

export interface FilteredPastureCardGroup {
  group: PastureCardGroup
  /** IDs das crias agrupadas que corresponderam diretamente à busca ativa */
  matchedCalfIds: string[]
  /** Indica se o termo de busca atingiu especificamente alguma cria agrupada */
  matchedByCalf: boolean
}

export interface PastureFilterResult {
  items: FilteredPastureCardGroup[]
  matchedAnimalsCount: number
  matchedCardsCount: number
}

export interface PendingVisualTransfer {
  group: PastureCardGroup
  sourceSide: ColumnSide
  targetSide: ColumnSide
  sourcePasture: PastoOption
  targetPasture: PastoOption
  idempotencyKey: string
  dataMovimentacao: string
}

/**
 * Normaliza texto para pesquisa rápida (minúsculas, sem acentos, espaços colapsados).
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Identificação operacional curta do animal.
 * - Matriz com número: "800"
 * - Demais animais: "#M00001" / "#F00002"
 */
export function formatOperationalAnimalId(
  animal: Pick<AnimalRow, 'id' | 'codigo_identificacao' | 'categoria' | 'numero_matriz'>
): string {
  if (animal.categoria === 'MATRIZ' && animal.numero_matriz != null) {
    return String(animal.numero_matriz)
  }
  return formatAnimalCode(animal)
}

/**
 * Rótulo completo inequívoco de pasto (evita ambiguidade entre fazendas com pastos de mesmo nome).
 * Exemplo: "FAZENDA BOA VISTA — PASTO 01"
 */
export function formatPastureDisplayLabel(
  pasto: Pick<PastoOption, 'fazenda' | 'nome' | 'ativo'> | null | undefined
): string {
  if (!pasto) return 'Selecione um pasto'
  const base = `${pasto.fazenda} — ${pasto.nome}`
  return pasto.ativo ? base : `${base} (Inativo)`
}

/**
 * Texto compacto da linha secundária de crias para uma matriz.
 */
export function formatCalvesSummaryLabel(count: number): string {
  if (count <= 0) return 'Sem cria'
  if (count === 1) return '1 cria'
  return `${count} crias`
}

/**
 * Texto compacto com data de nascimento e idade em meses da cria.
 * Exemplos: "Nasc.: 15/04/2026 (8 meses)", "Nasc.: 15/04 (sem ano)" ou "Nasc.: não informada".
 */
export function formatCalfBirthWithAge(
  cria: Pick<AnimalRow, 'dia_nascimento' | 'mes_nascimento'>,
  birthIsoDate: string | null | undefined,
  referenceIsoDate?: string
): string {
  if (birthIsoDate) {
    const ageMonths = calculateAgeInMonths(birthIsoDate, referenceIsoDate)
    if (ageMonths !== null) {
      return `Nasc.: ${formatIsoDatePtBr(birthIsoDate)} (${formatAgeInMonths(ageMonths)})`
    }
    return `Nasc.: ${formatIsoDatePtBr(birthIsoDate)}`
  }

  if (cria.dia_nascimento != null && cria.mes_nascimento != null) {
    return `Nasc.: ${formatBirthDayMonth(cria.dia_nascimento, cria.mes_nascimento)} (sem ano)`
  }

  return 'Nasc.: não informada'
}

/**
 * Gera UUID v4 para idempotência das movimentações.
 */
export function generateTransferIdempotencyKey(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16)
    const val = char === 'x' ? rand : (rand & 0x3) | 0x8
    return val.toString(16)
  })
}

/**
 * Agrupa os animais de um pasto em cartões compactos de alta densidade:
 * - Matrizes agrupam suas crias ao pé (BEZERRO_AO_PE) vinculadas por mae_id.
 * - Solteiros são exibidos individualmente.
 * - Contagem total considera TODOS os animais (matriz + crias ao pé + solteiros).
 * - Ordenação determinística e previsível priorizando identificação operacional.
 */
export function buildPastureCardGroups(
  animals: AnimalRow[],
  racaMap: Map<string, RacaOption>,
  externalMotherNumberMap?: Map<string, number | null>,
  externalMotherCodeMap?: Map<string, string | null>,
  calfBirthDateMap?: Map<string, string>
): {
  groups: PastureCardGroup[]
  totalAnimals: number
  matricesCount: number
  solteirosCount: number
  calvesCount: number
} {
  const localMotherMap = new Map<string, number | null>()
  const localMotherCodeMap = new Map<string, string | null>()
  const calvesByMaeId = new Map<string, AnimalRow[]>()
  const matrices: AnimalRow[] = []
  const solteiros: AnimalRow[] = []
  const allCalves: AnimalRow[] = []

  for (const animal of animals) {
    if (animal.categoria === 'MATRIZ') {
      matrices.push(animal)
      localMotherMap.set(animal.id, animal.numero_matriz)
      localMotherCodeMap.set(animal.id, formatAnimalCode(animal))
    } else if (animal.categoria === 'BEZERRO_AO_PE') {
      allCalves.push(animal)
      if (animal.mae_id) {
        const list = calvesByMaeId.get(animal.mae_id)
        if (list) {
          list.push(animal)
        } else {
          calvesByMaeId.set(animal.mae_id, [animal])
        }
      }
    } else {
      solteiros.push(animal)
      if (animal.sexo === 'F') {
        localMotherCodeMap.set(animal.id, formatAnimalCode(animal))
      }
    }
  }

  // Ordenação determinística das matrizes pelo número operacional (crescente)
  matrices.sort((a, b) => {
    const numA = a.numero_matriz ?? Number.MAX_SAFE_INTEGER
    const numB = b.numero_matriz ?? Number.MAX_SAFE_INTEGER
    if (numA !== numB) return numA - numB
    return formatAnimalCode(a).localeCompare(formatAnimalCode(b))
  })

  // Ordenação determinística dos solteiros pelo código permanente (#M00001 / #F00002)
  solteiros.sort((a, b) => {
    const idA = formatAnimalCode(a)
    const idB = formatAnimalCode(b)
    if (idA !== idB) return idA.localeCompare(idB)
    return a.id.localeCompare(b.id)
  })

  const consumedCalfIds = new Set<string>()
  const groups: PastureCardGroup[] = []

  const resolveRacaName = (racaId: string): string => {
    const raca = racaMap.get(racaId)
    if (!raca) return 'Raça não localizada'
    return raca.ativo ? raca.nome : `${raca.nome} (Inativa)`
  }

  const resolveMotherNumber = (maeId: string | null): number | null => {
    if (!maeId) return null
    if (localMotherMap.has(maeId)) {
      return localMotherMap.get(maeId) ?? null
    }
    if (externalMotherNumberMap?.has(maeId)) {
      return externalMotherNumberMap.get(maeId) ?? null
    }
    return null
  }

  const resolveMotherCode = (maeId: string | null): string | null => {
    if (!maeId) return null
    if (localMotherCodeMap.has(maeId)) {
      return localMotherCodeMap.get(maeId) ?? null
    }
    if (externalMotherCodeMap?.has(maeId)) {
      return externalMotherCodeMap.get(maeId) ?? null
    }
    return null
  }

  const buildCalfHaystack = (
    calf: AnimalRow,
    motherNumber: number | null,
    motherCode: string | null
  ): string => {
    const animalCode = formatAnimalCode(calf)
    const rawCode = stripAnimalCodePrefix(animalCode)
    const racaNome = resolveRacaName(calf.raca_id)
    const sexoLabel = formatSexoLabel(calf.sexo)
    const birthIso = calfBirthDateMap?.get(calf.id)
    const parts = [
      animalCode,
      rawCode,
      racaNome,
      sexoLabel,
      calf.sexo,
      'bezerro ao pe',
      'cria ao pe',
      'cria',
      birthIso ? formatIsoDatePtBr(birthIso) : '',
    ]
    if (motherNumber != null) {
      parts.push(`mae ${motherNumber}`, `matriz ${motherNumber}`, String(motherNumber))
    }
    if (motherCode) {
      parts.push(motherCode, stripAnimalCodePrefix(motherCode))
    }
    return normalizeSearchText(parts.join(' '))
  }

  // 1. Cartões de Matrizes (com crias agrupadas)
  for (const matriz of matrices) {
    const rawCalves = calvesByMaeId.get(matriz.id) ?? []
    const sortedCalves = [...rawCalves].sort((a, b) => {
      const cmpCreated = a.created_at.localeCompare(b.created_at)
      if (cmpCreated !== 0) return cmpCreated
      return formatAnimalCode(a).localeCompare(formatAnimalCode(b))
    })

    for (const c of sortedCalves) {
      consumedCalfIds.add(c.id)
    }

    const operationalId = formatOperationalAnimalId(matriz)
    const matrizCode = formatAnimalCode(matriz)
    const racaNome = resolveRacaName(matriz.raca_id)
    const maeNumero = resolveMotherNumber(matriz.mae_id)
    const maeShortId = resolveMotherCode(matriz.mae_id)
    const calvesSummary = formatCalvesSummaryLabel(sortedCalves.length)
    const calfSearchEntries = sortedCalves.map((c) => ({
      calfId: c.id,
      haystack: buildCalfHaystack(c, matriz.numero_matriz, matrizCode),
    }))

    const selfParts = [
      operationalId,
      matriz.numero_matriz != null ? `matriz ${matriz.numero_matriz} n ${matriz.numero_matriz}` : '',
      matrizCode,
      stripAnimalCodePrefix(matrizCode),
      racaNome,
      formatSexoLabel(matriz.sexo),
      matriz.sexo,
      formatCategoriaLabel(matriz.categoria),
      calvesSummary,
      sortedCalves.length >= 2 ? 'gemeos' : '',
      maeNumero != null ? `mae ${maeNumero} ${maeNumero}` : '',
      maeShortId ?? '',
      stripAnimalCodePrefix(maeShortId),
    ]

    groups.push({
      id: matriz.id,
      animal: matriz,
      operationalId,
      racaNome,
      crias: sortedCalves,
      maeNumero,
      maeShortId,
      totalAnimals: 1 + sortedCalves.length,
      isDraggable: true,
      isOrphanCalf: false,
      searchHaystack: normalizeSearchText(selfParts.join(' ')),
      calfSearchEntries,
    })
  }

  // 2. Cartões de Solteiros
  for (const solteiro of solteiros) {
    const operationalId = formatOperationalAnimalId(solteiro)
    const racaNome = resolveRacaName(solteiro.raca_id)
    const maeNumero = resolveMotherNumber(solteiro.mae_id)
    const maeShortId = resolveMotherCode(solteiro.mae_id)

    const selfParts = [
      operationalId,
      stripAnimalCodePrefix(operationalId),
      racaNome,
      formatSexoLabel(solteiro.sexo),
      solteiro.sexo,
      formatCategoriaLabel(solteiro.categoria),
      maeNumero != null ? `mae ${maeNumero} matriz ${maeNumero} ${maeNumero}` : '',
      maeShortId ?? '',
      stripAnimalCodePrefix(maeShortId),
    ]

    groups.push({
      id: solteiro.id,
      animal: solteiro,
      operationalId,
      racaNome,
      crias: [],
      maeNumero,
      maeShortId,
      totalAnimals: 1,
      isDraggable: true,
      isOrphanCalf: false,
      searchHaystack: normalizeSearchText(selfParts.join(' ')),
      calfSearchEntries: [],
    })
  }

  // 3. Defensivo: crias ao pé sem matriz presente no mesmo pasto (não arrastáveis)
  const orphanCalves = allCalves
    .filter((c) => !consumedCalfIds.has(c.id))
    .sort((a, b) => formatAnimalCode(a).localeCompare(formatAnimalCode(b)))

  for (const calf of orphanCalves) {
    const operationalId = formatOperationalAnimalId(calf)
    const racaNome = resolveRacaName(calf.raca_id)
    const maeNumero = resolveMotherNumber(calf.mae_id)
    const maeShortId = resolveMotherCode(calf.mae_id)

    groups.push({
      id: calf.id,
      animal: calf,
      operationalId,
      racaNome,
      crias: [],
      maeNumero,
      maeShortId,
      totalAnimals: 1,
      isDraggable: false,
      isOrphanCalf: true,
      searchHaystack: buildCalfHaystack(calf, maeNumero, maeShortId),
      calfSearchEntries: [],
    })
  }

  return {
    groups,
    totalAnimals: animals.length,
    matricesCount: matrices.length,
    solteirosCount: solteiros.length,
    calvesCount: allCalves.length,
  }
}

/**
 * Filtra os cartões de um pasto pela busca rápida independente.
 * Suporta múltiplos termos (AND) e localiza tanto o animal principal quanto crias agrupadas.
 */
export function filterPastureCardGroups(
  groups: PastureCardGroup[],
  rawQuery: string
): PastureFilterResult {
  const normalizedQuery = normalizeSearchText(rawQuery)
  if (!normalizedQuery) {
    let totalAnimals = 0
    for (const g of groups) totalAnimals += g.totalAnimals
    return {
      items: groups.map((group) => ({
        group,
        matchedCalfIds: [],
        matchedByCalf: false,
      })),
      matchedAnimalsCount: totalAnimals,
      matchedCardsCount: groups.length,
    }
  }

  const tokens = normalizedQuery.split(' ').filter(Boolean)
  const items: FilteredPastureCardGroup[] = []
  let matchedAnimalsCount = 0

  for (const group of groups) {
    const matchedCalfIds: string[] = []
    for (const calfEntry of group.calfSearchEntries) {
      const calfMatchesAll = tokens.every((tok) =>
        calfEntry.haystack.includes(tok)
      )
      if (calfMatchesAll) {
        matchedCalfIds.push(calfEntry.calfId)
      }
    }

    const selfMatchesAll = tokens.every((tok) =>
      group.searchHaystack.includes(tok)
    )

    // Também permite combinar atributos da mãe com atributos da cria (ex.: "nelore cria")
    let combinedMatches = false
    if (!selfMatchesAll && matchedCalfIds.length === 0 && group.calfSearchEntries.length > 0) {
      for (const calfEntry of group.calfSearchEntries) {
        const merged = `${group.searchHaystack} ${calfEntry.haystack}`
        if (tokens.every((tok) => merged.includes(tok))) {
          matchedCalfIds.push(calfEntry.calfId)
          combinedMatches = true
        }
      }
    }

    if (selfMatchesAll || matchedCalfIds.length > 0 || combinedMatches) {
      items.push({
        group,
        matchedCalfIds,
        matchedByCalf: matchedCalfIds.length > 0 && !selfMatchesAll,
      })
      matchedAnimalsCount += group.totalAnimals
    }
  }

  return {
    items,
    matchedAnimalsCount,
    matchedCardsCount: items.length,
  }
}

/**
 * Valida se uma movimentação visual entre pasto de origem e destino é permitida.
 */
export function validateVisualTransferTarget(params: {
  sourcePasture: PastoOption | null
  targetPasture: PastoOption | null
  animalCategoria?: string | null
}): string | null {
  if (!params.sourcePasture) {
    return 'Selecione o pasto de origem.'
  }
  if (!params.targetPasture) {
    return 'Selecione o pasto de destino antes de movimentar o animal.'
  }
  if (params.sourcePasture.id === params.targetPasture.id) {
    return 'Não é permitido movimentar animais quando origem e destino são iguais. Selecione pastos diferentes.'
  }
  if (!params.targetPasture.ativo) {
    return 'O pasto de destino está inativo. Selecione um pasto ativo elegível para movimentação.'
  }
  if (params.animalCategoria === 'BEZERRO_AO_PE') {
    return 'Crias ao pé não podem ser movimentadas individualmente. Realize a movimentação através da matriz correspondente (ou registre o desmame antes).'
  }
  return null
}
