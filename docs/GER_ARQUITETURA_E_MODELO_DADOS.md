# GER — Arquitetura, Modelo Lógico Global e Estratégia de Segurança

**Versão:** 2.3 (Versão Candidata `1.0.0-rc.1` — SPECs 00–09 funcionalmente concluídas · 18/12/2026 · Desktop Only)  
**Data:** 18/12/2026  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, organização `GER-GESTAO-REBANHO`, plano `free`)

---

## 1. Arquitetura da Aplicação (Desktop Only)

A aplicação GER — Gestão de Rebanho de Gado utiliza **Next.js 16 (App Router)**, **React 19**, **TypeScript** e **Tailwind CSS v4**, seguindo integralmente a skill **Brasa Design System** (arquitetura Tendra desktop + paleta Brasa 60/30/10 `#EFE8DC` / `#1E4A3D` / `#F07A2E` + tipografia Politicômetro em 4 papéis com `tabular-nums`), destinada exclusivamente a computadores e notebooks (`1280×720` a `2560×1440`).

### Política de Autenticação e Gestão de Acesso (Revisão 13/12/2026)
- **Cadastro sem confirmação por e-mail:** `Confirm Email` desativado no Supabase Auth (`mailer_autoconfirm = true`, `disable_signup = false`). A solicitação (`/cadastro`) valida formato sintático e unicidade de e-mail sem exigir caixa postal existente, grava em `public.usuarios` com `status = 'PENDENTE'` e `perfil_id = NULL`, e impede qualquer acesso operacional até aprovação administrativa.
- **Recuperação de senha exclusivamente administrativa:** fluxos por e-mail (`/confirmar-email`, `/recuperar-senha`, `/auth/callback`, `/auth/confirm`) removidos. Em `/login`, orienta-se procurar o administrador; na tela `/usuarios`, o administrador ativo aciona `Redefinir senha` via `POST /api/admin/usuarios/[id]/redefinir-senha`.

### Integração com Supabase, SSR e Autorização por Tela
- **`src/lib/supabase/env.ts` e `src/lib/supabase/admin.ts`**:
  - Variáveis públicas (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` — `getSiteUrl()` atualmente sem chamadas ativas após descontinuação dos links de e-mail, mantida para validação de domínio em produção / `PEND-00-04`).
  - Cliente administrativo exclusivo de servidor (`SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY`, sem prefixo `NEXT_PUBLIC_`, com guarda `typeof window !== 'undefined'`).
- **`src/lib/auth/origin.ts`**: validação CSRF por cabeçalho `Origin` derivada de `x-forwarded-host`/`host` e protocolo efetivo, aplicada em `POST /auth/logout` e `POST /api/admin/usuarios/[id]/redefinir-senha`.
- **`src/lib/supabase/proxy.ts` e `src/proxy.ts`**: middleware fail-closed que valida `supabase.auth.getUser()`, verifica validade imediata da sessão no PostgreSQL (`ger_sessao_atual_valida()`), consulta `public.usuarios`, `public.perfis` e `public.perfil_telas`, impõe troca obrigatória de senha (`trocar_senha_obrigatorio`), retorna `401` em `/api/*` não autenticado/expirado e bloqueia acesso por URL a telas não autorizadas.
- **`src/lib/auth/session.ts`**: guarda server-side (`getServerAuthContext`, `requireAuthenticatedUser`, `requireActiveUser`, `requireAdminUser`) fail-closed com verificação de sessão revogada e catálogo efetivo de telas.
- **`src/lib/auth/permissions.ts`**: definição das 13 telas implementadas (`INICIO` → `/`, `PASTOS` → `/pastos`, `RACAS` → `/racas`, `VACINAS` → `/vacinas`, `ANIMAIS` → `/animais`, `MATRIZES` → `/matrizes`, `NASCIMENTOS` → `/nascimentos`, `DESMAMES` → `/desmames`, `MOVIMENTACOES` → `/movimentacoes`, `VACINACOES` → `/vacinacoes`, `CONSULTAS` → `/consultas`, `USUARIOS` → `/usuarios`, `PERFIS` → `/perfis`) e menu dinâmico por perfil.
- **`src/app/api/admin/usuarios/[id]/redefinir-senha/route.ts`**: redefinição administrativa em 3 fases (`ger_preparar_redefinicao_senha_admin` fail-closed -> senha temporária CSPRNG de 14 caracteres via `admin.auth.admin.updateUserById` com tratamento `502` em falha parcial -> `ger_registrar_redefinicao_senha_admin` sem armazenar senhas), exibida uma única vez com `Cache-Control: private, no-store`.
- **Bootstrap seguro do 1º administrador (`scripts/bootstrap-primeiro-admin.mjs`)**: utilitário CLI local (`pnpm run admin:bootstrap`) usando exclusivamente a Supabase Auth Admin API + `public.ger_bootstrap_primeiro_admin` (restrita a `service_role`).

---

## 2. Planejamento Global e Estado Físico do Banco de Dados (SPECs 00 a 09)

### 2.1 Estruturas criadas fisicamente (SPECs 00 a 09)
1. **Schema `private`** (não exposto via PostgREST; `REVOKE ALL` de `public`, `anon`, `authenticated`):
   - `private.bootstrap_estado`: trava execução única do provisionamento do 1º administrador (`chave = 'PRIMEIRO_ADMIN'`, índice `idx_bootstrap_estado_admin_usuario_id`).
   - Funções de gatilho, sessão, normalização, seletores, governança, projeções somente leitura e rotinas transacionais (`SET search_path = ''`): além das rotinas SPECs 00–08, inclui na **SPEC-09** `listar_filtros_consultas()`, `resumo_consultas_rebanho()`, `consultar_rebanho(...)` e `obter_rastreabilidade_animal(uuid)`.
   - **Ordem canônica anti-deadlock (`parto`, `desmame`, `movimentacao`, `vacinacao`):** todas as rotinas transacionais sobre `animais` travam primeiro a **mãe** (`FOR UPDATE`) e depois as **crias** (`ORDER BY id ASC FOR UPDATE`) ou o próprio registro (`aplicacoes_vacina`).
   - Funções de autorização (exigem `sessao_atual_valida()`, `status = 'ATIVO'` e `trocar_senha_obrigatorio = false`): `usuario_esta_ativo()`, `usuario_e_admin()`, `usuario_tem_tela(text)`.
2. **`public.perfis`**: `id`, `nome` (único normalizado), `descricao`, `is_admin`, `protegido`, timestamps; seed protegido `Administrador` (`is_admin = true`, `protegido = true`).
3. **`public.telas`**: catálogo completo de **13 telas todas ativas** (`INICIO`, `PASTOS`, `RACAS`, `VACINAS`, `ANIMAIS`, `MATRIZES`, `NASCIMENTOS`, `DESMAMES`, `MOVIMENTACOES`, `VACINACOES`, `CONSULTAS`, `USUARIOS`, `PERFIS`).
4. **`public.perfil_telas`**: vínculos perfil × tela (protegidos contra atribuição de telas `somente_admin` ou `implementada = false`).
5. **`public.usuarios`**: `id` (FK `auth.users`), `nome`, `email`, `status` (`PENDENTE` | `ATIVO` | `BLOQUEADO`), `perfil_id`, `aprovado_por`, `aprovado_em`, `trocar_senha_obrigatorio`, timestamps e `CHECK` de invariantes de status.
6. **`public.auditoria_acesso`**: trilha imutável (`SELECT` e `INSERT` restritos a administradores ativos; sem `UPDATE`/`DELETE`) registrando eventos das SPECs 01 a 08 (`REGISTRO_DESMAME`, `REGISTRO_MOVIMENTACAO`, `REGISTRO_VACINACAO`, `CORRECAO_VACINACAO`, entre outros).
7. **`public.pastos`**, **`public.racas`**, **`public.vacinas`**: cadastros básicos com unicidade normalizada e inativação sem exclusão física.
8. **`public.animais`** *(SPECs 03–08)*: `id` (`uuid PK` imutável), `sexo` (`M` | `F`), `categoria` (`MATRIZ` | `BEZERRO_AO_PE` | `SOLTEIRO`), `origem_cadastro` (`LEGADO` | `NASCIMENTO`), `raca_id`, `mae_id` (`CHECK` obrigatória quando `BEZERRO_AO_PE`), `pasto_id`, `dia_nascimento`, `mes_nascimento`, `numero_matriz`, `mes_matriz`, `ano_matriz`, `chave_idempotencia`; RLS `SELECT` única (`animais_select_authorized`) contemplando `ANIMAIS`, `MOVIMENTACOES`, `VACINACOES`, (`MATRIZES` + `MATRIZ`), (`NASCIMENTOS` + `BEZERRO_AO_PE`) ou (`DESMAMES` + `BEZERRO_AO_PE`/`SOLTEIRO`); sem `DELETE` físico.
9. **`public.contador_matriz`** *(SPEC-04)*: `chave` (`'GLOBAL'`), `ultimo_numero` (`integer >= 0`), `updated_by`, timestamps; alterações exclusivamente transacionais via `FOR UPDATE`.
10. **`public.partos` e `public.crias_parto`** *(SPEC-05)*: histórico de partos (`mae_id`, `data_parto`, `origem`, `promoveu_mae`, `numero_matriz_atribuido`, `chave_idempotencia` única, `operador_id`) e relacionamento `1:N` com crias (`cria_id` `UNIQUE`); RLS `SELECT` via `usuario_tem_tela('NASCIMENTOS')`; sem `INSERT`/`UPDATE`/`DELETE` diretos pela API.
11. **`public.desmames`** *(SPEC-06)*: histórico único de transição `BEZERRO_AO_PE → SOLTEIRO` (`cria_id` `UNIQUE`, `mae_id`, `data_desmame`, `chave_idempotencia` única, `operador_id`, `created_at`); RLS `SELECT` via `usuario_tem_tela('DESMAMES')`; sem `INSERT`/`UPDATE`/`DELETE` diretos pela API.
12. **`public.movimentacoes`** *(SPEC-07)*: histórico rastreável de movimentação entre pastos (`operacao_id`, `animal_id`, `pasto_origem_id`, `pasto_destino_id`, `data_movimentacao >= 1900-01-01`, `acompanhando_mae_id`, `chave_idempotencia`, `operador_id`, `created_at`), com `CHECK` `pasto_origem_id <> pasto_destino_id`, `acompanhando_mae_id <> animal_id` e índices únicos parciais por chave de idempotência/operação; RLS `SELECT` via `usuario_tem_tela('MOVIMENTACOES')`; sem `INSERT`/`UPDATE`/`DELETE` diretos pela API.
13. **`public.aplicacoes_vacina`** *(SPEC-08)*: histórico individual cronológico de vacinação por animal (`animal_id`, `vacina_id`, `data_aplicacao >= 1900-01-01`, `confirmou_duplicidade_mesmo_dia`, `chave_idempotencia`, `status` `ATIVA | RETIFICADA`, `corrigido_em`, `corrigido_por`, `motivo_correcao`, `substituida_por_id`, `chave_idempotencia_correcao`, `operador_id`, `created_at`); RLS `SELECT` via `usuario_tem_tela('VACINACOES')`; sem `INSERT`/`UPDATE`/`DELETE` diretos pela API.
14. **RPCs `SECURITY INVOKER` (`SET search_path = ''`)**: SPECs `01–09` (incluindo na **SPEC-09** as projeções somente leitura `ger_listar_filtros_consultas`, `ger_resumo_consultas_rebanho`, `ger_consultar_rebanho` e `ger_obter_rastreabilidade_animal`, sem concessão de acesso direto às tabelas operacionais nem dados administrativos).
15. **RPCs `SECURITY DEFINER` exclusivas `service_role`**: `ger_bootstrap_primeiro_admin`, `ger_preparar_redefinicao_senha_admin`, `ger_registrar_redefinicao_senha_admin`.

### 2.2 Planejamento Global Concluído (SPECs 00 a 09)
- Todas as 10 especificações planejadas (`SPEC-00` a `SPEC-09`) e todas as 13 telas previstas (`public.telas`) encontram-se implementadas, testadas e funcionalmente concluídas no código-fonte e no PostgreSQL (`14/14` migrations). Na versão **`1.0.0-rc.1`** (`18/12/2026`), foi adicionado o módulo puro `src/lib/consultas/timeline.ts` para ordenação temporal determinística e separação de registros legados sem ano. A publicação em produção permanece sujeita aos gates registrados em [`../GER_CHECKLIST_PRE_PRODUCAO.md`](../GER_CHECKLIST_PRE_PRODUCAO.md) e [`../GER_PENDENCIAS_TECNICAS.md`](../GER_PENDENCIAS_TECNICAS.md).

---

## 3. Segurança, Concorrência, Invalidação de Sessão e Riscos Documentados

1. **Negar por padrão (RLS + menor privilégio):** `anon` possui zero permissões nas tabelas de `public`; `service_role` possui acesso apenas às RPCs `SECURITY DEFINER` estritamente necessárias; usuário `PENDENTE` ou `BLOQUEADO` não lê `perfis`, `telas`, `perfil_telas` nem `auditoria_acesso`.
2. **Proteção concorrente do último administrador ativo:** `private.enforce_usuarios_governance()` adquire `pg_advisory_xact_lock(hashtext('ger_admin_governance_lock'))` em bloqueios ou rebaixamentos de administradores ativos (`LAST_ADMIN_PROTECTED`).
3. **Invalidação imediata de sessão:** `ger_preparar_redefinicao_senha_admin` revoga `auth.refresh_tokens`, expira `auth.sessions.not_after` e marca `trocar_senha_obrigatorio = true` antes de chamar o Auth Admin; `private.sessao_atual_valida()` rejeita imediatamente qualquer cookie ou JWT antigo.
4. **Contingência de perda de acesso do único administrador:** descrita na Seção 8 de [`../GER_SPEC_01_HOMOLOGACAO_FINAL.md`](../GER_SPEC_01_HOMOLOGACAO_FINAL.md).
5. **Limitação nativa de `/auth/v1/recover` no Supabase Hosted Auth:** embora não haja UI ou rota `/auth/callback` no GER, o endpoint nativo `/auth/v1/recover` responde `HTTP 200 {}` enquanto o provedor `email` estiver ativo (comprovado em `13/12/2026`). Em projeto futuro com SMTP ativo ou destinatários da equipe no mailer padrão, um link implícito para `Site URL` emitiria sessão temporária via `/auth/v1/verify`. **Mitigação suportada recomendada antes da produção (plano Free compatível):** ativar um **Send Email Auth Hook (Postgres Function)** que rejeite requisições com `email_action_type = 'recovery'` (retornando JSON `error` com `http_code = 403`), aguardando autorização expressa para alterar configurações globais do Supabase Auth.
6. **Proteção contra senhas vazadas (`auth_leaked_password_protection`):** a integração nativa do Supabase Auth com o HaveIBeenPwned é exclusiva dos planos **Pro e superiores** (a organização `GER-GESTAO-REBANHO` encontra-se no plano **Free**). Enquanto permanecer no plano Free, recomendam-se medidas compensatórias antes da produção (exigência mínima mais restritiva de senha, verificação via Range API *k-anonymity*, MFA TOTP para administradores e validação de `currentPassword` na alteração voluntária).
7. **Função nativa pré-existente `public.rls_auto_enable()`:** mantida intocada por pertencer à plataforma Supabase (gera 2 alertas `WARN` pré-existentes no Security Advisor).
