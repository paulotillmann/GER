import {
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateTimePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  matchesAnimalCodeQuery,
} from '@/lib/animais/validation'
import {
  formatIsoDatePtBr,
  getTodayIsoDate,
} from '@/lib/nascimentos/validation'

export {
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  getTodayIsoDate,
  matchesAnimalCodeQuery,
}

function parseValidIsoDateParts(isoDate: string | null | undefined): {
  year: number
  month: number
  day: number
  iso: string
} | null {
  if (!isoDate) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim())
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  const checkDate = new Date(Date.UTC(year, month - 1, day))
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() + 1 !== month ||
    checkDate.getUTCDate() !== day
  ) {
    return null
  }

  return { year, month, day, iso: `${match[1]}-${match[2]}-${match[3]}` }
}

/**
 * Calcula a idade em meses completos a partir de uma data de nascimento ISO (YYYY-MM-DD).
 * Retorna null quando não há data completa válida ou quando a data é posterior à referência.
 */
export function calculateAgeInMonths(
  birthIsoDate: string | null | undefined,
  referenceIsoDate: string = getTodayIsoDate()
): number | null {
  const birth = parseValidIsoDateParts(birthIsoDate)
  const reference = parseValidIsoDateParts(referenceIsoDate)
  if (!birth || !reference) return null

  if (reference.iso < birth.iso) {
    return null
  }

  let months =
    (reference.year - birth.year) * 12 + (reference.month - birth.month)
  if (reference.day < birth.day) {
    months -= 1
  }

  return Math.max(0, months)
}

export function formatAgeInMonths(months: number | null): string {
  if (months === null) return '—'
  return months === 1 ? '1 mês' : `${months} meses`
}

export function formatRacaOptionName(
  raca: { nome: string; ativo: boolean } | undefined
): string {
  if (!raca) return 'Raça não localizada'
  return raca.ativo ? raca.nome : `${raca.nome} (Inativa)`
}

export function formatPastoOptionLabel(
  pasto: { nome: string; fazenda: string; ativo: boolean } | undefined
): string {
  if (!pasto) return 'Pasto não localizado'
  return pasto.ativo
    ? `${pasto.nome} · ${pasto.fazenda}`
    : `${pasto.nome} · ${pasto.fazenda} (Inativo)`
}

export function formatMaeOptionLabel(
  maeId: string | null,
  mae:
    | {
        id: string
        codigo_identificacao?: string | null
        categoria: string
        numero_matriz: number | null
      }
    | undefined
): string {
  if (!maeId) return 'Desconhecida (legado)'
  if (!mae) return formatAnimalCode(maeId)
  if (mae.categoria === 'MATRIZ' && mae.numero_matriz != null) {
    return `Matriz nº ${mae.numero_matriz} · ${formatAnimalCode(mae)}`
  }
  return `Solteira ${formatAnimalCode(mae)}`
}

export function formatAnimalBirthSummary(
  animal: { dia_nascimento: number | null; mes_nascimento: number | null },
  origemParto?: { data_parto: string; parto_id: string } | null
): string {
  if (origemParto) {
    return `${formatIsoDatePtBr(origemParto.data_parto)} (Parto ${formatShortEventId(origemParto.parto_id)})`
  }
  const parcial = formatBirthDayMonth(
    animal.dia_nascimento,
    animal.mes_nascimento
  )
  return parcial === 'Não informado'
    ? 'Desconhecido (sem data inventada)'
    : `${parcial} (sem ano — legado)`
}

export function validateDataDesmame(
  dateStr: string,
  birthIsoDate?: string | null
): {
  error: string | null
  isoDate: string | null
} {
  const trimmed = dateStr.trim()
  if (!trimmed) {
    return { error: 'Informe a data completa do desmame.', isoDate: null }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return {
      error: 'Data do desmame inválida. Informe dia, mês e ano completos.',
      isoDate: null,
    }
  }

  const [yStr, mStr, dStr] = trimmed.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  const day = Number(dStr)

  const checkDate = new Date(Date.UTC(year, month - 1, day))
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() + 1 !== month ||
    checkDate.getUTCDate() !== day
  ) {
    return { error: 'Data do desmame inexistente no calendário.', isoDate: null }
  }

  const hoje = getTodayIsoDate()
  if (trimmed < '1900-01-01' || trimmed > hoje) {
    return {
      error: `A data do desmame deve estar entre 01/01/1900 e ${formatIsoDatePtBr(hoje)}.`,
      isoDate: null,
    }
  }

  if (birthIsoDate && /^\d{4}-\d{2}-\d{2}$/.test(birthIsoDate)) {
    if (trimmed < birthIsoDate) {
      return {
        error: `A data do desmame não pode ser anterior ao nascimento registrado (${formatIsoDatePtBr(birthIsoDate)}).`,
        isoDate: null,
      }
    }
  }

  return { error: null, isoDate: trimmed }
}

export function mapDesmameError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
): string {
  if (!error) return fallback
  if (error.message && error.message.trim().length > 0) {
    return error.message
  }
  if (error.code === '23505') {
    return 'Este animal já possui registro de desmame ou a operação já foi processada.'
  }
  return fallback
}
