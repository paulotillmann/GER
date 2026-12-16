'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'

export function RefreshStatusButton() {
  const router = useRouter()
  const [refreshing, setRefreshing] = useState(false)

  function handleRefresh() {
    setRefreshing(true)
    router.refresh()
    setTimeout(() => setRefreshing(false), 600)
  }

  return (
    <button
      type="button"
      onClick={handleRefresh}
      disabled={refreshing}
      className="btn-pine inline-flex h-10 cursor-pointer items-center justify-center gap-2 px-5"
    >
      <RefreshCw
        className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{refreshing ? 'Verificando...' : 'Atualizar status'}</span>
    </button>
  )
}
