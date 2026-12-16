import Link from 'next/link'
import { Compass } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'

export default function NotFoundPage() {
  return (
    <AuthShell
      eyebrow="NAVEGAÇÃO"
      title="Página não encontrada"
      subtitle="O endereço acessado não existe ou não faz parte dos módulos liberados na fase atual do GER."
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-[18px] border border-[rgba(30,74,61,0.12)] bg-[var(--tile-sand)] px-4 py-3.5">
          <div className="space-y-1">
            <span className="eyebrow block text-[11px]">CÓDIGO HTTP</span>
            <p className="font-num text-[52px] text-[var(--ink-primary)]">
              404
            </p>
          </div>
          <div className="pill-shadow flex h-12 w-12 items-center justify-center rounded-full bg-white text-[var(--ink-primary)]">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          Verifique o endereço digitado na barra do navegador ou retorne à tela
          inicial do sistema.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="btn-primary inline-flex h-10 items-center px-5"
          >
            Ir para o início
          </Link>
          <Link
            href="/login"
            className="btn-outline inline-flex h-10 items-center px-5"
          >
            Ir para o login
          </Link>
        </div>
      </div>
    </AuthShell>
  )
}
