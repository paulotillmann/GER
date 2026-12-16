import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/database.types'
import { getSupabaseEnv } from './env'

export function createClient() {
  const { url, key, isConfigured } = getSupabaseEnv()

  if (!isConfigured) {
    throw new Error(
      'Supabase não configurado. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em .env.local.'
    )
  }

  return createBrowserClient<Database>(url, key)
}
