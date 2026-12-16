import { randomInt } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { isSameOriginRequest } from '@/lib/auth/origin'
import { createAdminClient, hasSupabaseAdminKey } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const UPPER_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const LOWER_CHARS = 'abcdefghijkmnpqrstuvwxyz'
const DIGIT_CHARS = '23456789'
const SYMBOL_CHARS = '!@#$%&*-_+'
const ALL_CHARS = `${UPPER_CHARS}${LOWER_CHARS}${DIGIT_CHARS}${SYMBOL_CHARS}`

function noStoreJson(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      Pragma: 'no-cache',
    },
  })
}

function pickChars(pool: string, count: number): string[] {
  const result: string[] = []
  for (let i = 0; i < count; i += 1) {
    result.push(pool[randomInt(0, pool.length)])
  }
  return result
}

function generateTemporaryPassword(length = 14): string {
  const chars = [
    ...pickChars(UPPER_CHARS, 2),
    ...pickChars(LOWER_CHARS, 2),
    ...pickChars(DIGIT_CHARS, 2),
    ...pickChars(SYMBOL_CHARS, 2),
    ...pickChars(ALL_CHARS, Math.max(0, length - 8)),
  ]

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1)
    const tmp = chars[i]
    chars[i] = chars[j]
    chars[j] = tmp
  }

  return chars.join('')
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSameOriginRequest(request)) {
    return noStoreJson(
      { error: 'Origem não autorizada para operação administrativa.' },
      403
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return noStoreJson({ error: 'Não autenticado.' }, 401)
  }

  const { data: caller, error: callerError } = await supabase
    .from('usuarios')
    .select('id, status, perfil_id, trocar_senha_obrigatorio')
    .eq('id', user.id)
    .maybeSingle()

  if (
    callerError ||
    !caller ||
    caller.status !== 'ATIVO' ||
    !caller.perfil_id ||
    caller.trocar_senha_obrigatorio
  ) {
    return noStoreJson(
      { error: 'Acesso restrito a administradores ativos autorizados.' },
      403
    )
  }

  const { data: callerPerfil, error: perfilError } = await supabase
    .from('perfis')
    .select('id, is_admin')
    .eq('id', caller.perfil_id)
    .maybeSingle()

  if (perfilError || !callerPerfil || !callerPerfil.is_admin) {
    return noStoreJson(
      { error: 'Somente administradores podem redefinir senhas.' },
      403
    )
  }

  const { id: targetId } = await context.params
  if (!UUID_REGEX.test(targetId)) {
    return noStoreJson({ error: 'Identificador de usuário inválido.' }, 400)
  }

  if (targetId === user.id) {
    return noStoreJson(
      {
        error:
          'Utilize a tela de alteração de senha para atualizar sua própria credencial.',
      },
      400
    )
  }

  if (!hasSupabaseAdminKey()) {
    return noStoreJson(
      {
        error:
          'Serviço administrativo de redefinição de senha indisponível: configure SUPABASE_SECRET_KEY no ambiente do servidor.',
      },
      503
    )
  }

  const adminClient = createAdminClient()

  // Fase 1 (fail-closed): marca troca obrigatória e revoga sessões existentes antes da alteração no Auth
  const { data: prepRows, error: prepError } = await adminClient.rpc(
    'ger_preparar_redefinicao_senha_admin',
    {
      p_admin_id: user.id,
      p_usuario_id: targetId,
    }
  )

  if (prepError) {
    const code = prepError.code ?? ''
    const status =
      code === '42501'
        ? 403
        : code === 'P0002'
          ? 404
          : code === 'P0001' || code === '22023'
            ? 400
            : 500
    return noStoreJson({ error: prepError.message }, status)
  }

  const targetUser = Array.isArray(prepRows) ? prepRows[0] : prepRows
  if (!targetUser) {
    return noStoreJson({ error: 'Usuário não encontrado.' }, 404)
  }

  // Fase 2: gera senha temporária CSPRNG e aplica via API administrativa oficial
  const temporaryPassword = generateTemporaryPassword(14)
  const { data: updatedAuth, error: updateAuthError } =
    await adminClient.auth.admin.updateUserById(targetId, {
      password: temporaryPassword,
      email_confirm: true,
    })

  if (updateAuthError || !updatedAuth.user) {
    await adminClient.rpc('ger_registrar_redefinicao_senha_admin', {
      p_admin_id: user.id,
      p_usuario_id: targetId,
      p_sucesso: false,
      p_motivo_falha: 'AUTH_ADMIN_UPDATE_FAILED',
    })

    return noStoreJson(
      {
        error:
          'Falha ao atualizar credencial no serviço de autenticação. As sessões anteriores foram invalidadas e o acesso permanece bloqueado até nova tentativa bem-sucedida.',
      },
      502
    )
  }

  // Fase 3: auditoria sem armazenamento da senha temporária
  await adminClient.rpc('ger_registrar_redefinicao_senha_admin', {
    p_admin_id: user.id,
    p_usuario_id: targetId,
    p_sucesso: true,
  })

  return noStoreJson(
    {
      temporaryPassword,
      usuario: {
        id: targetUser.id,
        nome: targetUser.nome,
        email: targetUser.email,
        status: targetUser.status,
      },
    },
    200
  )
}
