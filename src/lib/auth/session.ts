import { redirect } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import {
  getPermittedNavItems,
  type NavScreenItem,
} from '@/lib/auth/permissions'
import type { Tables } from '@/types/database.types'

export type UsuarioRow = Tables<'usuarios'>
export type PerfilRow = Tables<'perfis'>

export interface ServerAuthContext {
  user: User | null
  usuario: UsuarioRow | null
  perfil: PerfilRow | null
  permittedScreenCodes: string[]
  navItems: NavScreenItem[]
  authError: boolean
}

export async function getServerAuthContext(): Promise<ServerAuthContext> {
  const supabase = await createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return {
      user: null,
      usuario: null,
      perfil: null,
      permittedScreenCodes: [],
      navItems: [],
      authError: false,
    }
  }

  const { data: sessaoValida, error: sessaoErr } = await supabase.rpc(
    'ger_sessao_atual_valida'
  )

  if (sessaoErr || !sessaoValida) {
    return {
      user: null,
      usuario: null,
      perfil: null,
      permittedScreenCodes: [],
      navItems: [],
      authError: false,
    }
  }

  const { data: usuario, error: usuarioError } = await supabase
    .from('usuarios')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (usuarioError) {
    return {
      user,
      usuario: null,
      perfil: null,
      permittedScreenCodes: [],
      navItems: [],
      authError: true,
    }
  }

  if (
    !usuario ||
    usuario.status !== 'ATIVO' ||
    !usuario.perfil_id ||
    usuario.trocar_senha_obrigatorio
  ) {
    return {
      user,
      usuario: usuario ?? null,
      perfil: null,
      permittedScreenCodes: [],
      navItems: [],
      authError: false,
    }
  }

  const { data: perfil, error: perfilError } = await supabase
    .from('perfis')
    .select('*')
    .eq('id', usuario.perfil_id)
    .maybeSingle()

  if (perfilError || !perfil) {
    return {
      user,
      usuario,
      perfil: null,
      permittedScreenCodes: [],
      navItems: [],
      authError: true,
    }
  }

  const { data: telasPermitidas, error: telasError } = await supabase
    .from('telas')
    .select('codigo, implementada')
    .eq('implementada', true)

  if (telasError) {
    return {
      user,
      usuario,
      perfil,
      permittedScreenCodes: [],
      navItems: [],
      authError: true,
    }
  }

  const permittedScreenCodes = (telasPermitidas ?? []).map((t) => t.codigo)
  const navItems = getPermittedNavItems(perfil.is_admin, permittedScreenCodes)

  return {
    user,
    usuario,
    perfil,
    permittedScreenCodes,
    navItems,
    authError: false,
  }
}

export async function requireAuthenticatedUser(): Promise<{
  user: User
  usuario: UsuarioRow | null
  perfil: PerfilRow | null
}> {
  const ctx = await getServerAuthContext()
  if (!ctx.user) {
    redirect('/login')
  }
  if (ctx.authError) {
    redirect('/acesso-negado')
  }
  return {
    user: ctx.user,
    usuario: ctx.usuario,
    perfil: ctx.perfil,
  }
}

export async function requireActiveUser(
  requiredScreenCode?: string
): Promise<{
  user: User
  usuario: UsuarioRow
  perfil: PerfilRow
  permittedScreenCodes: string[]
  navItems: NavScreenItem[]
}> {
  const ctx = await getServerAuthContext()

  if (!ctx.user) {
    redirect('/login')
  }

  if (ctx.authError) {
    redirect('/acesso-negado')
  }

  if (!ctx.usuario) {
    redirect('/acesso-negado')
  }

  if (ctx.usuario.status === 'PENDENTE') {
    redirect('/pendente')
  }

  if (ctx.usuario.status === 'BLOQUEADO') {
    redirect('/bloqueado')
  }

  if (ctx.usuario.status === 'ATIVO' && ctx.usuario.trocar_senha_obrigatorio) {
    redirect('/redefinir-senha?motivo=troca-obrigatoria')
  }

  if (ctx.usuario.status !== 'ATIVO' || !ctx.usuario.perfil_id || !ctx.perfil) {
    redirect('/acesso-negado')
  }

  if (
    requiredScreenCode &&
    !ctx.perfil.is_admin &&
    !ctx.permittedScreenCodes.includes(requiredScreenCode)
  ) {
    redirect('/acesso-negado')
  }

  return {
    user: ctx.user,
    usuario: ctx.usuario,
    perfil: ctx.perfil,
    permittedScreenCodes: ctx.permittedScreenCodes,
    navItems: ctx.navItems,
  }
}

export async function requireAdminUser() {
  const active = await requireActiveUser()
  if (!active.perfil.is_admin) {
    redirect('/acesso-negado')
  }
  return active
}
