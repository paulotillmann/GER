import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'
import type { AnimalRow } from '@/lib/movimentacoes/visual'

const PASTURE_FETCH_CHUNK_SIZE = 1000
const MAX_PARALLEL_CHUNK_REQUESTS = 3
const MOTHER_LOOKUP_CHUNK_SIZE = 200
const DEFAULT_TRANSFER_TIMEOUT_MS = 15000

export interface PastureLoadResult {
  animals: AnimalRow[]
  totalCount: number
  motherNumbers: Map<string, number | null>
  motherCodes: Map<string, string | null>
  calfBirthDates: Map<string, string>
  elapsedMs: number
}

export interface PastureLoadOptions {
  /** Mapa já conhecido de mães (id -> numero_matriz) para evitar consultas redundantes */
  knownMotherNumbers?: Map<string, number | null>
  /** Mapa já conhecido de códigos das mães (id -> codigo_identificacao) */
  knownMotherCodes?: Map<string, string | null>
  /** Callback opcional de progresso em pastos com mais de 1.000 animais */
  onProgress?: (loaded: number, total: number) => void
  /** Função que retorna true se a requisição foi substituída por uma seleção mais recente */
  isStale?: () => boolean
}

/**
 * Carrega exclusivamente os animais do pasto selecionado (usa idx_animais_pasto_id),
 * com paginação incremental automática acima de 1.000 registros (limite PostgREST)
 * e resolução em lote (zero N+1) do número das mães de animais solteiros.
 */
export async function fetchAnimalsByPasture(
  supabase: SupabaseClient<Database>,
  pastoId: string,
  options: PastureLoadOptions = {}
): Promise<PastureLoadResult> {
  const startedAt =
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  const { knownMotherNumbers, knownMotherCodes, onProgress, isStale } = options

  // 1ª página + contagem exata do pasto
  const firstRes = await supabase
    .from('animais')
    .select('*', { count: 'exact' })
    .eq('pasto_id', pastoId)
    .eq('ativo', true)
    .order('numero_matriz', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
    .range(0, PASTURE_FETCH_CHUNK_SIZE - 1)

  if (firstRes.error) {
    throw firstRes.error
  }

  const firstRows = firstRes.data ?? []
  const totalCount = firstRes.count ?? firstRows.length

  if (isStale?.()) {
    return {
      animals: [],
      totalCount: 0,
      motherNumbers: new Map(),
      motherCodes: new Map(),
      calfBirthDates: new Map(),
      elapsedMs: 0,
    }
  }

  onProgress?.(firstRows.length, totalCount)

  const byId = new Map<string, AnimalRow>()
  for (const row of firstRows) {
    byId.set(row.id, row)
  }

  // Carregamento incremental em lotes controlados se o pasto tiver > 1.000 animais
  if (totalCount > PASTURE_FETCH_CHUNK_SIZE && firstRows.length > 0) {
    const ranges: Array<[number, number]> = []
    for (
      let offset = PASTURE_FETCH_CHUNK_SIZE;
      offset < totalCount;
      offset += PASTURE_FETCH_CHUNK_SIZE
    ) {
      ranges.push([offset, Math.min(offset + PASTURE_FETCH_CHUNK_SIZE - 1, totalCount - 1)])
    }

    for (let i = 0; i < ranges.length; i += MAX_PARALLEL_CHUNK_REQUESTS) {
      if (isStale?.()) {
        return {
          animals: [],
          totalCount: 0,
          motherNumbers: new Map(),
          motherCodes: new Map(),
          calfBirthDates: new Map(),
          elapsedMs: 0,
        }
      }

      const batch = ranges.slice(i, i + MAX_PARALLEL_CHUNK_REQUESTS)
      const batchResults = await Promise.all(
        batch.map(([from, to]) =>
          supabase
            .from('animais')
            .select('*')
            .eq('pasto_id', pastoId)
            .eq('ativo', true)
            .order('numero_matriz', { ascending: true, nullsFirst: false })
            .order('created_at', { ascending: false })
            .range(from, to)
        )
      )

      for (const res of batchResults) {
        if (res.error) {
          throw res.error
        }
        for (const row of res.data ?? []) {
          byId.set(row.id, row)
        }
      }

      onProgress?.(Math.min(byId.size, totalCount), totalCount)
    }
  }

  const animals = Array.from(byId.values())

  // Coletar mães externas (ex.: solteiro desmamado cuja mãe está em outro pasto) sem N+1
  const motherNumbers = new Map<string, number | null>()
  const motherCodes = new Map<string, string | null>()
  const localIds = new Set<string>()
  for (const a of animals) {
    localIds.add(a.id)
    if (a.categoria === 'MATRIZ') {
      motherNumbers.set(a.id, a.numero_matriz)
    }
    if (a.sexo === 'F') {
      motherCodes.set(a.id, a.codigo_identificacao)
    }
  }

  const missingMotherIds: string[] = []
  const missingSet = new Set<string>()
  for (const a of animals) {
    if (!a.mae_id) continue
    if (localIds.has(a.mae_id)) continue
    if (knownMotherNumbers?.has(a.mae_id) && knownMotherCodes?.has(a.mae_id)) {
      motherNumbers.set(a.mae_id, knownMotherNumbers.get(a.mae_id) ?? null)
      motherCodes.set(a.mae_id, knownMotherCodes.get(a.mae_id) ?? null)
      continue
    }
    if (!missingSet.has(a.mae_id)) {
      missingSet.add(a.mae_id)
      missingMotherIds.push(a.mae_id)
    }
  }

  for (
    let i = 0;
    i < missingMotherIds.length;
    i += MOTHER_LOOKUP_CHUNK_SIZE
  ) {
    if (isStale?.()) break
    const chunk = missingMotherIds.slice(i, i + MOTHER_LOOKUP_CHUNK_SIZE)
    const maeRes = await supabase
      .from('animais')
      .select('id, numero_matriz, codigo_identificacao')
      .in('id', chunk)

    if (!maeRes.error && maeRes.data) {
      for (const m of maeRes.data) {
        motherNumbers.set(m.id, m.numero_matriz)
        motherCodes.set(m.id, m.codigo_identificacao)
      }
    }
  }

  const calfBirthDates = new Map<string, string>()
  const hasCalvesInPasture = animals.some((a) => a.categoria === 'BEZERRO_AO_PE')
  if (hasCalvesInPasture && !isStale?.()) {
    let offset = 0
    while (!isStale?.()) {
      const origensRes = await supabase
        .rpc('ger_listar_origens_nascimento_movimentacoes', {
          p_pasto_id: pastoId,
        })
        .range(offset, offset + PASTURE_FETCH_CHUNK_SIZE - 1)

      if (origensRes.error) {
        if (origensRes.error.code === '42501') {
          throw origensRes.error
        }
        break
      }

      const rows = origensRes.data ?? []
      for (const row of rows) {
        calfBirthDates.set(row.cria_id, row.data_parto)
      }
      if (rows.length < PASTURE_FETCH_CHUNK_SIZE) {
        break
      }
      offset += PASTURE_FETCH_CHUNK_SIZE
    }
  }

  const finishedAt =
    typeof performance !== 'undefined' ? performance.now() : Date.now()

  return {
    animals,
    totalCount: Math.max(animals.length, totalCount),
    motherNumbers,
    motherCodes,
    calfBirthDates,
    elapsedMs: Math.round((finishedAt - startedAt) * 10) / 10,
  }
}

export interface TransferRpcPayload {
  operacao_id?: string
  movimentacao_principal_id?: string
  animal_id?: string
  categoria?: string
  numero_matriz?: number | null
  pasto_origem_id?: string
  pasto_destino_id?: string
  data_movimentacao?: string
  quantidade_animais?: number
  crias_acompanhantes_ids?: string[]
  movimentacoes_ids?: string[]
  idempotente?: boolean
}

export type TransferReconciliationResult =
  | {
      status: 'COMMITTED'
      operacaoId: string
      quantidadeAnimais: number
      criasCount: number
    }
  | {
      status: 'MOVED_BY_OTHER'
      currentPastoId: string
    }
  | {
      status: 'NOT_COMMITTED'
    }
  | {
      status: 'UNREACHABLE'
      message: string
    }

/**
 * Classifica se um erro retornado pela chamada RPC representa falha de transporte /
 * timeout / resposta inconclusiva (exigindo reconciliação de estado antes de reenvio).
 */
export function isUncertainTransportError(error: unknown): boolean {
  if (!error) return false
  const errObj = error as { code?: string; message?: string; name?: string; status?: number }
  // Erros determinísticos do PostgreSQL NÃO são inconclusivos
  if (
    typeof errObj.code === 'string' &&
    /^(42501|23514|23505|22023|P0002|22P02|23503)$/.test(errObj.code)
  ) {
    return false
  }
  if (typeof errObj.status === 'number' && [502, 503, 504, 408].includes(errObj.status)) {
    return true
  }
  const msg = `${errObj.name ?? ''} ${errObj.message ?? ''}`.toLowerCase()
  return (
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('aborterror') ||
    msg.includes('aborted') ||
    msg.includes('fetch') ||
    msg.includes('offline') ||
    msg.includes('econnreset')
  )
}

/**
 * Verifica no backend o estado real de uma movimentação após timeout ou falha de comunicação,
 * consultando a chave de idempotência em public.movimentacoes e o pasto atual do animal.
 */
export async function verifyMovementByIdempotencyKey(
  supabase: SupabaseClient<Database>,
  params: {
    chaveIdempotencia: string
    animalId: string
    expectedOriginPastureId: string
  }
): Promise<TransferReconciliationResult> {
  try {
    const [movRes, animalRes] = await Promise.all([
      supabase
        .from('movimentacoes')
        .select('id, operacao_id, animal_id, acompanhando_mae_id')
        .eq('chave_idempotencia', params.chaveIdempotencia),
      supabase
        .from('animais')
        .select('id, pasto_id')
        .eq('id', params.animalId)
        .maybeSingle(),
    ])

    if (movRes.error || animalRes.error) {
      const err = movRes.error ?? animalRes.error
      return {
        status: 'UNREACHABLE',
        message:
          err?.message ??
          'Não foi possível consultar o servidor para confirmar o estado da operação.',
      }
    }

    const movRows = movRes.data ?? []
    if (movRows.length > 0) {
      const principal =
        movRows.find((r) => r.acompanhando_mae_id === null) ?? movRows[0]
      const criasCount = movRows.filter(
        (r) => r.acompanhando_mae_id !== null
      ).length
      return {
        status: 'COMMITTED',
        operacaoId: principal.operacao_id,
        quantidadeAnimais: movRows.length,
        criasCount,
      }
    }

    const currentAnimal = animalRes.data
    if (
      currentAnimal &&
      currentAnimal.pasto_id !== params.expectedOriginPastureId
    ) {
      return {
        status: 'MOVED_BY_OTHER',
        currentPastoId: currentAnimal.pasto_id,
      }
    }

    return { status: 'NOT_COMMITTED' }
  } catch (err) {
    return {
      status: 'UNREACHABLE',
      message:
        err instanceof Error
          ? err.message
          : 'Sem comunicação com o servidor para verificar a operação.',
    }
  }
}

/**
 * Executa a RPC oficial ger_registrar_movimentacao com proteção de timeout.
 */
export async function executeVisualMovementRpc(
  supabase: SupabaseClient<Database>,
  params: {
    animalId: string
    pastoDestinoId: string
    chaveIdempotencia: string
    dataMovimentacao: string
    pastoOrigemEsperadoId: string
  },
  timeoutMs = DEFAULT_TRANSFER_TIMEOUT_MS
): Promise<{
  data: TransferRpcPayload | null
  error: { code?: string; message?: string; status?: number } | null
  timedOut: boolean
}> {
  let timeoutHandle: ReturnType<typeof setTimeout> | null = null

  const timeoutPromise = new Promise<{
    data: null
    error: { message: string }
    timedOut: true
  }>((resolve) => {
    timeoutHandle = setTimeout(() => {
      resolve({
        data: null,
        error: {
          message:
            'Tempo limite excedido ao aguardar resposta do servidor (timeout).',
        },
        timedOut: true,
      })
    }, timeoutMs)
  })

  const rpcPromise = (async () => {
    try {
      const { data, error } = await supabase.rpc('ger_registrar_movimentacao', {
        p_animal_id: params.animalId,
        p_pasto_destino_id: params.pastoDestinoId,
        p_chave_idempotencia: params.chaveIdempotencia,
        p_data_movimentacao: params.dataMovimentacao,
        p_pasto_origem_esperado_id: params.pastoOrigemEsperadoId,
      })
      if (error) {
        return { data: null, error, timedOut: false as const }
      }
      const payload =
        data && typeof data === 'object' && !Array.isArray(data)
          ? (data as TransferRpcPayload)
          : null
      return { data: payload, error: null, timedOut: false as const }
    } catch (err) {
      return {
        data: null,
        error: {
          message:
            err instanceof Error
              ? err.message
              : 'Falha de comunicação com o servidor.',
        },
        timedOut: false as const,
      }
    }
  })()

  try {
    const result = await Promise.race([rpcPromise, timeoutPromise])
    return result
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle)
  }
}
