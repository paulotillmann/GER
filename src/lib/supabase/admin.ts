import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'
import { getSupabaseEnv } from './env'

function getAdminSecretKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ''
  )
}

/**
 * Indica se a credencial administrativa do Supabase está configurada no servidor.
 */
export function hasSupabaseAdminKey(): boolean {
  if (typeof window !== 'undefined') {
    throw new Error('hasSupabaseAdminKey só pode ser executada no servidor.')
  }
  const { url } = getSupabaseEnv()
  return Boolean(url && getAdminSecretKey())
}

/**
 * Cria cliente Supabase privilegiado exclusivo para uso server-side.
 */
export function createAdminClient() {
  if (typeof window !== 'undefined') {
    throw new Error('createAdminClient só pode ser executada no servidor.')
  }

  const { url } = getSupabaseEnv()
  const secretKey = getAdminSecretKey()

  if (!url || !secretKey) {
    throw new Error(
      'Credencial administrativa do Supabase ausente no servidor.'
    )
  }

  return createClient<Database>(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}
