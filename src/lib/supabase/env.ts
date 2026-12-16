export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? ''
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? ''
  const key = publishableKey || anonKey

  return {
    url,
    key,
    publishableKey,
    anonKey,
    isConfigured: Boolean(url && key),
  }
}

export function getSiteUrl(fallbackOrigin?: string): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim()

  if (raw) {
    try {
      const parsed = new URL(raw)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin
      }
    } catch {
      // Ignora URL inválida e recorre ao fallback seguro
    }
  }

  if (fallbackOrigin) {
    try {
      const parsed = new URL(fallbackOrigin)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin
      }
    } catch {
      // Fallback final
    }
  }

  return 'http://localhost:3000'
}
