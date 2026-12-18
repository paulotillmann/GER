'use client'

import { useState } from 'react'
import { LogOut } from 'lucide-react'

interface LogoutButtonProps {
  variant?: 'outline' | 'pine'
  label?: string
  iconOnly?: boolean
  className?: string
}

export function LogoutButton({
  variant = 'outline',
  label = 'Sair',
  iconOnly = false,
  className = '',
}: LogoutButtonProps) {
  const [submitting, setSubmitting] = useState(false)
  const accessibleLabel = submitting ? 'Saindo...' : label

  return (
    <form
      action="/auth/logout"
      method="post"
      onSubmit={() => setSubmitting(true)}
    >
      <button
        type="submit"
        disabled={submitting}
        aria-label={iconOnly ? accessibleLabel : undefined}
        title={iconOnly ? accessibleLabel : undefined}
        className={`${variant === 'pine' ? 'btn-pine' : 'btn-outline'} inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap ${
          iconOnly ? 'h-8.5 w-8.5 p-0 2xl:h-10 2xl:w-10' : 'h-10 gap-2 px-4'
        } ${className}`}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {!iconOnly && <span>{accessibleLabel}</span>}
      </button>
    </form>
  )
}
