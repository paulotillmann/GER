import Link from 'next/link'
import {
  ArrowLeftRight,
  ArrowRight,
  Award,
  Beef,
  CheckCircle2,
  KeyRound,
  Lock,
  MapPin,
  SearchCheck,
  Shield,
  ShieldCheck,
  ShieldPlus,
  Sprout,
  Syringe,
  Tag,
  Users,
} from 'lucide-react'
import { CalfIcon } from '@/components/icons/CalfIcon'
import { AppShell } from '@/components/shell/AppShell'
import { requireActiveUser } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const { usuario, perfil, navItems, permittedScreenCodes } =
    await requireActiveUser('INICIO')
  const supabase = await createClient()

  const aprovadoEm = usuario.aprovado_em
    ? new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(usuario.aprovado_em))
    : 'Não informado'

  const canManageUsers = perfil.is_admin
  const canManageProfiles = perfil.is_admin
  const allowedSet = new Set(permittedScreenCodes)
  const canAccessPastos = perfil.is_admin || allowedSet.has('PASTOS')
  const canAccessRacas = perfil.is_admin || allowedSet.has('RACAS')
  const canAccessVacinas = perfil.is_admin || allowedSet.has('VACINAS')
  const canAccessAnimais = perfil.is_admin || allowedSet.has('ANIMAIS')
  const canAccessMatrizes = perfil.is_admin || allowedSet.has('MATRIZES')
  const canAccessNascimentos =
    perfil.is_admin || allowedSet.has('NASCIMENTOS')
  const canAccessDesmames = perfil.is_admin || allowedSet.has('DESMAMES')
  const canAccessMovimentacoes =
    perfil.is_admin || allowedSet.has('MOVIMENTACOES')
  const canAccessVacinacoes = perfil.is_admin || allowedSet.has('VACINACOES')
  const canAccessConsultas = perfil.is_admin || allowedSet.has('CONSULTAS')

  const [
    pastosCountRes,
    racasCountRes,
    vacinasCountRes,
    animaisCountRes,
    matrizesCountRes,
    partosCountRes,
    desmamesCountRes,
    movimentacoesCountRes,
    vacinacoesCountRes,
    consultasResumoRes,
  ] = await Promise.all([
    canAccessPastos
      ? supabase
          .from('pastos')
          .select('id', { count: 'exact', head: true })
          .eq('ativo', true)
      : Promise.resolve({ count: null }),
    canAccessRacas
      ? supabase
          .from('racas')
          .select('id', { count: 'exact', head: true })
          .eq('ativo', true)
      : Promise.resolve({ count: null }),
    canAccessVacinas
      ? supabase
          .from('vacinas')
          .select('id', { count: 'exact', head: true })
          .eq('ativo', true)
      : Promise.resolve({ count: null }),
    canAccessAnimais
      ? supabase.from('animais').select('id', { count: 'exact', head: true })
      : Promise.resolve({ count: null }),
    canAccessMatrizes
      ? supabase
          .from('animais')
          .select('id', { count: 'exact', head: true })
          .eq('categoria', 'MATRIZ')
      : Promise.resolve({ count: null }),
    canAccessNascimentos
      ? supabase.from('partos').select('id', { count: 'exact', head: true })
      : Promise.resolve({ count: null }),
    canAccessDesmames
      ? supabase.from('desmames').select('id', { count: 'exact', head: true })
      : Promise.resolve({ count: null }),
    canAccessMovimentacoes
      ? supabase
          .from('movimentacoes')
          .select('id', { count: 'exact', head: true })
      : Promise.resolve({ count: null }),
    canAccessVacinacoes
      ? supabase
          .from('aplicacoes_vacina')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'ATIVA')
      : Promise.resolve({ count: null }),
    canAccessConsultas
      ? supabase.rpc('ger_resumo_consultas_rebanho')
      : Promise.resolve({ data: null }),
  ])

  const consultasTotalAnimais =
    consultasResumoRes.data &&
    typeof consultasResumoRes.data === 'object' &&
    !Array.isArray(consultasResumoRes.data) &&
    'totais_gerais' in consultasResumoRes.data &&
    consultasResumoRes.data.totais_gerais &&
    typeof consultasResumoRes.data.totais_gerais === 'object' &&
    !Array.isArray(consultasResumoRes.data.totais_gerais) &&
    typeof (
      consultasResumoRes.data.totais_gerais as { total_animais?: unknown }
    ).total_animais === 'number'
      ? Number(
          (consultasResumoRes.data.totais_gerais as { total_animais: number })
            .total_animais
        )
      : 0

  const herdModules = [
    canAccessAnimais
      ? {
          codigo: 'ANIMAIS',
          href: '/animais',
          title: 'Cadastro de Animais',
          description:
            'Consultar fichas individuais, vínculos maternos e cadastrar animais solteiros iniciais.',
          count: animaisCountRes.count ?? 0,
          countLabel: 'cadastrado(s)',
          tileBg: 'var(--tile-peach)',
          iconBg: 'var(--brasa-verde-pinho)',
          Icon: Beef,
        }
      : null,
    canAccessMatrizes
      ? {
          codigo: 'MATRIZES',
          href: '/matrizes',
          title: 'Matrizes e Numeração',
          description:
            'Cadastrar matrizes existentes com número único e configurar o contador sequencial global.',
          count: matrizesCountRes.count ?? 0,
          countLabel: 'matriz(es)',
          tileBg: 'var(--tile-mint)',
          iconBg: 'var(--accent-primary)',
          Icon: Award,
        }
      : null,
    canAccessNascimentos
      ? {
          codigo: 'NASCIMENTOS',
          href: '/nascimentos',
          title: 'Nascimentos e Crias ao Pé',
          description:
            'Registrar partos, promover solteiras no 1º parto e cadastrar crias legadas ao pé.',
          count: partosCountRes.count ?? 0,
          countLabel: 'parto(s)',
          tileBg: 'var(--tile-butter)',
          iconBg: 'var(--brasa-verde-pinho)',
          Icon: CalfIcon,
        }
      : null,
    canAccessDesmames
      ? {
          codigo: 'DESMAMES',
          href: '/desmames',
          title: 'Desmame e Gado Solteiro',
          description:
            'Registrar desmame de crias ao pé para gado solteiro preservando histórico e mãe.',
          count: desmamesCountRes.count ?? 0,
          countLabel: 'desmame(s)',
          tileBg: 'var(--tile-sand)',
          iconBg: 'var(--accent-primary)',
          Icon: Sprout,
        }
      : null,
    canAccessMovimentacoes
      ? {
          codigo: 'MOVIMENTACOES',
          href: '/movimentacoes',
          title: 'Movimentação entre Pastos',
          description:
            'Transferir matrizes e solteiros entre pastos com acompanhamento automático das crias ao pé.',
          count: movimentacoesCountRes.count ?? 0,
          countLabel: 'registro(s)',
          tileBg: 'var(--tile-sky)',
          iconBg: 'var(--brasa-verde-pinho)',
          Icon: ArrowLeftRight,
        }
      : null,
    canAccessVacinacoes
      ? {
          codigo: 'VACINACOES',
          href: '/vacinacoes',
          title: 'Histórico de Vacinação',
          description:
            'Registrar aplicações individuais por animal e consultar o histórico sanitário cronológico.',
          count: vacinacoesCountRes.count ?? 0,
          countLabel: 'aplicação(ões)',
          tileBg: 'var(--tile-blush)',
          iconBg: 'var(--accent-primary)',
          Icon: ShieldPlus,
        }
      : null,
  ].filter((m): m is NonNullable<typeof m> => m !== null)

  const basicModules = [
    canAccessPastos
      ? {
          codigo: 'PASTOS',
          href: '/pastos',
          title: 'Cadastro de Pastos',
          description:
            'Gerenciar pastos e fazendas vinculadas para controle futuro de localização.',
          activeCount: pastosCountRes.count ?? 0,
          tileBg: 'var(--tile-mint)',
          iconBg: 'var(--brasa-verde-pinho)',
          Icon: MapPin,
        }
      : null,
    canAccessRacas
      ? {
          codigo: 'RACAS',
          href: '/racas',
          title: 'Cadastro de Raças',
          description:
            'Padronizar o catálogo de raças bovinas para registro dos animais.',
          activeCount: racasCountRes.count ?? 0,
          tileBg: 'var(--tile-sand)',
          iconBg: 'var(--accent-primary)',
          Icon: Tag,
        }
      : null,
    canAccessVacinas
      ? {
          codigo: 'VACINAS',
          href: '/vacinas',
          title: 'Cadastro de Vacinas',
          description:
            'Manter vacinas sanitárias disponíveis para histórico de vacinação.',
          activeCount: vacinasCountRes.count ?? 0,
          tileBg: 'var(--tile-sky)',
          iconBg: 'var(--brasa-verde-pinho)',
          Icon: Syringe,
        }
      : null,
  ].filter((m): m is NonNullable<typeof m> => m !== null)

  return (
    <AppShell
      userName={usuario.nome}
      userEmail={usuario.email}
      perfilName={perfil.nome}
      navItems={navItems}
    >
      {/* Cabeçalho de Banner (Tendra Desktop) */}
      <section className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">
            GER · REBANHO, RASTREABILIDADE E GOVERNANÇA (SPEC-09)
          </p>
          <h1 className="font-display text-[34px] leading-[1.1] font-extrabold text-[var(--ink-primary)]">
            Olá, {usuario.nome}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Sessão autenticada e autorizada no PostgreSQL com perfil{' '}
            <strong className="text-[var(--ink-primary)]">{perfil.nome}</strong>
            .
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="status-pill bg-[var(--tile-mint)] text-[var(--status-success)]">
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: 'var(--status-success)' }}
            />
            CONTA ATIVA
          </span>
        </div>
      </section>

      {/* Tiles KPI da Sessão Real */}
      <section className="grid grid-cols-3 gap-4">
        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-mint)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="eyebrow">STATUS DA CONTA</span>
            <CheckCircle2
              className="h-4 w-4"
              style={{ color: 'var(--status-success)' }}
            />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            ATIVO
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Verificado via RLS no banco de dados
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-sand)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="eyebrow">PERFIL ATRIBUÍDO</span>
            <ShieldCheck className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-display text-xl font-extrabold text-[var(--ink-primary)]">
            {perfil.nome}
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            {perfil.is_admin
              ? 'Acesso administrativo integral'
              : `${navItems.length} tela(s) autorizada(s)`}
          </p>
        </article>

        <article
          className="flex flex-col justify-between gap-1 rounded-[18px] border border-[rgba(30,74,61,0.08)] px-4 py-3"
          style={{ background: 'var(--tile-butter)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="eyebrow">FASE DO PROJETO</span>
            <Lock className="h-4 w-4 text-[var(--ink-primary)]" />
          </div>
          <div className="font-num text-[30px] text-[var(--ink-primary)]">
            SPEC-09
          </div>
          <p className="font-mono-meta text-xs text-[var(--ink-secondary)]">
            Consultas e rastreabilidade integral ativa · SPECs 00–09
          </p>
        </article>
      </section>

      {/* Atalho Dedicado — Consultas e Rastreabilidade (SPEC-09 · Somente Leitura) */}
      {canAccessConsultas && (
        <section className="bento-card space-y-3 px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">CONSULTAS &amp; RASTREABILIDADE · SPEC-09</p>
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Visão consolidada do rebanho
              </h2>
            </div>
            <span className="font-mono-meta rounded-full bg-[var(--tile-mint)] px-3 py-1 text-xs font-semibold text-[var(--status-success)]">
              SOMENTE LEITURA
            </span>
          </div>

          <Link
            href="/consultas"
            className="group flex items-center justify-between gap-4 rounded-[18px] border border-[rgba(30,74,61,0.14)] px-5 py-4 transition hover:border-[var(--accent-primary)]"
            style={{ background: 'var(--brasa-verde-pinho)' }}
          >
            <div className="flex items-start gap-4">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white"
                style={{ background: 'var(--accent-primary)' }}
              >
                <SearchCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--brasa-areia-fina)]">
                  Consultas e Rastreabilidade Integral
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[rgba(239,232,220,0.85)]">
                  Pesquisar por número de matriz, referência materna, ID, raça,
                  pasto ou fazenda; conferir contagens sem duplicidade e abrir a
                  linha do tempo completa do animal.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-5">
              <div className="text-right">
                <div className="font-num text-[32px] text-[var(--brasa-areia-fina)]">
                  {consultasTotalAnimais}
                </div>
                <span className="font-mono-meta text-[11px] text-[rgba(239,232,220,0.75)]">
                  animal(is) rastreáveis
                </span>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-[var(--accent-primary)] transition group-hover:translate-x-1" />
            </div>
          </Link>
        </section>
      )}

      {/* Atalhos Dinâmicos — Rebanho (SPECs 03 e 04) */}
      {herdModules.length > 0 && (
        <section className="bento-card space-y-3 px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">REBANHO E IDENTIFICAÇÃO · SPECs 03–08</p>
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Módulos de rebanho autorizados
              </h2>
            </div>
            <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
              ACESSO POR PERMISSÃO DE TELA
            </span>
          </div>

          <div
            className={`grid gap-4 ${
              herdModules.length === 1
                ? 'grid-cols-1'
                : herdModules.length === 2 || herdModules.length === 4
                  ? 'grid-cols-2'
                  : 'grid-cols-3'
            }`}
          >
            {herdModules.map((mod) => {
              const Icon = mod.Icon
              return (
                <Link
                  key={mod.codigo}
                  href={mod.href}
                  className="group flex items-center justify-between gap-4 rounded-[18px] border border-[rgba(30,74,61,0.1)] px-4 py-3 transition hover:border-[var(--accent-primary)]"
                  style={{ background: mod.tileBg }}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white"
                      style={{ background: mod.iconBg }}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                        {mod.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {mod.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-5">
                    <div className="text-right">
                      <div className="font-num text-[28px] text-[var(--ink-primary)]">
                        {mod.count}
                      </div>
                      <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                        {mod.countLabel}
                      </span>
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-[var(--ink-primary)] transition group-hover:translate-x-1 group-hover:text-[var(--accent-primary)]" />
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Atalhos Dinâmicos — Cadastros Básicos (SPEC-02) */}
      {basicModules.length > 0 && (
        <section className="bento-card space-y-3 px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">CADASTROS BÁSICOS · SPEC-02</p>
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Catálogos operacionais autorizados
              </h2>
            </div>
            <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
              ACESSO POR PERMISSÃO DE TELA
            </span>
          </div>

          <div
            className={`grid gap-4 ${
              basicModules.length === 1
                ? 'grid-cols-1'
                : basicModules.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-3'
            }`}
          >
            {basicModules.map((mod) => {
              const Icon = mod.Icon
              return (
                <Link
                  key={mod.codigo}
                  href={mod.href}
                  className="group flex flex-col justify-between gap-2.5 rounded-[18px] border border-[rgba(30,74,61,0.1)] px-4 py-3 transition hover:border-[var(--accent-primary)]"
                  style={{ background: mod.tileBg }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                      style={{ background: mod.iconBg }}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="text-right">
                      <div className="font-num text-[28px] text-[var(--ink-primary)]">
                        {mod.activeCount}
                      </div>
                      <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                        ativo(s)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                        {mod.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {mod.description}
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-[var(--ink-primary)] transition group-hover:translate-x-1 group-hover:text-[var(--accent-primary)]" />
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Atalhos Autorizados — Administração */}
      {(canManageUsers || canManageProfiles) && (
        <section className="bento-card space-y-3 px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">ADMINISTRAÇÃO DO SISTEMA</p>
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Módulos administrativos liberados
              </h2>
            </div>
            <span className="font-mono-meta text-xs text-[var(--ink-muted)]">
              ACESSO ADMINISTRATIVO PROTEGIDO
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {canManageUsers && (
              <Link
                href="/usuarios"
                className="group flex items-center justify-between rounded-[18px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-sand)] px-4 py-3 transition hover:border-[var(--accent-primary)]"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                    style={{ background: 'var(--brasa-verde-pinho)' }}
                  >
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                      Gestão de Usuários
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Aprovar cadastros pendentes, atribuir perfis, bloquear ou
                      reativar contas e consultar auditoria.
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-[var(--ink-primary)] transition group-hover:translate-x-1 group-hover:text-[var(--accent-primary)]" />
              </Link>
            )}

            {canManageProfiles && (
              <Link
                href="/perfis"
                className="group flex items-center justify-between rounded-[18px] border border-[rgba(30,74,61,0.1)] bg-[var(--tile-sky)] px-4 py-3 transition hover:border-[var(--accent-primary)]"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                    style={{ background: 'var(--accent-primary)' }}
                  >
                    <Shield className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                      Perfis e Permissões
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Criar perfis personalizados e definir as telas autorizadas
                      para cada grupo operacional.
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-[var(--ink-primary)] transition group-hover:translate-x-1 group-hover:text-[var(--accent-primary)]" />
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Card Bento de Resumo da Identidade */}
      <section className="bento-card space-y-3 px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">IDENTIDADE &amp; GOVERNANÇA</p>
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Dados da conta autenticada
            </h2>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/redefinir-senha"
              className="btn-outline inline-flex h-9 items-center gap-1.5 px-3.5 text-xs"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Alterar senha</span>
            </Link>
            <span className="font-mono-meta rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs text-[var(--ink-primary)]">
              ID {usuario.id.slice(0, 8)}
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-4 border-t border-[var(--border-subtle)] pt-3">
          <div>
            <dt className="eyebrow text-[11px]">E-MAIL DE ACESSO</dt>
            <dd className="font-mono-meta mt-1 text-sm break-all text-[var(--ink-primary)]">
              {usuario.email}
            </dd>
          </div>
          <div>
            <dt className="eyebrow text-[11px]">APROVADO EM</dt>
            <dd className="font-mono-meta mt-1 text-sm text-[var(--ink-primary)]">
              {aprovadoEm}
            </dd>
          </div>
          <div>
            <dt className="eyebrow text-[11px]">TELAS AUTORIZADAS</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {navItems.map((item) => (
                <span
                  key={item.codigo}
                  className="font-mono-meta rounded-full bg-[var(--tile-sand)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-primary)]"
                >
                  {item.nome}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </section>
    </AppShell>
  )
}
