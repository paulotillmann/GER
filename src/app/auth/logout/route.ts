import { revalidatePath } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { getRequestOrigin, isSameOriginRequest } from '@/lib/auth/origin'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: 'Origem não autorizada para encerrar sessão.' },
      { status: 403 }
    )
  }

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    await supabase.auth.signOut()
  }

  revalidatePath('/', 'layout')

  const redirectUrl = new URL('/login', getRequestOrigin(request))
  redirectUrl.searchParams.set('mensagem', 'sessao-encerrada')

  const response = NextResponse.redirect(redirectUrl, {
    status: 303,
  })
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}
