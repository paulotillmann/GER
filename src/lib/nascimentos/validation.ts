import {
  MONTH_OPTIONS,
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateTimePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  matchesAnimalCodeQuery,
  validateBirthDayMonth,
} from '@/lib/animais/validation'

export {
  MONTH_OPTIONS,
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateTimePtBr,
  formatOrigemLabel,
  formatSexoLabel,
  formatShortEventId,
  matchesAnimalCodeQuery,
  validateBirthDayMonth,
}

export interface CriaPartoInput {
  sexo: 'M' | 'F'
  racaId: string
}

export function getTodayIsoDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

export function validateDataParto(dateStr: string): {
  error: string | null
  isoDate: string | null
} {
  const trimmed = dateStr.trim()
  if (!trimmed) {
    return { error: 'Informe a data completa do parto.', isoDate: null }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return {
      error: 'Data do parto inválida. Informe dia, mês e ano completos.',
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
    return { error: 'Data do parto inexistente no calendário.', isoDate: null }
  }

  const hoje = getTodayIsoDate()
  if (trimmed < '1900-01-01' || trimmed > hoje) {
    return {
      error: `A data do parto deve estar entre 01/01/1900 e ${formatIsoDatePtBr(hoje)}.`,
      isoDate: null,
    }
  }

  return { error: null, isoDate: trimmed }
}

export function validateCriasInput(crias: CriaPartoInput[]): string | null {
  if (!Array.isArray(crias) || crias.length < 1 || crias.length > 5) {
    return 'Informe entre 1 e 5 crias para o parto.'
  }

  for (let i = 0; i < crias.length; i += 1) {
    const cria = crias[i]
    if (cria.sexo !== 'M' && cria.sexo !== 'F') {
      return `Selecione o sexo válido (Macho ou Fêmea) para a ${i + 1}ª cria.`
    }
    if (!cria.racaId || !cria.racaId.trim()) {
      return `Selecione a raça ativa para a ${i + 1}ª cria.`
    }
  }

  return null
}

export function formatIsoDatePtBr(isoDate: string | null | undefined): string {
  if (!isoDate) return '—'
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim())
  if (!match) return isoDate
  return `${match[3]}/${match[2]}/${match[1]}`
}

export function formatMaeResumo(mae: {
  id: string
  codigo_identificacao?: string | null
  categoria: string
  numero_matriz: number | null
}): string {
  const code = formatAnimalCode(mae)
  if (mae.categoria === 'MATRIZ' && mae.numero_matriz != null) {
    return `Matriz nº ${mae.numero_matriz} (${code})`
  }
  if (mae.categoria === 'SOLTEIRO') {
    return `Solteira ${code} (1º parto)`
  }
  return code
}

export function mapNascimentoError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
): string {
  if (!error) return fallback
  if (error.message && error.message.trim().length > 0) {
    return error.message
  }
  if (error.code === '23505') {
    return 'Já existe um registro idêntico para esta operação ou data.'
  }
  return fallback
}
