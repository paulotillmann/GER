export type UsuarioStatus = 'PENDENTE' | 'ATIVO' | 'BLOQUEADO'

const ALLOWED_INTERNAL_PATHS = new Set([
  '/',
  '/pastos',
  '/racas',
  '/vacinas',
  '/animais',
  '/matrizes',
  '/nascimentos',
  '/desmames',
  '/movimentacoes',
  '/vacinacoes',
  '/consultas',
  '/usuarios',
  '/perfis',
  '/pendente',
  '/bloqueado',
  '/redefinir-senha',
  '/acesso-negado',
])

export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = '/'
): string {
  if (!next) return fallback
  const trimmed = next.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    trimmed.includes('@') ||
    /[\u0000-\u001F\u007F]/.test(trimmed) ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  ) {
    return fallback
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost')
    if (parsed.origin !== 'http://localhost') {
      return fallback
    }
    if (!ALLOWED_INTERNAL_PATHS.has(parsed.pathname)) {
      return fallback
    }
    return parsed.pathname
  } catch {
    return fallback
  }
}

export function validateEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase()
  if (!normalized) {
    return 'Informe o endereço de e-mail.'
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(normalized) || normalized.length > 254) {
    return 'Informe um e-mail válido.'
  }
  return null
}

export function validateName(nome: string): string | null {
  const normalized = nome.trim()
  if (normalized.length < 2) {
    return 'Informe seu nome completo (mínimo de 2 caracteres).'
  }
  if (normalized.length > 120) {
    return 'O nome deve ter no máximo 120 caracteres.'
  }
  return null
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'A senha deve ter pelo menos 8 caracteres.'
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'A senha deve conter pelo menos uma letra e um número.'
  }
  return null
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string
): string | null {
  if (!confirmation) {
    return 'Confirme a senha informada.'
  }
  if (password !== confirmation) {
    return 'As senhas informadas não coincidem.'
  }
  return null
}

export function mapAuthError(
  error: { message?: string; code?: string; status?: number } | null | undefined
): string {
  if (!error) {
    return 'Ocorreu uma falha inesperada na autenticação.'
  }

  const code = (error.code ?? '').toLowerCase()
  const message = (error.message ?? '').toLowerCase()

  if (
    code === 'invalid_credentials' ||
    message.includes('invalid login credentials')
  ) {
    return 'E-mail ou senha incorretos.'
  }

  if (
    code === 'email_not_confirmed' ||
    message.includes('email not confirmed')
  ) {
    return 'Acesso pendente de liberação administrativa. Entre em contato com o administrador do sistema.'
  }

  if (
    code === 'user_already_exists' ||
    message.includes('user already registered')
  ) {
    return 'Já existe uma conta cadastrada com este e-mail.'
  }

  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    error.status === 429 ||
    message.includes('rate limit')
  ) {
    return 'Limite temporário de solicitações atingido. Aguarde alguns minutos antes de tentar novamente.'
  }

  if (
    code === 'weak_password' ||
    message.includes('password should be at least')
  ) {
    return 'A senha não atende aos requisitos mínimos de segurança.'
  }

  if (
    code === 'same_password' ||
    message.includes('new password should be different')
  ) {
    return 'A nova senha deve ser diferente da senha atual.'
  }

  if (
    code === 'otp_expired' ||
    code === 'access_denied' ||
    message.includes('expired') ||
    message.includes('invalid token')
  ) {
    return 'Sessão de autenticação expirada ou inválida. Faça login novamente.'
  }

  return error.message || 'Não foi possível concluir a operação.'
}
