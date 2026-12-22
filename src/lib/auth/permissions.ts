export interface NavScreenItem {
  codigo: string
  nome: string
  rota: string
  somenteAdmin: boolean
}

export const IMPLEMENTED_SCREENS: readonly NavScreenItem[] = [
  {
    codigo: 'INICIO',
    nome: 'Início',
    rota: '/',
    somenteAdmin: false,
  },
  {
    codigo: 'PASTOS',
    nome: 'Pastos',
    rota: '/pastos',
    somenteAdmin: false,
  },
  {
    codigo: 'RACAS',
    nome: 'Raças',
    rota: '/racas',
    somenteAdmin: false,
  },
  {
    codigo: 'VACINAS',
    nome: 'Vacinas',
    rota: '/vacinas',
    somenteAdmin: false,
  },
  {
    codigo: 'ANIMAIS',
    nome: 'Animais',
    rota: '/animais',
    somenteAdmin: false,
  },
  {
    codigo: 'MATRIZES',
    nome: 'Matrizes',
    rota: '/matrizes',
    somenteAdmin: false,
  },
  {
    codigo: 'NASCIMENTOS',
    nome: 'Nascimentos',
    rota: '/nascimentos',
    somenteAdmin: false,
  },
  {
    codigo: 'DESMAMES',
    nome: 'Desmames',
    rota: '/desmames',
    somenteAdmin: false,
  },
  {
    codigo: 'SOLTEIROS',
    nome: 'Solteiros',
    rota: '/solteiros',
    somenteAdmin: false,
  },
  {
    codigo: 'MOVIMENTACOES',
    nome: 'Movimentações',
    rota: '/movimentacoes',
    somenteAdmin: false,
  },
  {
    codigo: 'VACINACOES',
    nome: 'Vacinações',
    rota: '/vacinacoes',
    somenteAdmin: false,
  },
  {
    codigo: 'CONSULTAS',
    nome: 'Consultas',
    rota: '/consultas',
    somenteAdmin: false,
  },
  {
    codigo: 'USUARIOS',
    nome: 'Usuários',
    rota: '/usuarios',
    somenteAdmin: true,
  },
  {
    codigo: 'PERFIS',
    nome: 'Perfis',
    rota: '/perfis',
    somenteAdmin: true,
  },
  {
    codigo: 'LIMPEZA_DADOS',
    nome: 'Limpeza de dados',
    rota: '/configuracoes/limpeza-dados',
    somenteAdmin: true,
  },
] as const

export function getRequiredScreenForPath(
  pathname: string
): NavScreenItem | null {
  if (pathname === '/') {
    return IMPLEMENTED_SCREENS[0]
  }
  return (
    IMPLEMENTED_SCREENS.find(
      (screen) =>
        screen.rota !== '/' &&
        (pathname === screen.rota || pathname.startsWith(`${screen.rota}/`))
    ) ?? null
  )
}

export function getPermittedNavItems(
  isAdmin: boolean,
  permittedCodes: string[]
): NavScreenItem[] {
  if (isAdmin) {
    return [...IMPLEMENTED_SCREENS]
  }
  const allowed = new Set(permittedCodes)
  return IMPLEMENTED_SCREENS.filter(
    (screen) => !screen.somenteAdmin && allowed.has(screen.codigo)
  )
}
