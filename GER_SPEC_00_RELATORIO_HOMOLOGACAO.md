# GER — SPEC-00 — Relatório de Homologação e Hardening

**Data:** 11/12/2026  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`)  
**Escopo:** Exclusivamente **SPEC-00 — Fundação, Arquitetura e Autenticação**  
**Status da SPEC-00:** **AGUARDANDO HOMOLOGAÇÃO** (8/11 `PASS`, 3/11 `BLOCKED` por dependência externa de SMTP/caixa postal real; 0 `FAIL`; 0 `NOT RUN`)

---

## 1. Diagnóstico Detalhado

### 1.1 Erro `429 over_email_send_rate_limit` e Fluxo de E-mail
- **Evidência nos `auth_logs` do Supabase (`fkyfeattdaixdwizigbg`):**
  - `2026-12-11T20:58:37Z`: `mail.send` (`mail_type: confirmation`, `mail_from: noreply@mail.app.supabase.io`) enviado para usuário temporário de teste.
  - `2026-12-11T20:59:49Z`: `POST /recover` (`/auth/v1/recover`) retornou `status: 429`, `error_code: over_email_send_rate_limit`, `error: "429: email rate limit exceeded"`.
- **Causa raiz confirmada na documentação oficial Supabase:**
  - Projetos hospedados sem SMTP customizado utilizam o serviço padrão (`noreply@mail.app.supabase.io`), restrito a **2 e-mails/hora no projeto inteiro** (somando `/auth/v1/signup`, `/auth/v1/recover` e `/auth/v1/user`) e **restrito aos endereços dos membros da organização** no Supabase (`email_address_not_authorized` para terceiros em alguns fluxos).
  - Não foi desabilitada a confirmação de e-mail nem gerado custo no projeto; o envio real exige intervenção do responsável (configurar SMTP customizado no painel do Supabase ou testar com e-mail autorizado da organização).

### 1.2 Divergência de Migration Local vs. Remota
- **Diagnóstico:** O arquivo local inicial estava nomeado `20261211180000_spec00_fundacao_autenticacao.sql`, enquanto `supabase_migrations.schema_migrations` no projeto remoto registrava `version = '20261211205229'`, `name = 'spec00_fundacao_autenticacao'` (timestamp UTC gerado no momento do `apply_migration`).
- **Comparação:** O conteúdo DDL/SQL era funcionalmente idêntico (apenas comentários explicativos do cabeçalho diferiam). Não havia divergência estrutural no banco.

### 1.3 Impedimento `DevToolsActivePort`
- O MCP `chrome_devtools` falhou por ausência do arquivo `DevToolsActivePort` do perfil padrão do Chrome.
- **Solução aplicada sem alterar infraestrutura do usuário:** Executado `C:\Program Files\Google\Chrome\Application\chrome.exe` em modo `--headless=new` com `--user-data-dir` isolado no diretório scratch e protocolo CDP via WebSocket nativo no Node 26, validando renderização real, fontes, CSS computado, acessibilidade e gerando 19 capturas PNG em `docs/evidencias-spec00/`.

### 1.4 Avisos do Security Advisor (`public.rls_auto_enable()`)
- Consulta em `pg_proc` e `pg_event_trigger` confirmou que `public.rls_auto_enable()` possui `prorettype = 'event_trigger'::regtype`, vinculada ao event trigger `ensure_rls` (`ddl_command_end`, `search_path=pg_catalog`).
- Por ser função do tipo `event_trigger`, o próprio PostgreSQL impede execução direta via `/rest/v1/rpc/rls_auto_enable` (`event trigger functions can only be called in event triggers`), ainda que `PUBLIC`/`anon`/`authenticated` possuam `EXECUTE` padrão. Por ser função nativa da plataforma pré-existente à SPEC-00, foi preservada sem modificação conforme diretriz.

---

## 2. Correções e Hardening Aplicados

### 2.1 Arquivos Modificados e Sincronizados
- **`supabase/migrations/20261211205229_spec00_fundacao_autenticacao.sql`** *(sincronizado; removido `20261211180000_spec00_fundacao_autenticacao.sql`)*: SQL alinhado 1:1 com `supabase_migrations.schema_migrations.statements`.
- **[validation.ts](file:///c:/GER/src/lib/auth/validation.ts)**:
  - `sanitizeNextPath` endurecido para rejeitar `\` (backslash), caracteres de controle (`\u0000-\u001F`, `\u007F`), `@`, `//` e esquemas externos (`http:`, `https:`, `javascript:`, `data:`), retornando exclusivamente o `pathname` contido na whitelist `ALLOWED_INTERNAL_PATHS`.
  - `mapAuthError` ampliado para mapear `email_address_not_authorized` e `access_denied` / `otp_expired`.
- **[proxy.ts](file:///c:/GER/src/lib/supabase/proxy.ts)**:
  - Comportamento estritamente **fail-closed**: erro em `supabase.auth.getUser()` trata o acesso como não autenticado; erro de consulta em `public.usuarios` ou registro ausente bloqueia sempre em `/acesso-negado` (sem fallback permissivo).
- **[session.ts](file:///c:/GER/src/lib/auth/session.ts)**:
  - Adicionado sinalizador `authError` em `getServerAuthContext()` para que falhas de leitura em `usuarios` ou `perfis` redirecionem fail-closed para `/acesso-negado` em `requireAuthenticatedUser()` e `requireActiveUser()`.
- **[callback/route.ts](file:///c:/GER/src/app/auth/callback/route.ts)** e **[confirm/route.ts](file:///c:/GER/src/app/auth/confirm/route.ts)**:
  - Tratamento explícito de `error` e `error_code` retornados pelo Supabase Auth (`otp_expired` → `/login?erro=link-expirado`), limpeza de parâmetros sensíveis (`code`, `token_hash`, `type`, `error*`) e `Cache-Control: private, no-store`.
- **[login/page.tsx](file:///c:/GER/src/app/login/page.tsx)**:
  - Adicionado mapeamento `link-expirado` em `ERROR_MAP` exibindo alerta legível em PT-BR.
- **[logout/route.ts](file:///c:/GER/src/app/auth/logout/route.ts)**:
  - Validação de cabeçalho `Origin` contra a origem da requisição (retorna HTTP `403` em origem externa para mitigação de CSRF no logout).
- **[README.md](file:///c:/GER/README.md)**:
  - Conferida consistência dos links da documentação.

### 2.2 Documentos Preservados Sem Alteração
- [GER_SPECS_COMPLETO.md](file:///c:/GER/GER_SPECS_COMPLETO.md) e [GER_SPEC_00_RELATORIO_TESTES.md](file:///c:/GER/GER_SPEC_00_RELATORIO_TESTES.md) confirmados intactos via `git diff` vazio.

---

## 3. Auditoria de Migrations e Reprodutibilidade

- **Histórico remoto intacto:** `supabase_migrations.schema_migrations` contém exclusivamente `20261211205229` (`spec00_fundacao_autenticacao`), idêntico ao arquivo versionado local `supabase/migrations/20261211205229_spec00_fundacao_autenticacao.sql`.
- **Teste A (criação limpa em schema isolado `BEGIN; ... ROLLBACK;`):** Recriadas `perfis`, `telas`, `perfil_telas`, `usuarios`, constraints, índices de FK e RLS em `spec00_iso_pub`; validada rejeição de perfil duplicado normalizado (`unique_violation`), usuário `ATIVO` sem `perfil_id` (`check_violation`) e usuário `PENDENTE` com `perfil_id` (`check_violation`).
- **Teste B (idempotência DDL em `BEGIN; ... ROLLBACK;`):** Reexecução dos blocos DDL da migration em transação revertida sem erros e sem resíduos (`spec00_%` inexistente após `ROLLBACK`).
- **Proposta de sincronização permanente:** Manter `20261211205229_spec00_fundacao_autenticacao.sql` no Git alinhado ao histórico remoto; em futuras SPECs, gerar arquivos com `supabase migration new` ou sincronizar o timestamp exatamente conforme registrado em `schema_migrations`.

---

## 4. Segurança (RLS, Grants, Funções, Rotas e Advisors)

### 4.1 Grants e Políticas RLS Validados
- `information_schema.role_table_grants`: `PUBLIC` e `anon` sem nenhum privilégio em `public.{usuarios,perfis,telas,perfil_telas}`; `authenticated` possui **exclusivamente `SELECT`** nas 4 tabelas.
- Funções em `private` (`handle_new_auth_user`, `handle_auth_user_email_sync`, `set_updated_at`, `usuario_esta_ativo`, `usuario_e_admin`, `usuario_tem_tela`) com `SET search_path = ''`; funções de trigger sem permissão `EXECUTE` para `anon`/`authenticated`.
- **Teste em transação isolada (`BEGIN; ... ROLLBACK;`) com `SET LOCAL ROLE`:**
  - `anon`: `SELECT` em `usuarios` bloqueado (`insufficient_privilege`).
  - `PENDENTE`: lê apenas a própria linha em `usuarios` (`1` linha), recebe `0` linhas em `perfis`, `telas` e `perfil_telas`, `private.usuario_esta_ativo() = false`, e `UPDATE` próprio bloqueado (`insufficient_privilege`).
  - `BLOQUEADO`: lê apenas a própria linha em `usuarios` (`1` linha), recebe `0` linhas em `perfis`, `telas` e `perfil_telas`, `private.usuario_esta_ativo() = false`.
  - `ATIVO` (perfil com 1 tela concedida): lê apenas o próprio perfil (`1` linha) e apenas a tela concedida (`1` de `2`), `private.usuario_tem_tela('TELA_A_ISO') = true`, `private.usuario_tem_tela('TELA_B_ISO') = false`, e `UPDATE` em `perfis` bloqueado (`insufficient_privilege`).
  - Trigger `private.handle_new_auth_user()` com `raw_user_meta_data` malicioso (`status: 'ATIVO'`, `is_admin: true`, `perfil_id`) forçou `status = 'PENDENTE'`, `perfil_id IS NULL`, `aprovado_por IS NULL`.

### 4.2 Proteção HTTP / Rotas / Segredos
- `GET /`, `GET /pendente`, `GET /bloqueado` sem sessão → `307 /login`.
- `GET /auth/callback?code=token-invalido-teste` → `307 http://localhost:3000/login?erro=link-invalido` (`Cache-Control: private, no-store`).
- `GET /auth/callback?error=access_denied&error_code=otp_expired...` → `307 http://localhost:3000/login?erro=link-expirado`.
- `GET /auth/confirm?token_hash=hash-invalido&type=email` → `307 http://localhost:3000/login?erro=confirmacao-invalida`.
- `GET /auth/callback?code=token-invalido&next=https://evil.com` → `307 http://localhost:3000/login?erro=link-invalido` (open redirect bloqueado).
- `POST /auth/logout` com `Origin: https://evil.com` → HTTP `403`.
- Varredura em `src/` e `.next/static/` após último build: zero ocorrências de `service_role`, chaves privadas ou segredos (única ocorrência da substring `sb_secret_` em `.next/static` é a checagem de prefixo da biblioteca `@supabase/supabase-js`).

### 4.3 Security & Performance Advisors (`get_advisors`)
- **Security:** 0 alertas novos; apenas os 2 avisos pré-existentes (`0028` e `0029`) referentes à função nativa `public.rls_auto_enable()` (event trigger).
- **Performance:** apenas `0005_unused_index` (`INFO`) esperado pelo banco estar com `0` registros.

---

## 5. Evidências Reais de Homologação Visual (Brasa Design System)

- **Ferramenta:** Google Chrome headless (`--headless=new`) via CDP nos 5 viewports exigidos: `360x800`, `390x844`, `768x1024`, `1366x768`, `1920x1080`.
- **Telas validadas no navegador (30 medições, `0` erros de console, `0` exceções JS, `0` overflows horizontais):**
  - `/login`, `/cadastro`, `/confirmar-email`, `/recuperar-senha`, `/redefinir-senha`, `/acesso-negado`.
- **Métricas computadas confirmadas:**
  - `bodyBg`: `rgb(239, 232, 220)` (`#EFE8DC` — Areia Fina)
  - `bodyColor` / `h1Color` / `anchorBg`: `rgb(30, 74, 61)` (`#1E4A3D` — Verde Pinho)
  - `cardBg`: `rgb(250, 247, 242)` (`#FAF7F2` — Card Bento)
  - `btnPrimaryBg`: `rgb(240, 122, 46)` (`#F07A2E` — Abóbora Viva) com texto `rgb(255, 255, 255)`
  - Fontes carregadas (`document.fonts`): `Plus Jakarta Sans`, `Inter`, `IBM Plex Mono` e `Barlow Condensed` (em `/acesso-negado` no código `403` com `tabular-nums`).
  - Toggle de senha testado por clique real em `/login`: `type` alternou `password` → `text` → `password`, `aria-pressed` alternou `false` → `true` → `false`, `aria-label` alternou `Mostrar senha` → `Ocultar senha`.
  - Submissão real com credenciais inválidas exibiu alerta `[role="alert"]`: `"E-mail ou senha incorretos."`; `/login?erro=link-expirado` exibiu `"Este link de confirmação ou recuperação expirou ou já foi utilizado. Solicite um novo envio."`.
- **19 capturas reais geradas em `docs/evidencias-spec00/`:**
  - `login-{360x800,390x844,768x1024,1366x768,1920x1080}.png`, `login-erro-real-1366x768.png`
  - `cadastro-{360x800,390x844,768x1024,1366x768,1920x1080}.png`
  - `confirmar-email-{360x800,1366x768}.png`
  - `recuperar-senha-{360x800,1366x768}.png`
  - `redefinir-senha-{360x800,1366x768}.png`
  - `acesso-negado-{360x800,1366x768}.png`
- **Limitação visual:** As telas autenticadas `/pendente`, `/bloqueado` e `/` (com `AppShell`) não puderam ser capturadas ao vivo sem simular confirmação de e-mail via SQL ou criar usuário ativo antes da SPEC-01.

---

## 6. Regressão (T00.01 a T00.11) e Build

| ID | Cenário | Classificação | Evidência / Motivo |
|---|---|---|---|
| `T00.01` | Cadastro gera `PENDENTE` | **PASS** | Validado via `signUp` real com metadados maliciosos e revalidado no trigger `private.handle_new_auth_user()` em transação isolada (`status='PENDENTE'`, `perfil_id=null`). |
| `T00.02` | Confirmação de e-mail não ativa conta | **BLOCKED** | Regra e trigger validados no banco, porém o recebimento e clique no **e-mail real** estão bloqueados pela ausência de SMTP customizado / caixa postal do responsável (não foi simulado via SQL). |
| `T00.03` | Login válido/inválido | **PASS** | Login inválido revalidado no Chrome (`E-mail ou senha incorretos.`); login válido validado contra `/auth/v1/token` em sessão real pré-limpeza. |
| `T00.04` | Recuperação real | **BLOCKED** | `POST /auth/v1/recover` atingiu `429 over_email_send_rate_limit` no SMTP padrão (`noreply@mail.app.supabase.io`) e requer caixa postal real. Fluxo de `updateUser` + tratamento de links inválidos/expirados validados. |
| `T00.05` | Logout | **PASS** | `POST /auth/logout` validado limpando cookies (`303 /login?mensagem=sessao-encerrada`) e bloqueando origem externa (`403`). |
| `T00.06` | Proteção de rotas privadas | **PASS** | `/`, `/pendente` e `/bloqueado` sem sessão retornaram `307 /login`; hardening fail-closed aplicado em `proxy.ts` e `session.ts`. |
| `T00.07` | Bloqueio de alteração status/perfil via API | **PASS** | Validado via PostgREST real (`403` / `42501`) e em transação isolada `SET LOCAL ROLE anon/authenticated` (`PENDENTE`, `BLOQUEADO`, `ATIVO`). |
| `T00.08` | Ausência de segredos no bundle | **PASS** | Varredura pós-build em `src/` e `.next/static/` sem segredos/chaves privadas. |
| `T00.09` | Migration reproduzível | **PASS** | Arquivo local alinhado (`20261211205229`) e reproduzido em schema/transação isolada (`ROLLBACK`). |
| `T00.10` | Conformidade visual (Brasa) | **BLOCKED** | 6 telas públicas/de erro 100% homologadas nos 5 viewports com 19 PNGs; telas autenticadas (`/pendente`, `/bloqueado`, `/`) aguardam e-mail real confirmado sem simulação SQL. |
| `T00.11` | Build, lint e typecheck | **PASS** | `pnpm typecheck`, `pnpm lint` e `pnpm build` concluídos com código `0` após todas as correções. |

### Limpeza Pós-Teste
- Verificação final no projeto `fkyfeattdaixdwizigbg`: `auth.users = 0`, `public.usuarios = 0`, `public.perfis = 0`, `public.telas = 0`, `public.perfil_telas = 0`, e zero schemas temporários residuais.

---

## 7. Status dos Gates de Aceite e Intervenções Necessárias

| Gate | Status | Detalhe |
|---|---|---|
| Build, lint e typecheck | **APROVADO** | `0` erros após hardening |
| Migrations consistentes e reproduzíveis | **APROVADO** | Sincronizada `20261211205229` e testada em isolamento |
| Segurança (RLS, fail-closed, redirects, CSRF, segredos) | **APROVADO** | Validado em banco isolado, HTTP e Advisors |
| Autenticação real com clique em e-mail (`T00.02`, `T00.04`) | **PENDENTE (BLOCKED)** | Requer SMTP / caixa postal real |
| Homologação visual completa (`T00.10` telas autenticadas) | **PENDENTE (BLOCKED)** | `/pendente`, `/bloqueado` e `/` aguardam usuário real confirmado |
| **Aceite Final da SPEC-00 (11/11 PASS)** | **AGUARDANDO HOMOLOGAÇÃO** | Não alcançado 11/11 PASS devido aos 3 itens `BLOCKED` |

### Intervenções Solicitadas ao Responsável
1. **Configurar SMTP customizado** no painel Supabase (`Authentication > SMTP Settings`) — ou informar um e-mail de membro da organização no Supabase para teste dentro da cota padrão.
2. **Validar URLs no Dashboard Supabase (`Authentication > URL Configuration`):** confirmar `Site URL = http://localhost:3000` e `Redirect URLs` contendo `http://localhost:3000/auth/callback` e `http://localhost:3000/auth/confirm` (e conferir se o template de e-mail envia `{{ .ConfirmationURL }}` ou `token_hash` para `/auth/confirm`).
3. **Executar teste manual com e-mail real:**
   - Cadastrar em `/cadastro`, clicar no e-mail real recebido e confirmar chegada em `/pendente` (`status = PENDENTE`, validando `T00.02` e captura visual de `/pendente`).
   - Testar `/recuperar-senha`, clicar no e-mail real, redefinir em `/redefinir-senha`, validar login com senha nova e rejeição da antiga (`T00.04`).
4. Após homologação manual, conceder autorização expressa para encerrar a **SPEC-00** e liberar a **SPEC-01**.
