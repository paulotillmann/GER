import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/database.types'
import { getRequiredScreenForPath } from '@/lib/auth/permissions'
import { getSupabaseEnv } from './env'

const PUBLIC_AUTH_ROUTES = new Set(['/login', '/cadastro', '/auth/logout'])

const PUBLIC_OR_STATUS_ROUTES = new Set([
  ...PUBLIC_AUTH_ROUTES,
  '/acesso-negado',
])

function buildRedirect(
  request: NextRequest,
  pathname: string,
  sourceResponse: NextResponse,
  searchParams?: Record<string, string>
) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = ''
  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => {
      url.searchParams.set(key, value)
    })
  }

  const redirectResponse = NextResponse.redirect(url)
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie)
  })
  redirectResponse.headers.set('Cache-Control', 'private, no-store')
  return redirectResponse
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const { url, key, isConfigured } = getSupabaseEnv()
  if (!isConfigured) {
    return supabaseResponse
  }

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        )
        supabaseResponse = NextResponse.next({
          request,
        })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
        if (headers) {
          Object.entries(headers).forEach(([headerName, headerValue]) =>
            supabaseResponse.headers.set(headerName, headerValue)
          )
        }
      },
    },
  })

  supabaseResponse.headers.set('Cache-Control', 'private, no-store')

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  // Sempre permitir handler técnico de logout
  if (pathname === '/auth/logout') {
    return supabaseResponse
  }

  // Sem sessão autenticada ou token inválido: bloquear qualquer rota não pública (fail-closed)
  if (userError || !user) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Não autenticado.' },
        {
          status: 401,
          headers: { 'Cache-Control': 'private, no-store' },
        }
      )
    }

    if (PUBLIC_OR_STATUS_ROUTES.has(pathname)) {
      return supabaseResponse
    }

    const nextParam =
      pathname === '/'
        ? undefined
        : { next: `${pathname}${request.nextUrl.search}` }
    return buildRedirect(request, '/login', supabaseResponse, nextParam)
  }

  // Verificar no banco se a sessão atual do JWT ainda é válida (not_after não expirado)
  const { data: sessaoValida, error: sessaoErr } = await supabase.rpc(
    'ger_sessao_atual_valida'
  )

  if (sessaoErr || !sessaoValida) {
    await supabase.auth.signOut({ scope: 'local' })

    if (pathname.startsWith('/api/')) {
      const apiErrResponse = NextResponse.json(
        { error: 'Sessão expirada ou invalidada. Faça login novamente.' },
        {
          status: 401,
          headers: { 'Cache-Control': 'private, no-store' },
        }
      )
      supabaseResponse.cookies.getAll().forEach((cookie) => {
        apiErrResponse.cookies.set(cookie)
      })
      return apiErrResponse
    }

    if (PUBLIC_AUTH_ROUTES.has(pathname)) {
      return supabaseResponse
    }

    return buildRedirect(request, '/login', supabaseResponse, {
      erro: 'sessao-expirada',
    })
  }

  // Endpoints de API internos autenticados: o Route Handler aplica autorização específica em JSON
  if (pathname.startsWith('/api/')) {
    return supabaseResponse
  }

  // Consultar status real na tabela public.usuarios (nunca confiar apenas no JWT)
  const { data: usuario, error: usuarioError } = await supabase
    .from('usuarios')
    .select('id, status, perfil_id, trocar_senha_obrigatorio')
    .eq('id', user.id)
    .maybeSingle()

  // Fail-closed: falha de consulta ou registro ausente bloqueia em /acesso-negado
  if (usuarioError || !usuario) {
    if (pathname === '/acesso-negado') {
      return supabaseResponse
    }
    return buildRedirect(request, '/acesso-negado', supabaseResponse)
  }

  if (usuario.status === 'PENDENTE') {
    if (pathname === '/pendente' || pathname === '/acesso-negado') {
      return supabaseResponse
    }
    return buildRedirect(request, '/pendente', supabaseResponse)
  }

  if (usuario.status === 'BLOQUEADO') {
    if (pathname === '/bloqueado' || pathname === '/acesso-negado') {
      return supabaseResponse
    }
    return buildRedirect(request, '/bloqueado', supabaseResponse)
  }

  if (usuario.status === 'ATIVO' && usuario.perfil_id) {
    // Troca obrigatória de senha bloqueia todo acesso operacional e administrativo antes mesmo de consultar perfis
    if (usuario.trocar_senha_obrigatorio) {
      if (pathname === '/redefinir-senha' || pathname === '/acesso-negado') {
        return supabaseResponse
      }
      return buildRedirect(request, '/redefinir-senha', supabaseResponse, {
        motivo: 'troca-obrigatoria',
      })
    }

    // Consultar perfil e permissões no banco (nunca metadados JWT)
    const { data: perfil, error: perfilError } = await supabase
      .from('perfis')
      .select('id, is_admin')
      .eq('id', usuario.perfil_id)
      .maybeSingle()

    if (perfilError || !perfil) {
      if (pathname === '/acesso-negado') {
        return supabaseResponse
      }
      return buildRedirect(request, '/acesso-negado', supabaseResponse)
    }

    if (
      pathname === '/login' ||
      pathname === '/cadastro' ||
      pathname === '/pendente' ||
      pathname === '/bloqueado'
    ) {
      return buildRedirect(request, '/', supabaseResponse)
    }

    if (pathname === '/redefinir-senha') {
      return supabaseResponse
    }

    const requiredScreen = getRequiredScreenForPath(pathname)
    if (requiredScreen) {
      if (requiredScreen.somenteAdmin && !perfil.is_admin) {
        return buildRedirect(request, '/acesso-negado', supabaseResponse)
      }

      if (!perfil.is_admin) {
        const { data: vinculos, error: telasError } = await supabase
          .from('perfil_telas')
          .select('tela_codigo')
          .eq('perfil_id', usuario.perfil_id)

        if (telasError) {
          return buildRedirect(request, '/acesso-negado', supabaseResponse)
        }

        const allowedSet = new Set((vinculos ?? []).map((v) => v.tela_codigo))
        if (!allowedSet.has(requiredScreen.codigo)) {
          return buildRedirect(request, '/acesso-negado', supabaseResponse)
        }
      }
    }

    return supabaseResponse
  }

  if (pathname === '/acesso-negado') {
    return supabaseResponse
  }
  return buildRedirect(request, '/acesso-negado', supabaseResponse)
}
