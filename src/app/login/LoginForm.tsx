'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { AlertCircle, ArrowRight, CheckCircle2, Info } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  mapAuthError,
  sanitizeNextPath,
  validateEmail,
} from '@/lib/auth/validation'
import { PasswordInput } from '@/components/auth/PasswordInput'

interface LoginFormProps {
  nextPath?: string
  initialNotice?: string | null
  initialError?: string | null
}

export function LoginForm({
  nextPath,
  initialNotice,
  initialError,
}: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialError ?? null
  )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return

    setErrorMessage(null)

    const emailError = validateEmail(email)
    if (emailError) {
      setErrorMessage(emailError)
      return
    }
    if (!password) {
      setErrorMessage('Informe sua senha.')
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      })

      if (error) {
        setErrorMessage(mapAuthError(error))
        return
      }

      if (!data.user) {
        setErrorMessage('Não foi possível validar sua sessão. Tente novamente.')
        return
      }

      const { data: usuario } = await supabase
        .from('usuarios')
        .select('status, perfil_id, trocar_senha_obrigatorio')
        .eq('id', data.user.id)
        .maybeSingle()

      if (!usuario || usuario.status === 'PENDENTE') {
        window.location.replace('/pendente')
        return
      }

      if (usuario.status === 'BLOQUEADO') {
        window.location.replace('/bloqueado')
        return
      }

      if (usuario.status === 'ATIVO' && usuario.perfil_id) {
        if (usuario.trocar_senha_obrigatorio) {
          window.location.replace('/redefinir-senha?motivo=troca-obrigatoria')
          return
        }
        window.location.replace(sanitizeNextPath(nextPath, '/'))
        return
      }

      window.location.replace('/acesso-negado')
    } catch {
      setErrorMessage(
        'Falha ao conectar com o serviço de autenticação. Tente novamente.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {initialNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(42,107,86,0.22)] bg-[var(--tile-mint)] p-3.5 text-sm text-[var(--ink-primary)]"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ color: 'var(--status-success)' }}
          />
          <span>{initialNotice}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(184,66,51,0.28)] bg-[var(--status-danger-soft)] p-3.5 text-sm font-medium text-[var(--status-danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="login-email"
          className="block text-[13.5px] font-semibold text-[var(--ink-primary)]"
        >
          E-mail
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nome@fazenda.com.br"
          autoComplete="email"
          required
          disabled={loading}
          className="input-well"
        />
      </div>

      <PasswordInput
        id="login-password"
        name="password"
        label="Senha"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        disabled={loading}
      />

      <div className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-sand)] p-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-primary)]" />
        <span>
          Esqueceu sua senha? Entre em contato com o administrador do sistema.
        </span>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="btn-primary inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 px-5"
      >
        <span>{loading ? 'Entrando...' : 'Entrar no sistema'}</span>
        {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
      </button>

      <div className="border-t border-[var(--border-subtle)] pt-4 text-center text-sm text-[var(--ink-secondary)]">
        Ainda não tem acesso?{' '}
        <Link href="/cadastro" className="linkbtn font-bold">
          Solicitar cadastro →
        </Link>
      </div>
    </form>
  )
}
