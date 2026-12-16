'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { AlertCircle, CheckCircle2, Info, UserPlus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  mapAuthError,
  validateEmail,
  validateName,
  validatePasswordConfirmation,
  validatePasswordStrength,
} from '@/lib/auth/validation'
import { PasswordInput } from '@/components/auth/PasswordInput'

const SUCCESS_MESSAGE =
  'Cadastro solicitado com sucesso! Aguarde a aprovação do administrador para acessar o sistema.'

export function CadastroForm() {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || submitted) return

    setErrorMessage(null)

    const nameError = validateName(nome)
    if (nameError) {
      setErrorMessage(nameError)
      return
    }

    const emailError = validateEmail(email)
    if (emailError) {
      setErrorMessage(emailError)
      return
    }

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
      const normalizedEmail = email.trim().toLowerCase()
      const normalizedName = nome.trim()

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            nome: normalizedName,
          },
        },
      })

      if (error) {
        setErrorMessage(mapAuthError(error))
        return
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setErrorMessage(
          'Já existe uma conta cadastrada com este e-mail. Caso tenha esquecido sua senha, procure o administrador do sistema.'
        )
        return
      }

      if (data.session) {
        window.location.replace('/pendente?origem=cadastro')
        return
      }

      setSubmitted(true)
    } catch {
      setErrorMessage(
        'Não foi possível concluir a solicitação agora. Verifique sua conexão e tente novamente.'
      )
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div className="space-y-5">
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(42,107,86,0.22)] bg-[var(--tile-mint)] p-4 text-sm font-medium text-[var(--ink-primary)]"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0"
            style={{ color: 'var(--status-success)' }}
          />
          <span>{SUCCESS_MESSAGE}</span>
        </div>

        <Link
          href="/login"
          className="btn-pine inline-flex h-11 w-full items-center justify-center px-5"
        >
          Voltar ao login
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="flex items-start gap-2.5 rounded-[14px] border border-[rgba(30,74,61,0.14)] bg-[var(--tile-butter)] p-3.5 text-xs leading-relaxed text-[var(--ink-primary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-primary)]" />
        <span>
          Por segurança (<strong>RN09</strong>), toda solicitação nasce com
          status <span className="font-mono-meta font-semibold">PENDENTE</span>{' '}
          e sem perfil atribuído. Não é necessário confirmar e-mail: a liberação
          ocorre exclusivamente após aprovação do administrador.
        </span>
      </div>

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
          htmlFor="cadastro-nome"
          className="block text-[13.5px] font-semibold text-[var(--ink-primary)]"
        >
          Nome completo
        </label>
        <input
          id="cadastro-nome"
          name="nome"
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: João da Silva"
          autoComplete="name"
          required
          disabled={loading}
          className="input-well"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="cadastro-email"
          className="block text-[13.5px] font-semibold text-[var(--ink-primary)]"
        >
          E-mail
        </label>
        <input
          id="cadastro-email"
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
        id="cadastro-password"
        name="password"
        label="Senha"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        disabled={loading}
        hint="Mínimo de 8 caracteres com pelo menos uma letra e um número."
      />

      <PasswordInput
        id="cadastro-password-confirm"
        name="confirmPassword"
        label="Confirmar senha"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
        disabled={loading}
      />

      <button
        type="submit"
        disabled={loading}
        className="btn-primary inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 px-5"
      >
        <UserPlus className="h-4 w-4" aria-hidden="true" />
        <span>{loading ? 'Solicitando cadastro...' : 'Solicitar cadastro'}</span>
      </button>

      <div className="border-t border-[var(--border-subtle)] pt-4 text-center text-sm text-[var(--ink-secondary)]">
        Já possui uma conta?{' '}
        <Link href="/login" className="linkbtn font-bold">
          Voltar ao login →
        </Link>
      </div>
    </form>
  )
}
