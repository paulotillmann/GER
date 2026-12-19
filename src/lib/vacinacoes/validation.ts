import {
  formatAnimalCode,
  formatBirthDayMonth,
  formatCategoriaLabel,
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
  formatCategoriaLabel,
  formatDateTimePtBr,
  formatIsoDatePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  getTodayIsoDate,
  matchesAnimalCodeQuery,
}

export function validateDataAplicacao(
  dateStr: string,
  birthIsoDate?: string | null
): {
  error: string | null
  isoDate: string | null
} {
  const trimmed = dateStr.trim()
  if (!trimmed) {
    return { error: 'Informe a data completa da aplicação.', isoDate: null }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return {
      error: 'Data da aplicação inválida. Informe dia, mês e ano completos.',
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
    return { error: 'Data da aplicação inexistente no calendário.', isoDate: null }
  }

  const hoje = getTodayIsoDate()
  if (trimmed < '1900-01-01' || trimmed > hoje) {
    return {
      error: `A data da aplicação deve estar entre 01/01/1900 e ${formatIsoDatePtBr(hoje)}.`,
      isoDate: null,
    }
  }

  if (birthIsoDate && /^\d{4}-\d{2}-\d{2}$/.test(birthIsoDate)) {
    if (trimmed < birthIsoDate) {
      return {
        error: `A data da aplicação não pode ser anterior ao nascimento registrado do animal (${formatIsoDatePtBr(birthIsoDate)}).`,
        isoDate: null,
      }
    }
  }

  return { error: null, isoDate: trimmed }
}

export function validateMotivoCorrecao(motivo: string): {
  error: string | null
  normalized: string
} {
  const normalized = motivo.trim().replace(/\s+/g, ' ')
  if (normalized.length < 5 || normalized.length > 300) {
    return {
      error:
        'Informe uma justificativa entre 5 e 300 caracteres para registrar a correção rastreável.',
      normalized,
    }
  }
  return { error: null, normalized }
}

export function isDuplicidadeMesmoDiaError(
  error: { message?: string | null } | null | undefined
): boolean {
  return Boolean(error?.message?.includes('DUPLICIDADE_MESMO_DIA:'))
}

export function mapVacinacaoError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
): string {
  if (!error) return fallback
  if (error.message && error.message.trim().length > 0) {
    return error.message.replace(/^DUPLICIDADE_MESMO_DIA:\s*/i, '')
  }
  if (error.code === '23505') {
    return 'Esta aplicação ou correção já foi processada anteriormente.'
  }
  return fallback
}
