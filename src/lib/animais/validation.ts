export type AnimalSexo = 'M' | 'F'
export type AnimalCategoria = 'SOLTEIRO' | 'MATRIZ' | 'BEZERRO_AO_PE'
export type AnimalOrigem = 'LEGADO' | 'NASCIMENTO'

export const MONTH_OPTIONS = [
  { value: 1, label: '01 · Janeiro', maxDays: 31 },
  { value: 2, label: '02 · Fevereiro', maxDays: 29 },
  { value: 3, label: '03 · Março', maxDays: 31 },
  { value: 4, label: '04 · Abril', maxDays: 30 },
  { value: 5, label: '05 · Maio', maxDays: 31 },
  { value: 6, label: '06 · Junho', maxDays: 30 },
  { value: 7, label: '07 · Julho', maxDays: 31 },
  { value: 8, label: '08 · Agosto', maxDays: 31 },
  { value: 9, label: '09 · Setembro', maxDays: 30 },
  { value: 10, label: '10 · Outubro', maxDays: 31 },
  { value: 11, label: '11 · Novembro', maxDays: 30 },
  { value: 12, label: '12 · Dezembro', maxDays: 31 },
] as const

export function getMaxDaysForMonth(mes: number): number {
  const found = MONTH_OPTIONS.find((m) => m.value === mes)
  return found ? found.maxDays : 31
}

export function validateBirthDayMonth(
  diaInput: string,
  mesInput: string
): {
  error: string | null
  dia: number | null
  mes: number | null
} {
  const diaTrim = diaInput.trim()
  const mesTrim = mesInput.trim()

  if (!diaTrim && !mesTrim) {
    return { error: null, dia: null, mes: null }
  }

  if (!diaTrim || !mesTrim) {
    return {
      error:
        'Informe o dia e o mês completos de nascimento ou deixe ambos em branco.',
      dia: null,
      mes: null,
    }
  }

  if (!/^\d+$/.test(diaTrim) || !/^\d+$/.test(mesTrim)) {
    return {
      error: 'Dia e mês de nascimento devem conter apenas números inteiros.',
      dia: null,
      mes: null,
    }
  }

  const dia = Number(diaTrim)
  const mes = Number(mesTrim)

  if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
    return {
      error: 'Mês de nascimento inválido. Informe um valor entre 1 e 12.',
      dia: null,
      mes: null,
    }
  }

  const maxDays = getMaxDaysForMonth(mes)
  if (!Number.isInteger(dia) || dia < 1 || dia > maxDays) {
    return {
      error: `Dia de nascimento inválido para o mês ${String(mes).padStart(2, '0')} (máximo ${maxDays}).`,
      dia: null,
      mes: null,
    }
  }

  return { error: null, dia, mes }
}

export function formatBirthDayMonth(
  dia: number | null,
  mes: number | null
): string {
  if (dia == null || mes == null) return 'Não informado'
  return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`
}

export function formatAnimalCode(
  animalOrCode:
    | { codigo_identificacao?: string | null; id?: string | null }
    | string
    | null
    | undefined
): string {
  if (!animalOrCode) return '—'
  if (typeof animalOrCode === 'string') {
    const trimmed = animalOrCode.trim()
    if (!trimmed) return '—'
    if (trimmed.startsWith('#')) return trimmed.toUpperCase()
    return `#${trimmed.slice(0, 8).toUpperCase()}`
  }
  const codigo = animalOrCode.codigo_identificacao?.trim()
  if (codigo) return codigo.toUpperCase()
  if (animalOrCode.id) {
    return `#${animalOrCode.id.slice(0, 8).toUpperCase()}`
  }
  return '—'
}

export function stripAnimalCodePrefix(code: string | null | undefined): string {
  if (!code) return ''
  return code.trim().replace(/^#/, '')
}

export function matchesAnimalCodeQuery(
  code: string | null | undefined,
  rawQuery: string
): boolean {
  const normalizedQuery = rawQuery.trim().replace(/^#/, '').toLowerCase()
  if (!normalizedQuery || !code) return false
  const normalizedCode = code.trim().toLowerCase()
  return (
    normalizedCode.includes(normalizedQuery) ||
    normalizedCode.replace(/^#/, '').includes(normalizedQuery)
  )
}

export function formatShortEventId(id: string): string {
  return `#${id.slice(0, 8).toUpperCase()}`
}

export function formatShortAnimalId(id: string): string {
  return formatAnimalCode(id)
}

export function formatSexoLabel(sexo: string): string {
  if (sexo === 'M') return 'Macho'
  if (sexo === 'F') return 'Fêmea'
  return sexo
}

export function formatCategoriaLabel(categoria: string): string {
  switch (categoria) {
    case 'MATRIZ':
      return 'Matriz'
    case 'BEZERRO_AO_PE':
      return 'Bezerro ao pé'
    case 'SOLTEIRO':
      return 'Solteiro'
    default:
      return categoria
  }
}

export function formatOrigemLabel(origem: string): string {
  if (origem === 'NASCIMENTO') return 'Parto / Nascimento'
  if (origem === 'LEGADO') return 'Cadastro inicial'
  return origem
}

export function formatDateTimePtBr(iso: string | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso))
}

export function mapAnimalError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
): string {
  if (!error) return fallback
  if (error.message && error.message.trim().length > 0) {
    return error.message
  }
  return fallback
}

