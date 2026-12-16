# GER — SPEC-00 — Relatório de Implementação e Testes

**Data:** 11/12/2026  
**Escopo autorizado:** Exclusivamente **SPEC-00 — Fundação, Arquitetura e Autenticação**  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`)

---

## 1. Resumo Executivo

A fundação arquitetural e de autenticação da **SPEC-00** foi implementada sobre a base Next.js 16 + React 19 + TypeScript + Tailwind CSS v4 + Supabase, respeitando integralmente a skill **Brasa Design System** e as restrições de escopo:

- Nenhuma tabela operacional das SPECs futuras (`01` a `09`) foi criada antecipadamente.
- Nenhuma conta administradora foi criada nesta etapa (exclusiva da SPEC-01).
- `GER_SPECS_COMPLETO.md` foi preservado intacto.
- Todos os fluxos de autenticação, cadastro público `PENDENTE`, bloqueio de acesso, proteção de rotas no servidor/proxy e políticas RLS foram aplicados no projeto Supabase `fkyfeattdaixdwizigbg` e validados por execução real.

**Resultado consolidado dos cenários (T00.01 a T00.11):**
- **9 `PASS`:** `T00.01`, `T00.02`, `T00.03`, `T00.05`, `T00.06`, `T00.07`, `T00.08`, `T00.09`, `T00.11`
- **1 `PASS` parcial / verificação visual interativa em Chrome `BLOCKED`:** `T00.10` (tokens, classes e HTML servidos validados; Chrome DevTools MCP bloqueado por ausência de `DevToolsActivePort`)
- **1 `BLOCKED`:** `T00.04` (disparo de e-mail via `resetPasswordForEmail` atingiu `429 over_email_send_rate_limit` no SMTP padrão do Supabase e requer caixa postal real para clique no link; porém a rotina autenticada `updateUser({ password })` e re-login com nova senha foram verificados com êxito)
- **0 `FAIL`** | **0 `NOT RUN`**

---

## 2. Diagnóstico Inicial do Projeto

Na auditoria inicial do workspace `c:\GER` e do projeto Supabase vinculado em `.env.local`:
- **Aplicação existente:** Next.js `16.5.1` (App Router), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `^4.3.5`, `@supabase/supabase-js` `^2.120.0`, `@supabase/ssr` `^0.12.7`, `lucide-react` `^1.89.0`.
- **Estado inicial do frontend:** `src/app/page.tsx` exibia um mockup estático de estúdio (`Painel do Estúdio`), sem telas de login/cadastro/autenticação.
- **Camada Supabase pré-existente:** `src/lib/supabase/{env,client,server,proxy}.ts` e `src/proxy.ts` existentes, porém apenas com `getClaims()` sem guarda de rota ou consulta de status em banco.
- **Estado inicial do banco (`fkyfeattdaixdwizigbg`):** `ACTIVE_HEALTHY`, PostgreSQL `17.12.0.002`, `0` tabelas em `public`, `0` migrations aplicadas, `0` registros em `auth.users`.
- **Observação de plataforma:** Havia a função nativa pré-existente `public.rls_auto_enable()` (event trigger `SECURITY DEFINER`), geradora de 2 alertas `WARN` no Security Advisor, mantida sem alterações por pertencer à plataforma.

---

## 3. Skill de Frontend Localizada e Diretrizes Aplicadas

- **Localização:** `c:\GER\.agents\skills\brasa-design-system\` (`SKILL.md`, `references/color-palette-brasa.md`, `references/components-buttons-boxes.md`, `references/layouts-and-navigation.md`, `references/typography-politicometro.md`, `resources/tokens.css`).
- **Diretrizes aplicadas:**
  - **Paleta Brasa 60/30/10:** Areia Fina (`#EFE8DC`) e cards `--surface-card` (`#FAF7F2`) predominantes (~60%); Verde Pinho (`#1E4A3D`) na âncora institucional, dock esquerdo, cabeçalhos, tipografia e botões estruturais `.btn-pine` (~30%); Abóbora Viva (`#F07A2E`) restrita aos CTAs principais `.btn-primary`, anéis de foco `--accent-ring` e indicadores ativos (~10%).
  - **Arquitetura Tendra:** `AppShell` com header flutuante em pill, dock vertical esquerdo Verde Pinho (desktop) e gaveta mobile + barra inferior fixa (`≤659px`), cards Bento `24px` (`--radius-card`), tiles internos `18px` (`--radius-tile`), botões pill (`9999px`) e ausência de `<footer>` tradicional.
  - **Tipografia Politicômetro (4 papéis):** `--f-display` (`Plus Jakarta Sans`), `--f-body` (`Inter`), `--f-numeros` (`Barlow Condensed` com `tabular-nums`, peso `800`, `line-height: 0.86`) e `--f-mono` (`IBM Plex Mono`) para metadados técnicos, IDs e timestamps.

---

## 4. Arquivos Criados e Alterados

### Criados
- `supabase/migrations/20261211180000_spec00_fundacao_autenticacao.sql`
- `src/types/database.types.ts`
- `src/lib/auth/validation.ts`
- `src/lib/auth/session.ts`
- `src/app/auth/callback/route.ts`
- `src/app/auth/confirm/route.ts`
- `src/app/auth/logout/route.ts`
- `src/components/auth/AuthShell.tsx`
- `src/components/auth/PasswordInput.tsx`
- `src/components/auth/LogoutButton.tsx`
- `src/components/shell/AppShell.tsx`
- `src/app/login/page.tsx` e `src/app/login/LoginForm.tsx`
- `src/app/cadastro/page.tsx` e `src/app/cadastro/CadastroForm.tsx`
- `src/app/confirmar-email/page.tsx` e `src/app/confirmar-email/ResendEmailButton.tsx`
- `src/app/recuperar-senha/page.tsx` e `src/app/recuperar-senha/RecuperarSenhaForm.tsx`
- `src/app/redefinir-senha/page.tsx` e `src/app/redefinir-senha/RedefinirSenhaForm.tsx`
- `src/app/pendente/page.tsx` e `src/app/pendente/RefreshStatusButton.tsx`
- `src/app/bloqueado/page.tsx`
- `src/app/acesso-negado/page.tsx`
- `src/app/not-found.tsx`
- `docs/GER_ARQUITURA_E_MODELO_DADOS.md`
- `GER_SPEC_00_RELATORIO_TESTES.md`
- `GER_STATUS_ATUAL.md`

### Alterados
- `.env.example` (adição de `NEXT_PUBLIC_SITE_URL`)
- `src/lib/supabase/env.ts` (adição de `getSiteUrl`)
- `src/lib/supabase/client.ts` (tipagem `Database`)
- `src/lib/supabase/server.ts` (tipagem `Database`)
- `src/lib/supabase/proxy.ts` (validação via `getUser()`, consulta de status em `public.usuarios`, redirecionamento por estado e `Cache-Control: private, no-store`)
- `src/app/layout.tsx` (metadados do GER)
- `src/app/globals.css` (classes utilitárias `.btn-ghost`, `.btn-danger`, `.linkbtn`, `.input-well`, `.status-pill`)
- `src/app/page.tsx` (tela inicial protegida por `requireActiveUser()` exibindo apenas dados reais da sessão SPEC-00)
- `README.md` (documentação atualizada para GER SPEC-00)

### Preservados sem modificação
- `GER_SPECS_COMPLETO.md` (confirmado via `git diff -- GER_SPECS_COMPLETO.md` sem alterações)
- `.env.local`

---

## 5. Dependências Instaladas

Nenhuma nova dependência NPM foi adicionada; todas as dependências necessárias já constavam no `package.json` e `pnpm-lock.yaml` originais (`next@16.5.1`, `react@19.3.1`, `@supabase/supabase-js@2.120.0`, `@supabase/ssr@0.12.7`, `lucide-react@1.89.0`).

---

## 6. Migrations Criadas e Aplicadas

- **Arquivo local:** `supabase/migrations/20261211180000_spec00_fundacao_autenticacao.sql`
- **Aplicada no projeto `fkyfeattdaixdwizigbg`:** versão `20261211205229`, nome `spec00_fundacao_autenticacao` (confirmado via `list_migrations`).

---

## 7. Estruturas Implementadas no Supabase

- **Schema privado:** `private` (sem exposição PostgREST; `REVOKE ALL` de `public`, `anon`, `authenticated`).
- **Tabelas em `public` (todas com RLS habilitado):**
  - `public.perfis` (`id`, `nome`, `descricao`, `is_admin`, `protegido`, `created_at`, `updated_at`; índice único normalizado `idx_perfis_nome_normalizado`).
  - `public.telas` (`codigo` PK, `nome`, `rota` unique, `descricao`, `implementada`, `ordem`, `created_at`, `updated_at`).
  - `public.perfil_telas` (`perfil_id`, `tela_codigo`, PK composta; índice `idx_perfil_telas_tela_codigo`).
  - `public.usuarios` (`id` PK FK `auth.users`, `nome`, `email`, `status` default `'PENDENTE'`, `perfil_id` FK `perfis`, `aprovado_por` FK `usuarios`, `aprovado_em`, `created_at`, `updated_at`; `CHECK` de invariantes de status e índices `idx_usuarios_perfil_id`, `idx_usuarios_aprovado_por`, `idx_usuarios_status`, `idx_usuarios_email_lower`).
- **Funções e triggers (`private.*` com `SET search_path = ''`):**
  - `private.set_updated_at()` + triggers `BEFORE UPDATE`.
  - `private.handle_new_auth_user()` + trigger `on_auth_user_created` em `auth.users` (força `status = 'PENDENTE'` e `perfil_id = NULL`).
  - `private.handle_auth_user_email_sync()` + trigger `on_auth_user_email_updated` em `auth.users`.
  - `private.usuario_esta_ativo()`, `private.usuario_e_admin()`, `private.usuario_tem_tela(text)`.

---

## 8. Políticas de Segurança

- `REVOKE ALL` nas 4 tabelas para `public`, `anon`, `authenticated`; apenas `GRANT SELECT` concedido a `authenticated` (nenhum `INSERT`/`UPDATE`/`DELETE` permitido pelo cliente).
- **RLS ativo nas 4 tabelas:**
  - `usuarios_select_own`: `authenticated` lê somente `auth.uid() = id`.
  - `perfis_select_own_when_active`: `authenticated` lê apenas o próprio perfil quando `private.usuario_esta_ativo()`.
  - `telas_select_permitted_when_active`: `authenticated` lê apenas telas permitidas ao seu perfil quando `private.usuario_esta_ativo()`.
  - `perfil_telas_select_own_when_active`: `authenticated` lê apenas vínculos do próprio perfil quando `private.usuario_esta_ativo()`.
- **Security Advisors (`get_advisors`):** Nenhum alerta novo gerado pelas tabelas, policies ou funções criadas; apenas os 2 avisos pré-existentes referentes à função nativa `public.rls_auto_enable()`.

---

## 9. Resultado Individual dos Testes

| ID | Cenário | Resultado | Observação |
|---|---|---|---|
| `T00.01` | Cadastro gera `PENDENTE` | **PASS** | `signUp` com metadados maliciosos (`status: ATIVO`, `is_admin: true`, `perfil_id` falso) gravou `status='PENDENTE'`, `perfil_id=null`, `aprovado_por=null`, `aprovado_em=null` em `public.usuarios`. |
| `T00.02` | Confirmação de e-mail não ativa conta | **PASS** | Após definir `email_confirmed_at = now()` no usuário de teste em `auth.users`, `public.usuarios` permaneceu `status='PENDENTE'` e `perfil_id=null`. |
| `T00.03` | Login válido/inválido | **PASS** | Senha inválida retornou `Invalid login credentials`; senha válida autenticou sessão real do usuário confirmado. |
| `T00.04` | Recuperação real | **BLOCKED** | `resetPasswordForEmail` retornou `429 over_email_send_rate_limit` no SMTP padrão do Supabase e não há caixa postal externa acessível para clicar no link; em sessão autenticada, `updateUser({ password })` e novo login com a senha atualizada funcionaram sem erro. |
| `T00.05` | Logout | **PASS** | `POST /auth/logout` retornou `303` para `/login?mensagem=sessao-encerrada`, limpou os cookies (`remainingCookies=0`) e requisição subsequente a `/pendente` redirecionou `307` para `/login`. |
| `T00.06` | Rota privada bloqueada | **PASS** | Sem sessão: `/`, `/pendente` e `/bloqueado` retornaram `307` para `/login`. Com usuário `PENDENTE`: `/` e `/rota-inexistente-spec00` redirecionaram `307` para `/pendente`. Com usuário `BLOQUEADO`: `/` redirecionou `307` para `/bloqueado`. |
| `T00.07` | Tentativa de alterar status/perfil via API negada | **PASS** | `anon` recebeu `permission denied for table ...` nas 4 tabelas. Usuário `PENDENTE` leu apenas 1 linha própria em `usuarios`, `0` linhas em `perfis`/`telas`/`perfil_telas` e recebeu `403` / SQLSTATE `42501` (`permission denied`) em `UPDATE`, `PATCH` direto no PostgREST, `INSERT` e `DELETE`. |
| `T00.08` | Ausência de segredos no bundle | **PASS** | Varredura em `src/` e `.next/static/` confirmou ausência de `service_role`, `sb_secret_*` ou chaves privadas (única menção literal em `.next/static` é a checagem de prefixo da biblioteca `@supabase/supabase-js`). `.env.local` segue ignorado pelo `.gitignore`. |
| `T00.09` | Migration reproduzível | **PASS** | Migration versionada aplicada sem erros (`20261211205229`), `list_tables` confirmou 4 tabelas com RLS ativo e FKs/constraints esperadas; `get_advisors` sem novos alertas de segurança. |
| `T00.10` | Skill aplicada | **PASS** *(visual Chrome DevTools BLOCKED)* | CSS compilado servido por `/login` confirmou `#efe8dc`, `#1e4a3d`, `#f07a2e`, `tabular-nums`, `--f-numeros`, `--f-mono`; HTML servido confirmou `.bento-card`, `.eyebrow`, `.btn-primary`, `.font-num` e `Mostrar senha`. A inspeção interativa no navegador via Chrome DevTools MCP ficou `BLOCKED` pela ausência de `DevToolsActivePort`. |
| `T00.11` | Build e typecheck | **PASS** | `pnpm typecheck` (`tsc --noEmit`), `pnpm lint` (`eslint`) e `pnpm build` (`next build`) finalizaram com código `0` e zero erros. |

---

## 10. Evidências de Execução

- **Build e checagens estáticas:** `tsc --noEmit`, `eslint` e `next build` (Next.js `16.5.1` Turbopack) concluídos com exit code `0`, gerando todas as rotas da SPEC-00 (`/`, `/login`, `/cadastro`, `/confirmar-email`, `/recuperar-senha`, `/redefinir-senha`, `/pendente`, `/bloqueado`, `/acesso-negado`, `/auth/callback`, `/auth/confirm`, `/auth/logout`, `/_not-found`).
- **T00.01 / T00.02 (SQL pós-signup e pós-confirmação):** usuário temporário `5484172d-f66f-4f6f-a47b-ea65b44021da` (`ger.spec00.audit@mailinator.com`) criado com `raw_user_meta_data` contendo tentativa de escalonamento; `public.usuarios` registrou `status = 'PENDENTE'` e `perfil_id = null` antes e após `email_confirmed_at = now()`.
- **T00.07 (PostgREST & RLS real):**
  - `ANON_USUARIOS/PERFIS/TELAS/PERFIL_TELAS`: `"permission denied for table ..."`
  - `T00.07_SELECT_OWN`: `count=1`, `status='PENDENTE'`, `perfil_id=null`
  - `T00.07_DIRECT_PATCH_HTTP`: `403`, `code: "42501"`, `"permission denied for table usuarios"`
  - `T00.07_INSERT_USUARIO` / `DELETE_USUARIO` / `INSERT_PERFIS`: `code: "42501"`
  - `T00.07_SELECT_PERFIS` / `TELAS` / `PERFIL_TELAS`: `count=0`
- **T00.05 / T00.06 (SSR & Proxy HTTP real em `localhost:3000`):**
  - Sem sessão: `UNAUTH / -> 307 loc=/login`, `UNAUTH /pendente -> 307 loc=/login?next=%2Fpendente`, `UNAUTH /bloqueado -> 307 loc=/login?next=%2Fbloqueado`.
  - Sessão `PENDENTE`: `PENDENTE GET / -> 307 loc=/pendente`, `PENDENTE GET /pendente -> 200`, `POST /auth/logout -> 303 loc=http://localhost:3000/login?mensagem=sessao-encerrada remainingCookies=0`, `AFTER_LOGOUT GET /pendente -> 307 loc=/login?next=%2Fpendente`.
  - Sessão `BLOQUEADO`: `BLOQ_GET_/=307 loc=/bloqueado`, `BLOQ_GET_/bloqueado=200`.
- **Limpeza pós-teste:** Usuário temporário removido de `public.usuarios` e `auth.users`; consulta final confirmou `auth_users_count = 0`, `usuarios_count = 0`, `perfis_count = 0`, `telas_count = 0`, `perfil_telas_count = 0`.

---

## 11. Pendências, Riscos e Impedimentos

1. **T00.04 (`BLOCKED` no disparo de e-mail):** O SMTP padrão do Supabase aplica limite estrito de envios (`429 over_email_send_rate_limit`) e não houve acesso a uma caixa de entrada real para clicar no link de recuperação. Recomenda-se configurar SMTP próprio no painel do Supabase Auth e validar o fluxo completo em homologação manual.
2. **Inspeção visual em Chrome DevTools (`BLOCKED`):** O servidor MCP `chrome_devtools` não pôde conectar porque `C:\Users\Dell\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` não estava ativo. A conferência visual em desktop e mobile (`≤659px`) deve ser feita na homologação manual.
3. **Configuração de URLs no Supabase Auth:** Confirmar no painel do projeto (`Authentication > URL Configuration`) que `Site URL` e `Redirect URLs` contemplam `http://localhost:3000/auth/callback` e `http://localhost:3000/auth/confirm` (e os domínios de homologação/produção futuros), bem como o template de e-mail se optar pelo fluxo `token_hash` em `/auth/confirm`.

---

## 12. Checklist de Homologação Manual

- [ ] Conferir no Dashboard Supabase (`Authentication > URL Configuration`) se `http://localhost:3000/auth/callback` e `http://localhost:3000/auth/confirm` estão autorizados.
- [ ] Subir a aplicação (`pnpm dev` ou `pnpm start`) e acessar `/cadastro`: criar um usuário com e-mail real acessível e validar visualmente o layout Brasa em desktop e mobile (`≤659px`).
- [ ] Clicar no link real do e-mail de confirmação recebido e confirmar que o usuário cai em `/pendente` mantendo `status = 'PENDENTE'` em `public.usuarios`.
- [ ] Testar o botão `Mostrar senha` / `Ocultar senha` nas telas `/login` e `/cadastro`.
- [ ] Testar a jornada completa de **recuperação de senha** (`/recuperar-senha` → clique no link do e-mail → `/redefinir-senha` → login com nova senha), encerrando a pendência de `T00.04`.
- [ ] Testar `Logout` em `/pendente` e tentar acessar `/` diretamente sem sessão para confirmar redirecionamento a `/login`.
- [ ] Autorizar formalmente o início da **SPEC-01** somente após aprovação dos itens acima.

---

## 13. Status Final da SPEC-00

**SPEC-00: IMPLEMENTADA — AGUARDANDO HOMOLOGAÇÃO E AUTORIZAÇÃO EXPRESSA PARA SPEC-01.**

---

## 14. Revisão Oficial de 13/12/2026 — Autenticação sem Confirmação de E-mail

Em `13/12/2026`, o proprietário autorizou formalmente a revisão das regras de autenticação em `GER_SPECS_COMPLETO.md` (Desktop Only), configurando no projeto `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`): `Confirm Email = DESATIVADO` (`mailer_autoconfirm: true`) e `Allow new users to sign up = ATIVADO` (`disable_signup: false`).

### Adequações Aplicadas na SPEC-00
- Remoção integral das rotas e telas obsoletas `/confirmar-email`, `/recuperar-senha`, `/auth/callback` e `/auth/confirm`.
- Atualização de `/login` (exibindo `"Esqueceu sua senha? Entre em contato com o administrador do sistema."`), `/cadastro` (`"Solicitar cadastro"`, validação sintática e de unicidade sem exigência de caixa postal real), `/pendente` (exibindo `"Cadastro solicitado com sucesso! Aguarde a aprovação do administrador para acessar o sistema."` sem alegar confirmação de titularidade de e-mail) e `/redefinir-senha` (restrito a usuários ativos autenticados).
- Correção da corrida de navegação pós-troca obrigatória (`window.location.replace('/')`) e da validação CSRF de `Origin` em `/auth/logout` via `src/lib/auth/origin.ts` (`x-forwarded-host`/`host`).

### Resultado Atualizado dos Testes da SPEC-00 (Critérios Revisados em 13/12/2026)

| ID | Cenário (Critério Atualizado) | Resultado | Evidência Observada em `13/12/2026` |
|---|---|---|---|
| `T00.01` | Cadastro gera `PENDENTE` | **PASS** | `Solicitar cadastro` em `/cadastro` gravou `status='PENDENTE'` e `perfil_id=null` sem perfil automático. |
| `T00.02` | Cadastro válido sem caixa postal real não envia e-mail, permanece `PENDENTE` e sem acesso interno *(critério revisado)* | **PASS** | E-mail `rev.signup.*@inexistente.ger.invalid` aceito sem confirmação por e-mail; formato inválido (`formato-invalido`) rejeitado; duplicidade rejeitada; mesmo autenticado, `/pendente` não libera `/`, `/usuarios` nem APIs. |
| `T00.03` | Login válido/inválido | **PASS** | Senha incorreta retorna `"E-mail ou senha incorretos."`; credencial válida direciona conforme status em `public.usuarios`. |
| `T00.04` | Recuperação por e-mail eliminada e alterada para fluxo administrativo/autenticado *(critério revisado)* | **PASS** | Rotas `/recuperar-senha`, `/confirmar-email`, `/auth/callback` e `/auth/confirm` retornam `404` autenticado (`307 /login` anônimo); `/redefinir-senha` anônimo redireciona `307 /login`; troca de senha autenticada funcional. |
| `T00.05` | Logout | **PASS** | `POST /auth/logout` com validação `Origin` dinâmica (`127.0.0.1` e `localhost`) retorna `303 /login?mensagem=sessao-encerrada`. |
| `T00.06` | Rota privada bloqueada | **PASS** | Sem sessão ou com sessão expirada/revogada: rotas privadas redirecionam `307 /login`; usuário `PENDENTE` bloqueado em `/pendente`. |
| `T00.07` | Alteração de status/perfil via API negada | **PASS** | RLS + `private.sessao_atual_valida()` mantidos; endpoints admin retornam `401`/`403` para não administradores. |
| `T00.08` | Ausência de segredos no bundle | **PASS** | Varredura de `src/` e `.next/static/` confirma zero chaves privadas ou chamadas obsoletas da aplicação no bundle. |
| `T00.09` | Migration reproduzível | **PASS** | 5 migrations sincronizadas localmente e no Supabase `fkyfeattdaixdwizigbg`; Security Advisors sem novos alertas. |
| `T00.10` | Skill aplicada (Desktop Only) | **PASS** | Capturas em `docs/evidencias-spec01-rev/` validadas sem overflow horizontal (`0` erros de console/JS). |
| `T00.11` | Build, lint e typecheck | **PASS** | `pnpm typecheck`, `pnpm lint` (`0` warnings) e `pnpm build` concluídos com exit `0`. |

**Status Revisado da SPEC-00 (13/12/2026): `11/11 PASS` nos critérios revisados — `PEND-00-01` a `PEND-00-03` canceladas por alteração de escopo (`PEND-00-04` permanece como gate de produção).**

---

## 15. Homologação Final e Revalidação de Segurança (13/12/2026)

Na homologação definitiva executada em `13/12/2026` (após configuração local de `SUPABASE_SECRET_KEY` em `.env.local` e resolução integral da `PEND-01-01`):
- **Regressão completa da SPEC-00 confirmada (`11/11 PASS`, `0` FAIL, `0` BLOCKED):** cadastro sintético sem caixa postal (`@inexistente.ger.invalid`), rejeição de formato inválido e duplicidade, permanência em `PENDENTE` sem acesso interno, rejeição de rotas obsoletas (`/confirmar-email`, `/recuperar-senha`, `/auth/callback`, `/auth/confirm` → `307 /login` anônimo e `404` autenticado), logout CSRF-safe, bloqueio imediato de `BLOQUEADO`, bloqueio `42501` de `anon` nas 5 tabelas, ausência de segredos no bundle/logs, `5/5` migrations sincronizadas e `pnpm typecheck`/`lint`/`build` aprovados.
- **`PEND-00-04`:** classificada como gate exclusivo de produção (`getSiteUrl()` sem chamadores ativos no código atual; não bloqueia a SPEC-02).
- **Hardening pré-produção documentado em `GER_PENDENCIAS_TECNICAS.md`:** avaliação do endpoint nativo `/auth/v1/recover` (`HTTP 200 {}`, mitigável sem custo via *Send Email Auth Hook* mediante autorização futura) e do aviso `auth_leaked_password_protection` (exclusivo do Pro Plan+, com plano `free` confirmado na organização `GER-GESTAO-REBANHO`).

**Status Definitivo da SPEC-00: IMPLEMENTADA, TESTADA E HOMOLOGADA.**
