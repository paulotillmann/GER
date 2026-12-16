export function normalizeCatalogText(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function validateCatalogField(
  value: string,
  fieldLabel: string
): string | null {
  const normalized = normalizeCatalogText(value)
  if (normalized.length < 1) {
    return `Informe ${fieldLabel}.`
  }
  if (normalized.length > 120) {
    return `${fieldLabel[0].toUpperCase()}${fieldLabel.slice(1)} deve ter no máximo 120 caracteres.`
  }
  return null
}

export function formatDateTimePtBr(iso: string | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso))
}

export function mapCadastroError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
): string {
  if (!error) return fallback
  if (error.message && error.message.trim().length > 0) {
    return error.message
  }
  return fallback
}
