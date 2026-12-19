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
