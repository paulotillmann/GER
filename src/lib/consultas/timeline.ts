import {
  formatAnimalCode,
  formatCategoriaLabel,
  formatIsoDatePtBr,
  formatMesAnoMatriz,
  formatSexoLabel,
  formatShortEventId,
  type RastreabilidadeAnimalDetalhe,
} from '@/lib/consultas/types'

export type TimelinePrecision =
  | 'COMPLETA'
  | 'MES_ANO'
  | 'PARCIAL_SEM_ANO'
  | 'SEM_DATA'

export type TimelineEntryType =
  | 'PARTO'
  | 'DESMAME'
  | 'MOVIMENTACAO'
  | 'VACINACAO'
  | 'MATRIZ'
  | 'CADASTRO'

export interface TimelineEntry {
  key: string
  data: string
  precisao: TimelinePrecision
  precisaoLabel: string
  sortYear: number | null
  sortMonth: number | null
  sortDay: number | null
  causalRank: number
  recordedAt: string
  tipo: TimelineEntryType
  titulo: string
  subtitulo: string
  detalhe: string
  badge: string
  badgeBg: string
  badgeColor: string
}

export interface AnimalTimelineResult {
  cronologicos: TimelineEntry[]
  legadosSemAno: TimelineEntry[]
  totalEventos: number
}

interface ParsedIsoDate {
  year: number
  month: number
  day: number
}

function parseIsoDateParts(iso: string | null | undefined): ParsedIsoDate | null {
  if (!iso || typeof iso !== 'string') return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null
  }
  return { year, month, day }
}

function compareRecordedAtDesc(a: string, b: string): number {
  const ta = Date.parse(a)
  const tb = Date.parse(b)
  if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) {
    return tb - ta
  }
  return b.localeCompare(a)
}

function compareChronologicalDesc(a: TimelineEntry, b: TimelineEntry): number {
  const yearDiff = (b.sortYear ?? -1) - (a.sortYear ?? -1)
  if (yearDiff !== 0) return yearDiff

  const monthDiff = (b.sortMonth ?? -1) - (a.sortMonth ?? -1)
  if (monthDiff !== 0) return monthDiff

  const aHasDay = a.sortDay !== null
  const bHasDay = b.sortDay !== null
  if (aHasDay !== bHasDay) {
    return aHasDay ? -1 : 1
  }
  if (aHasDay && bHasDay) {
    const dayDiff = (b.sortDay as number) - (a.sortDay as number)
    if (dayDiff !== 0) return dayDiff
  }

  const causalDiff = b.causalRank - a.causalRank
  if (causalDiff !== 0) return causalDiff

  const recordedDiff = compareRecordedAtDesc(a.recordedAt, b.recordedAt)
  if (recordedDiff !== 0) return recordedDiff

  return a.key.localeCompare(b.key)
}

function compareLegacyEntries(a: TimelineEntry, b: TimelineEntry): number {
  const orderWeight = (tipo: TimelineEntryType): number => {
    if (tipo === 'MATRIZ') return 1
    if (tipo === 'CADASTRO') return 2
    return 3
  }
  const weightDiff = orderWeight(a.tipo) - orderWeight(b.tipo)
  if (weightDiff !== 0) return weightDiff
  return a.key.localeCompare(b.key)
}

export function buildAnimalTimeline(
  detalhe: RastreabilidadeAnimalDetalhe
): AnimalTimelineResult {
  const cronologicos: TimelineEntry[] = []
  const legadosSemAno: TimelineEntry[] = []
  const { animal } = detalhe

  // 1. Cadastro inicial / Nascimento próprio
  const nascDateParts = parseIsoDateParts(detalhe.nascimento_proprio?.data_parto)
  if (nascDateParts && detalhe.nascimento_proprio) {
    cronologicos.push({
      key: `cadastro-${animal.id}`,
      data: formatIsoDatePtBr(detalhe.nascimento_proprio.data_parto),
      precisao: 'COMPLETA',
      precisaoLabel: 'Data completa',
      sortYear: nascDateParts.year,
      sortMonth: nascDateParts.month,
      sortDay: nascDateParts.day,
      causalRank: 10,
      recordedAt: detalhe.nascimento_proprio.created_at || animal.created_at,
      tipo: 'CADASTRO',
      titulo:
        animal.origem_cadastro === 'NASCIMENTO'
          ? 'Nascimento registrado no sistema'
          : 'Nascimento vinculado (legado)',
      subtitulo: `${formatCategoriaLabel(animal.categoria)} · ${formatSexoLabel(animal.sexo)} · ${animal.raca_nome}`,
      detalhe: `Parto #${detalhe.nascimento_proprio.parto_id.slice(0, 8).toUpperCase()} (${detalhe.nascimento_proprio.origem === 'LEGADO' ? 'cria legada' : 'parto'} · por ${detalhe.nascimento_proprio.operador_nome ?? 'Operador'})`,
      badge: animal.origem_cadastro === 'NASCIMENTO' ? 'Nascimento' : 'Legado',
      badgeBg: 'var(--tile-sand)',
      badgeColor: 'var(--ink-primary)',
    })
  } else if (animal.dia_nascimento != null && animal.mes_nascimento != null) {
    legadosSemAno.push({
      key: `cadastro-${animal.id}`,
      data: `${String(animal.dia_nascimento).padStart(2, '0')}/${String(animal.mes_nascimento).padStart(2, '0')} (sem ano)`,
      precisao: 'PARCIAL_SEM_ANO',
      precisaoLabel: 'Parcial sem ano',
      sortYear: null,
      sortMonth: null,
      sortDay: null,
      causalRank: 0,
      recordedAt: animal.created_at,
      tipo: 'CADASTRO',
      titulo: 'Cadastro inicial (legado)',
      subtitulo: `${formatCategoriaLabel(animal.categoria)} · ${formatSexoLabel(animal.sexo)} · ${animal.raca_nome}`,
      detalhe:
        'Data parcial (dia/mês) preservada sem ano de origem. Nenhuma idade ou posição cronológica é inferida.',
      badge: 'Legado',
      badgeBg: 'var(--tile-butter)',
      badgeColor: 'var(--ink-primary)',
    })
  } else {
    legadosSemAno.push({
      key: `cadastro-${animal.id}`,
      data: 'Sem data informada',
      precisao: 'SEM_DATA',
      precisaoLabel: 'Sem data',
      sortYear: null,
      sortMonth: null,
      sortDay: null,
      causalRank: 0,
      recordedAt: animal.created_at,
      tipo: 'CADASTRO',
      titulo: 'Cadastro inicial (legado)',
      subtitulo: `${formatCategoriaLabel(animal.categoria)} · ${formatSexoLabel(animal.sexo)} · ${animal.raca_nome}`,
      detalhe:
        'Registro legado sem data de nascimento informada. Nenhuma data, ano ou idade é inferida.',
      badge: 'Legado',
      badgeBg: 'var(--tile-butter)',
      badgeColor: 'var(--ink-primary)',
    })
  }

  // 2. Identificação ou promoção para Matriz
  if (animal.numero_matriz != null) {
    const promoParto = detalhe.partos_como_mae.find((p) => p.promoveu_mae)
    const promoDateParts = parseIsoDateParts(promoParto?.data_parto)

    if (promoParto && promoDateParts) {
      cronologicos.push({
        key: `matriz-${animal.id}`,
        data: formatIsoDatePtBr(promoParto.data_parto),
        precisao: 'COMPLETA',
        precisaoLabel: 'Data completa',
        sortYear: promoDateParts.year,
        sortMonth: promoDateParts.month,
        sortDay: promoDateParts.day,
        causalRank: 25,
        recordedAt: promoParto.created_at,
        tipo: 'MATRIZ',
        titulo: `Promoção automática para Matriz nº ${animal.numero_matriz}`,
        subtitulo: `Competência ${formatMesAnoMatriz(animal.mes_matriz, animal.ano_matriz)}`,
        detalhe: `Promovida no 1º parto (#${promoParto.id.slice(0, 8).toUpperCase()}) mantendo identificação permanente (${formatAnimalCode(animal)}).`,
        badge: `Matriz nº ${animal.numero_matriz}`,
        badgeBg: 'var(--tile-mint)',
        badgeColor: 'var(--status-success)',
      })
    } else if (animal.mes_matriz != null && animal.ano_matriz != null) {
      cronologicos.push({
        key: `matriz-${animal.id}`,
        data: formatMesAnoMatriz(animal.mes_matriz, animal.ano_matriz),
        precisao: 'MES_ANO',
        precisaoLabel: 'Competência mês/ano',
        sortYear: animal.ano_matriz,
        sortMonth: animal.mes_matriz,
        sortDay: null,
        causalRank: 15,
        recordedAt: animal.created_at,
        tipo: 'MATRIZ',
        titulo: `Identificação como Matriz nº ${animal.numero_matriz}`,
        subtitulo: `Competência ${formatMesAnoMatriz(animal.mes_matriz, animal.ano_matriz)} (precisão mês/ano, sem dia informado)`,
        detalhe:
          'Matriz cadastrada com numeração única controlada pelo contador global. Dia não inferido.',
        badge: `Matriz nº ${animal.numero_matriz}`,
        badgeBg: 'var(--tile-mint)',
        badgeColor: 'var(--status-success)',
      })
    } else {
      legadosSemAno.push({
        key: `matriz-${animal.id}`,
        data: 'Competência não informada',
        precisao: 'SEM_DATA',
        precisaoLabel: 'Sem data',
        sortYear: null,
        sortMonth: null,
        sortDay: null,
        causalRank: 0,
        recordedAt: animal.created_at,
        tipo: 'MATRIZ',
        titulo: `Identificação como Matriz nº ${animal.numero_matriz}`,
        subtitulo: 'Competência de identificação não informada no cadastro legado',
        detalhe:
          'Matriz cadastrada com numeração única controlada pelo contador global. Nenhuma data ou competência foi inferida.',
        badge: `Matriz nº ${animal.numero_matriz}`,
        badgeBg: 'var(--tile-mint)',
        badgeColor: 'var(--status-success)',
      })
    }
  }

  // 3. Partos registrados como matriz
  for (const pt of detalhe.partos_como_mae) {
    const parts = parseIsoDateParts(pt.data_parto)
    const entry: TimelineEntry = {
      key: `parto-${pt.id}`,
      data: parts ? formatIsoDatePtBr(pt.data_parto) : 'Sem data informada',
      precisao: parts ? 'COMPLETA' : 'SEM_DATA',
      precisaoLabel: parts ? 'Data completa' : 'Sem data',
      sortYear: parts?.year ?? null,
      sortMonth: parts?.month ?? null,
      sortDay: parts?.day ?? null,
      causalRank: 20,
      recordedAt: pt.created_at,
      tipo: 'PARTO',
      titulo: `Parto registrado (#${pt.id.slice(0, 8).toUpperCase()})`,
      subtitulo: `${pt.crias.length} cria(s) · ${pt.origem === 'LEGADO' ? 'Cria legada' : 'Parto'} · ${pt.operador_nome ?? 'Operador'}`,
      detalhe: pt.promoveu_mae
        ? `1º parto que promoveu a fêmea para Matriz nº ${pt.numero_matriz_atribuido ?? animal.numero_matriz ?? '—'}`
        : 'Matriz mantida com vínculo preservado.',
      badge: 'Parto',
      badgeBg: 'var(--tile-butter)',
      badgeColor: 'var(--ink-primary)',
    }
    if (parts) {
      cronologicos.push(entry)
    } else {
      legadosSemAno.push(entry)
    }
  }

  // 4. Desmame próprio
  if (detalhe.desmame_proprio) {
    const dm = detalhe.desmame_proprio
    const parts = parseIsoDateParts(dm.data_desmame)
    const entry: TimelineEntry = {
      key: `desmame-prop-${dm.id}`,
      data: parts ? formatIsoDatePtBr(dm.data_desmame) : 'Sem data informada',
      precisao: parts ? 'COMPLETA' : 'SEM_DATA',
      precisaoLabel: parts ? 'Data completa' : 'Sem data',
      sortYear: parts?.year ?? null,
      sortMonth: parts?.month ?? null,
      sortDay: parts?.day ?? null,
      causalRank: 30,
      recordedAt: dm.created_at,
      tipo: 'DESMAME',
      titulo: `Desmame do animal (#${dm.id.slice(0, 8).toUpperCase()})`,
      subtitulo: `Transição Bezerro ao pé → Solteiro · ${dm.operador_nome ?? 'Operador'}`,
      detalhe: 'Vínculo materno, pasto atual e histórico anterior preservados.',
      badge: 'Desmame',
      badgeBg: 'var(--tile-peach)',
      badgeColor: 'var(--ink-primary)',
    }
    if (parts) {
      cronologicos.push(entry)
    } else {
      legadosSemAno.push(entry)
    }
  }

  // 5. Desmames das crias
  for (const dm of detalhe.desmames_das_crias) {
    const parts = parseIsoDateParts(dm.data_desmame)
    const entry: TimelineEntry = {
      key: `desmame-cria-${dm.id}`,
      data: parts ? formatIsoDatePtBr(dm.data_desmame) : 'Sem data informada',
      precisao: parts ? 'COMPLETA' : 'SEM_DATA',
      precisaoLabel: parts ? 'Data completa' : 'Sem data',
      sortYear: parts?.year ?? null,
      sortMonth: parts?.month ?? null,
      sortDay: parts?.day ?? null,
      causalRank: 32,
      recordedAt: dm.created_at,
      tipo: 'DESMAME',
      titulo: `Desmame da cria ${formatAnimalCode({ codigo_identificacao: dm.cria_codigo_identificacao, id: dm.cria_id })}`,
      subtitulo: `Operador: ${dm.operador_nome ?? 'Operador'}`,
      detalhe: `Cria ${formatSexoLabel(dm.cria_sexo)} desmamada sem alterar a categoria da matriz.`,
      badge: 'Desmame cria',
      badgeBg: 'var(--tile-peach)',
      badgeColor: 'var(--ink-primary)',
    }
    if (parts) {
      cronologicos.push(entry)
    } else {
      legadosSemAno.push(entry)
    }
  }

  // 6. Movimentações entre pastos
  for (const mv of detalhe.movimentacoes) {
    const parts = parseIsoDateParts(mv.data_movimentacao)
    const entry: TimelineEntry = {
      key: `mov-${mv.id}`,
      data: parts
        ? formatIsoDatePtBr(mv.data_movimentacao)
        : 'Sem data informada',
      precisao: parts ? 'COMPLETA' : 'SEM_DATA',
      precisaoLabel: parts ? 'Data completa' : 'Sem data',
      sortYear: parts?.year ?? null,
      sortMonth: parts?.month ?? null,
      sortDay: parts?.day ?? null,
      causalRank: 40,
      recordedAt: mv.created_at,
      tipo: 'MOVIMENTACAO',
      titulo: `Transferência #${mv.operacao_id.slice(0, 8).toUpperCase()}`,
      subtitulo: `${mv.pasto_origem_nome} (${mv.fazenda_origem}) → ${mv.pasto_destino_nome} (${mv.fazenda_destino})`,
      detalhe: mv.acompanhando_mae_id
        ? `Acompanhando Matriz${mv.acompanhando_mae_numero_matriz ? ` nº ${mv.acompanhando_mae_numero_matriz}` : ''} · ${mv.operador_nome ?? 'Operador'}`
        : `Operação individual/principal · ${mv.operador_nome ?? 'Operador'}`,
      badge: 'Movimentação',
      badgeBg: 'var(--tile-sky)',
      badgeColor: 'var(--ink-primary)',
    }
    if (parts) {
      cronologicos.push(entry)
    } else {
      legadosSemAno.push(entry)
    }
  }

  // 7. Aplicações de vacina (ativas e retificadas preservadas)
  for (const vac of detalhe.vacinacoes) {
    const parts = parseIsoDateParts(vac.data_aplicacao)
    const detalheVac =
      vac.status === 'RETIFICADA'
        ? `Retificada${vac.motivo_correcao ? `: ${vac.motivo_correcao}` : ''}${vac.substituida_por_id ? ` · Substituída por ${formatShortEventId(vac.substituida_por_id)}` : ''}`
        : vac.confirmou_duplicidade_mesmo_dia
          ? 'Dose adicional confirmada no mesmo dia'
          : 'Aplicação vigente no histórico sanitário'

    const entry: TimelineEntry = {
      key: `vac-${vac.id}`,
      data: parts ? formatIsoDatePtBr(vac.data_aplicacao) : 'Sem data informada',
      precisao: parts ? 'COMPLETA' : 'SEM_DATA',
      precisaoLabel: parts ? 'Data completa' : 'Sem data',
      sortYear: parts?.year ?? null,
      sortMonth: parts?.month ?? null,
      sortDay: parts?.day ?? null,
      causalRank: 50,
      recordedAt: vac.created_at,
      tipo: 'VACINACAO',
      titulo: `Vacinação: ${vac.vacina_nome}${vac.vacina_ativo ? '' : ' (Inativa)'}`,
      subtitulo: `Registro #${vac.id.slice(0, 8).toUpperCase()} · ${vac.operador_nome ?? 'Operador'}`,
      detalhe: detalheVac,
      badge: vac.status === 'RETIFICADA' ? 'Vacina retificada' : 'Vacina ativa',
      badgeBg:
        vac.status === 'RETIFICADA'
          ? 'var(--status-danger-soft)'
          : 'var(--tile-blush)',
      badgeColor:
        vac.status === 'RETIFICADA'
          ? 'var(--status-danger)'
          : 'var(--ink-primary)',
    }
    if (parts) {
      cronologicos.push(entry)
    } else {
      legadosSemAno.push(entry)
    }
  }

  cronologicos.sort(compareChronologicalDesc)
  legadosSemAno.sort(compareLegacyEntries)

  return {
    cronologicos,
    legadosSemAno,
    totalEventos: cronologicos.length + legadosSemAno.length,
  }
}
