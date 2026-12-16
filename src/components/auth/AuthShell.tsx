import type { ReactNode } from 'react'
import Image from 'next/image'
import { LockKeyhole, CheckCircle2 } from 'lucide-react'
import logoGerBranca from '../../../img/logo-GER-branca.png'

interface AuthShellProps {
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
}

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: AuthShellProps) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1180px] min-w-[960px] items-center justify-center px-8 py-10">
      <div className="grid w-full grid-cols-12 gap-6">
        {/* Card de Marca / Âncora Escura Verde Pinho (Brasa 30%) */}
        <section
          aria-label="Identidade do sistema GER"
          className="col-span-5 flex flex-col justify-between gap-8 rounded-[24px] p-9 text-[var(--ink-on-dark)]"
          style={{
            background: 'var(--brasa-verde-pinho)',
            boxShadow: 'var(--shadow-dock)',
          }}
        >
          <div className="space-y-6">
            <div className="relative flex justify-center">
              <Image
                src={logoGerBranca}
                alt="GER — Gestão de Rebanho"
                preload
                className="-mt-2 -mb-5 h-48 w-auto translate-x-1"
              />
              <span className="font-mono-meta absolute top-0 right-0 rounded-full border border-[rgba(239,232,220,0.2)] px-3 py-1 text-[11.5px] opacity-90">
                v1.1
              </span>
            </div>

            <div className="space-y-2.5 pt-2">
              <h2 className="font-display text-[28px] leading-[1.15] font-extrabold text-[var(--brasa-areia-fina)]">
                Controle zootécnico com segurança desde a origem.
              </h2>
              <p className="text-[14.5px] leading-relaxed opacity-85">
                Identificação permanente, histórico sanitário e governança de
                acesso protegida por banco de dados e políticas RLS.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-[rgba(239,232,220,0.16)] pt-6">
            <div className="flex items-start gap-3">
              <LockKeyhole
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{ color: 'var(--accent-primary)' }}
              />
              <div>
                <p className="text-sm font-semibold text-[var(--brasa-areia-fina)]">
                  Aprovação administrativa obrigatória
                </p>
                <p className="text-xs leading-relaxed opacity-75">
                  Todo novo cadastro nasce com status PENDENTE e aguarda
                  liberação de perfil por um administrador.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{ color: 'var(--accent-primary)' }}
              />
              <div>
                <p className="text-sm font-semibold text-[var(--brasa-areia-fina)]">
                  Autorização verificada no servidor
                </p>
                <p className="text-xs leading-relaxed opacity-75">
                  Permissões por tela e estado da conta validados a cada
                  requisição.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Card Bento Principal (Brasa 60%) */}
        <main className="bento-card col-span-7 flex flex-col justify-center px-8 py-6">
          <div className="mx-auto w-full max-w-[460px] space-y-4">
            <header className="space-y-1.5">
              <p className="eyebrow">{eyebrow}</p>
              <h1 className="font-display text-[32px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
                {title}
              </h1>
              <p
                className="text-[15px] leading-relaxed"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {subtitle}
              </p>
            </header>

            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
