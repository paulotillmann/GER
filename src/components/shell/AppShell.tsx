'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ArrowLeftRight,
  Award,
  Beef,
  ChevronDown,
  FolderKanban,
  Home,
  MapPin,
  SearchCheck,
  Settings,
  Shield,
  ShieldPlus,
  Sprout,
  Syringe,
  Tag,
  Trash2,
  Users,
} from 'lucide-react'
import { LogoutButton } from '@/components/auth/LogoutButton'
import { CalfIcon } from '@/components/icons/CalfIcon'
import { CowIcon } from '@/components/icons/CowIcon'
import type { NavScreenItem } from '@/lib/auth/permissions'
import logoGer from '../../../img/logo-GER.png'

const CADASTROS_CODES = new Set(['PASTOS', 'RACAS', 'VACINAS', 'ANIMAIS'])
const CONFIGURACOES_CODES = new Set(['USUARIOS', 'PERFIS', 'LIMPEZA_DADOS'])

type OpenMenuKey =
  | 'top-cadastros'
  | 'dock-cadastros'
  | 'top-config'
  | 'dock-config'
  | null

function isRouteActive(pathname: string, rota: string): boolean {
  return rota === '/'
    ? pathname === '/'
    : pathname === rota || pathname.startsWith(`${rota}/`)
}

function buildNavEntries(items: NavScreenItem[]) {
  const cadastrosItems = items.filter((item) =>
    CADASTROS_CODES.has(item.codigo)
  )
  const configItems = items.filter((item) =>
    CONFIGURACOES_CODES.has(item.codigo)
  )
  const entries: Array<
    | { kind: 'item'; item: NavScreenItem }
    | { kind: 'cadastros'; items: NavScreenItem[] }
    | { kind: 'configuracoes'; items: NavScreenItem[] }
  > = []
  let insertedCadastros = false
  let insertedConfig = false

  for (const item of items) {
    if (CADASTROS_CODES.has(item.codigo)) {
      if (!insertedCadastros) {
        entries.push({ kind: 'cadastros', items: cadastrosItems })
        insertedCadastros = true
      }
      continue
    }
    if (CONFIGURACOES_CODES.has(item.codigo)) {
      if (!insertedConfig) {
        entries.push({ kind: 'configuracoes', items: configItems })
        insertedConfig = true
      }
      continue
    }
    entries.push({ kind: 'item', item })
  }

  return entries
}

interface AppShellProps {
  userName: string
  userEmail: string
  perfilName?: string
  navItems: NavScreenItem[]
  children: ReactNode
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'GR'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function getFirstName(name: string): string {
  const first = name.trim().split(/\s+/).find(Boolean)
  return first ?? 'Usuário'
}

function getIconForCode(codigo: string) {
  switch (codigo) {
    case 'PASTOS':
      return MapPin
    case 'RACAS':
      return Tag
    case 'VACINAS':
      return Syringe
    case 'ANIMAIS':
      return CowIcon
    case 'MATRIZES':
      return Award
    case 'NASCIMENTOS':
      return CalfIcon
    case 'DESMAMES':
      return Sprout
    case 'SOLTEIROS':
      return Beef
    case 'MOVIMENTACOES':
      return ArrowLeftRight
    case 'VACINACOES':
      return ShieldPlus
    case 'CONSULTAS':
      return SearchCheck
    case 'USUARIOS':
      return Users
    case 'PERFIS':
      return Shield
    case 'LIMPEZA_DADOS':
      return Trash2
    case 'INICIO':
    default:
      return Home
  }
}

function SubmenuPopover({
  ariaLabel,
  items,
  pathname,
  onSelect,
  className,
}: {
  ariaLabel: string
  items: NavScreenItem[]
  pathname: string
  onSelect: () => void
  className: string
}) {
  return (
    <div
      role="menu"
      aria-label={ariaLabel}
      className={`min-w-[196px] rounded-[20px] border border-[rgba(30,74,61,0.12)] bg-[var(--surface-card-pure)] p-1.5 ${className}`}
      style={{ boxShadow: 'var(--shadow-popover)' }}
    >
      <div className="flex flex-col gap-0.5">
        {items.map((subItem) => {
          const SubIcon = getIconForCode(subItem.codigo)
          const subActive = isRouteActive(pathname, subItem.rota)
          return (
            <Link
              key={subItem.codigo}
              href={subItem.rota}
              role="menuitem"
              onClick={onSelect}
              aria-current={subActive ? 'page' : undefined}
              className={`flex items-center gap-2.5 rounded-[14px] px-3 py-2 text-xs font-semibold whitespace-nowrap transition ${
                subActive ? '' : 'hover:bg-[var(--tile-sand)]'
              }`}
              style={
                subActive
                  ? {
                      background: 'var(--brasa-verde-pinho)',
                      color: 'var(--brasa-areia-fina)',
                    }
                  : {
                      color: 'var(--ink-primary)',
                    }
              }
            >
              <SubIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{subItem.nome}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

export function AppShell({
  userName,
  userEmail,
  navItems,
  children,
}: AppShellProps) {
  const pathname = usePathname()
  const initials = getInitials(userName)
  const firstName = getFirstName(userName)

  const [openMenu, setOpenMenu] = useState<OpenMenuKey>(null)
  const topCadastrosRef = useRef<HTMLDivElement>(null)
  const dockCadastrosRef = useRef<HTMLDivElement>(null)
  const topConfigRef = useRef<HTMLDivElement>(null)
  const dockConfigRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!openMenu) return

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null
      if (!target) return
      const refMap: Record<Exclude<OpenMenuKey, null>, HTMLDivElement | null> = {
        'top-cadastros': topCadastrosRef.current,
        'dock-cadastros': dockCadastrosRef.current,
        'top-config': topConfigRef.current,
        'dock-config': dockConfigRef.current,
      }
      const container = openMenu ? refMap[openMenu] : null
      if (container && !container.contains(target)) {
        setOpenMenu(null)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenMenu(null)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openMenu])

  const navEntries = buildNavEntries(navItems)

  return (
    <>
      {/* Header Desktop Flutuante (Tendra Shell + Brasa 60/30/10) */}
      <header
        className="sticky top-0 z-30 px-3 pt-2.5 pb-2 2xl:px-6 2xl:pt-3"
        style={{
          background: 'rgba(239, 232, 220, 0.88)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-1.5 xl:gap-2 2xl:max-w-[1440px] 2xl:gap-3">
          {/* Esquerda: Marca GER */}
          <Link
            href="/"
            aria-label="GER — Página inicial"
            className="inline-flex h-11 w-16 shrink-0 items-center justify-center transition hover:opacity-90 xl:w-20 2xl:h-14 2xl:w-24"
          >
            <Image
              src={logoGer}
              alt="GER — Gestão de Rebanho"
              preload
              className="h-[40px] w-auto object-contain xl:h-[44px] 2xl:h-[58px]"
            />
          </Link>

          {/* Centro: Navbar em pills flutuantes dinâmicos conforme perfil */}
          <nav
            aria-label="Main"
            className="flex items-center gap-0.5 xl:gap-1 2xl:gap-1.5"
          >
            {navEntries.map((entry) => {
              if (entry.kind === 'cadastros' || entry.kind === 'configuracoes') {
                const isCadastros = entry.kind === 'cadastros'
                const menuKey: Exclude<OpenMenuKey, null> = isCadastros
                  ? 'top-cadastros'
                  : 'top-config'
                const label = isCadastros ? 'Cadastros' : 'Configurações'
                const GroupIcon = isCadastros ? FolderKanban : Settings
                const isGroupActive = entry.items.some((sub) =>
                  isRouteActive(pathname, sub.rota)
                )
                const isOpen = openMenu === menuKey
                return (
                  <div
                    key={isCadastros ? 'CADASTROS' : 'CONFIGURACOES'}
                    ref={isCadastros ? topCadastrosRef : topConfigRef}
                    className="relative"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenu((prev) =>
                          prev === menuKey ? null : menuKey
                        )
                      }
                      aria-expanded={isOpen}
                      aria-haspopup="menu"
                      className="pill-shadow inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-full px-1.5 text-[10.5px] font-semibold whitespace-nowrap transition xl:h-8.5 xl:px-2 xl:text-[11px] 2xl:h-10 2xl:gap-1.5 2xl:px-3 2xl:text-[13px]"
                      style={
                        isGroupActive || isOpen
                          ? {
                              background: 'var(--brasa-verde-pinho)',
                              color: 'var(--brasa-areia-fina)',
                            }
                          : {
                              background: 'var(--surface-card-pure)',
                              color: 'var(--ink-primary)',
                            }
                      }
                    >
                      <GroupIcon
                        className="h-3.5 w-3.5 shrink-0 2xl:h-5 2xl:w-5"
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                      <ChevronDown
                        className={`h-3 w-3 shrink-0 transition-transform duration-150 2xl:h-3.5 2xl:w-3.5 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <SubmenuPopover
                        ariaLabel={`Submenus de ${label}`}
                        items={entry.items}
                        pathname={pathname}
                        onSelect={() => setOpenMenu(null)}
                        className={`absolute top-full z-50 mt-2 ${
                          isCadastros ? 'left-0' : 'right-0'
                        }`}
                      />
                    )}
                  </div>
                )
              }

              const { item } = entry
              const Icon = getIconForCode(item.codigo)
              const iconOnly = item.codigo === 'INICIO'
              const active = isRouteActive(pathname, item.rota)
              return (
                <Link
                  key={item.codigo}
                  href={item.rota}
                  aria-label={iconOnly ? item.nome : undefined}
                  title={iconOnly ? item.nome : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`pill-shadow inline-flex h-8 items-center justify-center rounded-full text-[10.5px] font-semibold whitespace-nowrap transition xl:h-8.5 xl:text-[11px] 2xl:h-10 2xl:text-[13px] ${
                    iconOnly
                      ? 'w-8 px-0 xl:w-8.5 2xl:w-10'
                      : 'gap-1 px-1.5 xl:px-2 2xl:gap-1.5 2xl:px-3'
                  }`}
                  style={
                    active
                      ? {
                          background: 'var(--brasa-verde-pinho)',
                          color: 'var(--brasa-areia-fina)',
                        }
                      : {
                          background: 'var(--surface-card-pure)',
                          color: 'var(--ink-primary)',
                        }
                  }
                >
                  <Icon
                    className="h-3.5 w-3.5 shrink-0 2xl:h-5 2xl:w-5"
                    aria-hidden="true"
                  />
                  {!iconOnly && <span>{item.nome}</span>}
                </Link>
              )
            })}
          </nav>

          {/* Direita: Conta ativa + Logout */}
          <div className="flex shrink-0 items-center gap-1.5 2xl:gap-2.5">
            <div
              className="pill-shadow flex items-center gap-1.5 rounded-full border border-[rgba(30,74,61,0.1)] bg-white py-0.5 pr-2 pl-1 2xl:gap-2 2xl:py-1 2xl:pr-3.5 2xl:pl-1.5"
              title={userEmail}
            >
              <div
                className="font-display flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-[var(--brasa-areia-fina)] 2xl:h-8 2xl:w-8 2xl:text-xs"
                style={{
                  background: 'var(--brasa-verde-pinho)',
                  boxShadow: '0 0 0 2px var(--accent-primary)',
                }}
              >
                {initials}
              </div>
              <span className="max-w-[84px] truncate text-[11px] font-bold text-[var(--ink-primary)] xl:max-w-[100px] 2xl:max-w-none 2xl:text-xs">
                {firstName}
              </span>
            </div>
            <LogoutButton iconOnly />
          </div>
        </div>
      </header>

      {/* Corpo Principal + Dock Vertical Verde Pinho (Desktop Only) */}
      <div className="mx-auto flex max-w-[1280px] min-w-[1024px] items-start gap-5 px-6 pt-4">
        <aside
          aria-label="Tools"
          className="dock-shadow sticky top-18 flex shrink-0 flex-col items-center gap-1 rounded-full p-1.5 2xl:top-24 2xl:gap-2 2xl:p-2"
          style={{ background: 'var(--brasa-verde-pinho)' }}
        >
          {navEntries.map((entry) => {
            if (entry.kind === 'cadastros' || entry.kind === 'configuracoes') {
              const isCadastros = entry.kind === 'cadastros'
              const menuKey: Exclude<OpenMenuKey, null> = isCadastros
                ? 'dock-cadastros'
                : 'dock-config'
              const label = isCadastros ? 'Cadastros' : 'Configurações'
              const GroupIcon = isCadastros ? FolderKanban : Settings
              const isGroupActive = entry.items.some((sub) =>
                isRouteActive(pathname, sub.rota)
              )
              const isOpen = openMenu === menuKey
              return (
                <div
                  key={isCadastros ? 'CADASTROS' : 'CONFIGURACOES'}
                  ref={isCadastros ? dockCadastrosRef : dockConfigRef}
                  className="relative"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenu((prev) =>
                        prev === menuKey ? null : menuKey
                      )
                    }
                    title={label}
                    aria-label={label}
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition hover:opacity-90 xl:h-8.5 xl:w-8.5 2xl:h-10 2xl:w-10"
                    style={
                      isGroupActive || isOpen
                        ? { background: 'var(--accent-primary)', color: '#FFFFFF' }
                        : { color: 'rgba(239, 232, 220, 0.85)' }
                    }
                  >
                    <GroupIcon
                      className="h-4.5 w-4.5 2xl:h-6 2xl:w-6"
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <SubmenuPopover
                      ariaLabel={`Submenus de ${label}`}
                      items={entry.items}
                      pathname={pathname}
                      onSelect={() => setOpenMenu(null)}
                      className="absolute top-0 left-full z-50 ml-2.5"
                    />
                  )}
                </div>
              )
            }

            const { item } = entry
            const Icon = getIconForCode(item.codigo)
            const active = isRouteActive(pathname, item.rota)
            return (
              <Link
                key={item.codigo}
                href={item.rota}
                title={item.nome}
                aria-label={item.nome}
                aria-current={active ? 'page' : undefined}
                className="flex h-8 w-8 items-center justify-center rounded-full transition hover:opacity-90 xl:h-8.5 xl:w-8.5 2xl:h-10 2xl:w-10"
                style={
                  active
                    ? { background: 'var(--accent-primary)', color: '#FFFFFF' }
                    : { color: 'rgba(239, 232, 220, 0.85)' }
                }
              >
                <Icon className="h-4.5 w-4.5 2xl:h-6 2xl:w-6" aria-hidden="true" />
              </Link>
            )
          })}
        </aside>

        <main className="min-w-0 flex-1 space-y-4">{children}</main>
      </div>
    </>
  )
}
