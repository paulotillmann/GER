import type { NextRequest } from 'next/server'

const VALID_HOST_REGEX = /^[a-z0-9.-]+(:\d{1,5})?$/i

/**
 * Deriva a origem efetiva da requisição a partir dos cabeçalhos de host/protocolo.
 */
export function getRequestOrigin(request: NextRequest): string {
  const rawHost =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.trim() ||
    ''

  const rawProto = (
    request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
    request.nextUrl.protocol.replace(':', '')
  ).toLowerCase()

  const proto = rawProto === 'https' ? 'https' : 'http'

  if (rawHost && VALID_HOST_REGEX.test(rawHost)) {
    try {
      return new URL(`${proto}://${rawHost}`).origin
    } catch {
      return request.nextUrl.origin
    }
  }

  return request.nextUrl.origin
}

/**
 * Valida proteção CSRF comparando o cabeçalho Origin com a origem efetiva do servidor.
 */
export function isSameOriginRequest(request: NextRequest): boolean {
  const originHeader = request.headers.get('origin')
  if (!originHeader) {
    return true
  }

  try {
    const incomingOrigin = new URL(originHeader).origin
    return incomingOrigin === getRequestOrigin(request)
  } catch {
    return false
  }
}
