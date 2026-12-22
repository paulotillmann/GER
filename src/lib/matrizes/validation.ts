import {
  MONTH_OPTIONS,
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateTimePtBr,
  formatOrigemLabel,
  matchesAnimalCodeQuery,
  validateBirthDayMonth,
} from '@/lib/animais/validation'

export {
  MONTH_OPTIONS,
  formatAnimalCode,
  formatBirthDayMonth,
  formatDateTimePtBr,
  formatOrigemLabel,
  matchesAnimalCodeQuery,
  validateBirthDayMonth,
}

export function validateNumeroMatriz(input: string): {
  error: string | null
  numero: number | null
} {
  const trimmed = input.trim()
  if (!trimmed) {
    return { error: 'Informe o número próprio da matriz.', numero: null }
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      error: 'O número da matriz deve conter apenas dígitos inteiros positivos.',
      numero: null,
    }
  }
  const num = Number(trimmed)
  if (!Number.isSafeInteger(num) || num < 1 || num > 2147483647) {
    return {
      error: 'Informe um número de matriz inteiro entre 1 e 2147483647.',
      numero: null,
    }
  }
  return { error: null, numero: num }
}

export function validateMesAnoMatriz(
  mesInput: string,
  anoInput: string
): {
  error: string | null
  mes: number | null
  ano: number | null
} {
  const mesTrim = mesInput.trim()
  const anoTrim = anoInput.trim()

  if (!mesTrim && !anoTrim) {
    return { error: null, mes: null, ano: null }
  }

  if (!mesTrim || !anoTrim) {
    return {
      error:
        'Informe mês e ano completos em que a matriz foi registrada ou deixe ambos em branco.',
      mes: null,
      ano: null,
    }
  }

  if (!/^\d+$/.test(mesTrim) || !/^\d{4}$/.test(anoTrim)) {
    return {
      error: 'Mês (1 a 12) e ano (4 dígitos) devem ser numéricos válidos.',
      mes: null,
      ano: null,
    }
  }

  const mes = Number(mesTrim)
  const ano = Number(anoTrim)
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
    return {
      error: 'Mês em que virou matriz inválido (1 a 12).',
      mes: null,
      ano: null,
    }
  }

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  if (!Number.isInteger(ano) || ano < 1900 || ano > currentYear) {
    return {
      error: `Ano em que virou matriz inválido (entre 1900 e ${currentYear}).`,
      mes: null,
      ano: null,
    }
  }

  if (ano === currentYear && mes > currentMonth) {
    return {
      error: `Mês/ano em que virou matriz não pode ser futuro (${String(currentMonth).padStart(2, '0')}/${currentYear}).`,
      mes: null,
      ano: null,
    }
  }

  return { error: null, mes, ano }
}

export function validateContadorMatriz(
  input: string,
  pisoMinimo: number
): {
  error: string | null
  valor: number | null
} {
  const trimmed = input.trim()
  if (!trimmed) {
    return {
      error: 'Informe o novo último número usado pelo contador global.',
      valor: null,
    }
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      error: 'O contador global aceita apenas números inteiros iguais ou maiores que zero.',
      valor: null,
    }
  }
  const valor = Number(trimmed)
  if (!Number.isSafeInteger(valor) || valor < 0 || valor > 2147483647) {
    return {
      error: 'Valor do contador fora da faixa numérica válida.',
      valor: null,
    }
  }
  if (valor < pisoMinimo) {
    return {
      error: `O contador global é monotônico e não pode ser reduzido abaixo de ${pisoMinimo}.`,
      valor: null,
    }
  }
  return { error: null, valor }
}

export function formatMesAnoMatriz(
  mes: number | null,
  ano: number | null
): string {
  if (mes == null || ano == null) return 'Não informado (legado)'
  return `${String(mes).padStart(2, '0')}/${ano}`
}

export type TipoBaixaMatriz = 'ABATE' | 'MORTE' | 'DESCARTE'
export type TipoBaixaSolteiro = 'ABATE' | 'MORTE' | 'DESCARTE' | 'VENDA'

export const TIPO_BAIXA_OPTIONS: Array<{
  value: TipoBaixaMatriz
  label: string
  description: string
}> = [
  {
    value: 'ABATE',
    label: 'Abate',
    description: 'Saída destinada a frigorífico ou abate na propriedade.',
  },
  {
    value: 'MORTE',
    label: 'Morte',
    description: 'Óbito natural, doença ou acidente.',
  },
  {
    value: 'DESCARTE',
    label: 'Descarte',
    description: 'Descarte produtivo, sanitário ou venda para descarte.',
  },
]

export const TIPO_BAIXA_SOLTEIRO_OPTIONS: Array<{
  value: TipoBaixaSolteiro
  label: string
  description: string
}> = [
  ...TIPO_BAIXA_OPTIONS,
  {
    value: 'VENDA',
    label: 'Venda',
    description: 'Saída por venda comercial do animal solteiro.',
  },
]

export function formatTipoBaixaLabel(tipo: string | null | undefined): string {
  if (tipo === 'ABATE') return 'Abate'
  if (tipo === 'MORTE') return 'Morte'
  if (tipo === 'DESCARTE') return 'Descarte'
  if (tipo === 'VENDA') return 'Venda'
  return 'Baixada'
}

export function getTodayIsoLocal(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDateIsoPtBr(iso: string | null | undefined): string {
  if (!iso) return 'Não informada'
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!match) return iso
  return `${match[3]}/${match[2]}/${match[1]}`
}

export function validateBaixaMatriz(
  tipo: string,
  dataIso: string
): { error: string | null } {
  if (tipo !== 'ABATE' && tipo !== 'MORTE' && tipo !== 'DESCARTE') {
    return { error: 'Selecione o tipo de baixa (Abate, Morte ou Descarte).' }
  }
  const trimmedDate = dataIso.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
    return { error: 'Informe uma data válida para a ocorrência.' }
  }
  if (trimmedDate > getTodayIsoLocal()) {
    return { error: 'A data da ocorrência não pode ser futura.' }
  }
  return { error: null }
}

export function validateBaixaSolteiro(
  tipo: string,
  dataIso: string
): { error: string | null } {
  if (
    tipo !== 'ABATE' &&
    tipo !== 'MORTE' &&
    tipo !== 'DESCARTE' &&
    tipo !== 'VENDA'
  ) {
    return {
      error: 'Selecione o tipo de baixa (Abate, Morte, Descarte ou Venda).',
    }
  }
  const trimmedDate = dataIso.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
    return { error: 'Informe uma data válida para a ocorrência.' }
  }
  if (trimmedDate > getTodayIsoLocal()) {
    return { error: 'A data da ocorrência não pode ser futura.' }
  }
  return { error: null }
}

export function mapMatrizError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
): string {
  if (!error) return fallback
  if (error.code === '23505') {
    return (
      error.message ||
      'Já existe outra matriz cadastrada com esse número próprio.'
    )
  }
  if (error.message && error.message.trim().length > 0) {
    return error.message
  }
  return fallback
}

