'use client'

import { useState, type FormEvent } from 'react'
import { AlertCircle, CheckCircle2, LockKeyhole } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  mapAuthError,
  validatePasswordConfirmation,
  validatePasswordStrength,
} from '@/lib/auth/validation'
import { PasswordInput } from '@/components/auth/PasswordInput'

interface RedefinirSenhaFormProps {
  forcedFirstChange?: boolean
}

export function RedefinirSenhaForm({
  forcedFirstChange = false,
}: RedefinirSenhaFormProps) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || success) return

    setErrorMessage(null)

    const passwordError = validatePasswordStrength(password)
    if (passwordError) {
      setErrorMessage(passwordError)
      return
    }

    const confirmError = validatePasswordConfirmation(password, confirmPassword)
    if (confirmError) {
      setErrorMessage(confirmError)
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({
        password,
      })

      if (error) {
        setErrorMessage(mapAuthError(error))
        return
      }

      if (forcedFirstChange) {
        const { error: rpcErr } = await supabase.rpc(
          'ger_confirmar_troca_senha_obrigatoria'
        )
        if (rpcErr) {
          setErrorMessage(
            rpcErr.message || 'Falha ao confirmar a troca obrigatória de senha.'
          )
          return
        }
        setSuccess(true)
        // Navegação completa sincroniza os cookies rotacionados de sessão com o SSR da raiz
        window.location.replace('/')
        return
      }

      setSuccess(true)
      await supabase.auth.signOut()
      window.location.replace('/login?mensagem=senha-redefinida')
    } catch {
      setErrorMessage(
        'Não foi possível atualizar a senha agora. Tente novamente.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {success && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(42,107,86,0.22)] bg-[var(--tile-mint)] p-3.5 text-sm text-[var(--ink-primary)]"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ color: 'var(--status-success)' }}
          />
          <span>
            {forcedFirstChange
              ? 'Senha atualizada! Liberando acesso ao painel...'
              : 'Senha atualizada! Redirecionando para o login...'}
          </span>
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

      <PasswordInput
        id="new-password"
        name="password"
        label="Nova senha"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        disabled={loading || success}
        hint="Mínimo de 8 caracteres com pelo menos uma letra e um número."
      />

      <PasswordInput
        id="new-password-confirm"
        name="confirmPassword"
        label="Confirmar nova senha"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
        disabled={loading || success}
      />

      <button
        type="submit"
        disabled={loading || success}
        className="btn-primary inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 px-5"
      >
        <LockKeyhole className="h-4 w-4" aria-hidden="true" />
        <span>{loading ? 'Salvando nova senha...' : 'Salvar nova senha'}</span>
      </button>
    </form>
  )
}
