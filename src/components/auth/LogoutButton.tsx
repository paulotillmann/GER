'use client'

import { useState } from 'react'
import { LogOut } from 'lucide-react'

interface LogoutButtonProps {
  variant?: 'outline' | 'pine'
  label?: string
  className?: string
}

export function LogoutButton({
  variant = 'outline',
  label = 'Sair',
  className = '',
}: LogoutButtonProps) {
  const [submitting, setSubmitting] = useState(false)

  return (
    <form
      action="/auth/logout"
      method="post"
      onSubmit={() => setSubmitting(true)}
    >
      <button
        type="submit"
        disabled={submitting}
        className={`${variant === 'pine' ? 'btn-pine' : 'btn-outline'} inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 px-4 whitespace-nowrap ${className}`}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>{submitting ? 'Saindo...' : label}</span>
      </button>
    </form>
  )
}
