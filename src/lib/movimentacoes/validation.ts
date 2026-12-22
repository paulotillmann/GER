import {
  formatAnimalCode,
  formatBirthDayMonth,
  formatCategoriaLabel,
  formatDateTimePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  matchesAnimalCodeQuery,
  stripAnimalCodePrefix,
} from '@/lib/animais/validation'
import {
  calculateAgeInMonths,
  formatAgeInMonths,
} from '@/lib/desmames/validation'
import {
  formatIsoDatePtBr,
  getTodayIsoDate,
} from '@/lib/nascimentos/validation'

export {
  calculateAgeInMonths,
  formatAgeInMonths,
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
  stripAnimalCodePrefix,
}

export function validateMovimentacaoInput(params: {
  animalId: string
  categoria?: string | null
  pastoOrigemId?: string | null
  pastoDestinoId: string
  destinoAtivo?: boolean | null
}): string | null {
  if (!params.animalId) {
    return 'Selecione o animal que será movimentado.'
  }
  if (params.categoria === 'BEZERRO_AO_PE') {
    return 'Bezerros ao pé não podem ser transferidos isoladamente. Movimente a matriz correspondente ou registre o desmame primeiro.'
  }
  if (!params.pastoDestinoId) {
    return 'Selecione o pasto de destino da transferência.'
  }
  if (params.destinoAtivo === false) {
    return 'Não é permitido transferir animais para um pasto inativo.'
  }
  if (params.pastoOrigemId && params.pastoOrigemId === params.pastoDestinoId) {
    return 'O pasto de destino deve ser diferente do pasto atual do animal.'
  }
  return null
}

export function mapMovimentacaoError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
): string {
  if (!error) return fallback
  if (error.message && error.message.trim().length > 0) {
    return error.message
  }
  if (error.code === '23505') {
    return 'Esta movimentação já foi processada com a chave informada.'
  }
  return fallback
}
