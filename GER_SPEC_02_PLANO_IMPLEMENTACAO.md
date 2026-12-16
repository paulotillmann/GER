# GER — SPEC-02 — Plano de Implementação (Cadastros Básicos)

**Data:** 13/12/2026  
**Escopo autorizado:** **SPEC-02 — Cadastros Básicos: Pastos, Raças e Vacinas**  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`)  
**Escopo visual:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**

---

## 1. Diagnóstico Inicial e Dependências (SPECs 00 e 01)

### 1.1 Estado herdado e sincronização de migrations
- **SPECs 00 e 01:** homologadas em `13/12/2026` (`50 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`), `PEND-01-01` resolvida.
- **Contas oficiais preservadas:**
  - `Paulo Tillmann` (`b9f45f53-a959-4f3e-ab61-46d7e4f53576`) — `ATIVO`, perfil `Administrador`, `trocar_senha_obrigatorio = false`.
  - `Rogerio` (`b222eae2-d1e0-49bc-ab07-5fc22c126201`) — `PENDENTE`, `perfil_id = null`.
- **Migrations locais × remotas (`5/5` sincronizadas 1:1):**
  1. `20261211205229_spec00_fundacao_autenticacao.sql`
  2. `20261211214006_spec01_usuarios_perfis_permissoes.sql`
  3. `20261211214204_spec01_rls_performance_refinement.sql`
  4. `20261213200020_spec01_rev_auth_sem_email_reset_admin.sql`
  5. `20261213203214_spec01_rev_sessao_imediata.sql`
- **Catálogo `public.telas` pré-semeado:** já contém `PASTOS` (`/pastos`, ordem `40`), `RACAS` (`/racas`, ordem `50`) e `VACINAS` (`/vacinas`, ordem `60`) com `implementada = false` e `somente_admin = false`.
- **Infraestrutura de autorização reutilizada:**
  - `private.sessao_atual_valida()`, `private.usuario_esta_ativo()`, `private.usuario_e_admin()`, `private.usuario_tem_tela(text)`.
  - `src/lib/supabase/proxy.ts` (validação de sessão, status `ATIVO`, `trocar_senha_obrigatorio = false` e tela autorizada).
  - `src/lib/auth/session.ts` (`requireActiveUser(screenCode)`).
  - `public.auditoria_acesso` (trilha imutável).

### 1.2 Baseline dos Advisors (Pré-SPEC-02)
Registrado via `get_advisors` em `13/12/2026` antes de qualquer alteração da SPEC-02:
- **Security Advisors:**
  - `WARN` `anon_security_definer_function_executable`: `public.rls_auto_enable()` (função nativa da plataforma Supabase).
  - `WARN` `authenticated_security_definer_function_executable`: `public.rls_auto_enable()` (função nativa da plataforma Supabase).
  - `WARN` `auth_leaked_password_protection`: proteção nativa contra senhas vazadas desabilitada (recurso exclusivo Pro+, organização em plano `free`; registrada em `GER_PENDENCIAS_TECNICAS.md`).
  - `0` alertas em objetos de domínio do GER.
- **Performance Advisors:**
  - `INFO` `unused_index`: `idx_perfil_telas_tela_codigo` em `public.perfil_telas`.
  - `0` alertas `multiple_permissive_policies` e `0` `unindexed_foreign_keys`.

### 1.3 Conflitos e Ambiguidades
Nenhuma ambiguidade ou conflito nas regras de negócio identificado. Regras confirmadas em `GER_SPECS_COMPLETO.md`:
- Pasto armazena `nome` e `fazenda` como texto (sem criar tabela de fazendas).
- Raça e Vacina armazenam `nome` como texto (sem calendário de vacinação).
- Nomes não vazios (mínimo `1` caractere útil após normalização de espaços, permitindo identificadores curtos de campo como `"A"` ou `"B"`, máximo `120` caracteres).
- Inativação controlada (`ativo boolean`) em vez de exclusão física, preservando integralmente referências e histórico.

---

## 2. Requisitos Funcionais da SPEC-02

1. **Cadastro de Pastos (`/pastos`, tela `PASTOS`):**
   - Campos: `nome` (texto não vazio, 1–120 chars), `fazenda` (texto não vazio, 1–120 chars), `ativo` (boolean, default `true`).
   - Regra de unicidade normalizada: combinação `(fazenda, nome)` normalizada (trim, colapso de espaços internos e case-insensitive). Pastos homônimos em fazendas distintas são aceitos (`T02.01`); duplicidade na mesma fazenda é rejeitada (`T02.02`).
   - Operações: listagem, pesquisa por nome/fazenda, filtro por status (`Todos`/`Ativos`/`Inativos`) e por fazenda, ordenação, paginação, inclusão, edição e ativação/inativação controlada.
2. **Cadastro de Raças (`/racas`, tela `RACAS`):**
   - Campos: `nome` (texto não vazio, 1–120 chars), `ativo` (boolean, default `true`).
   - Regra de unicidade normalizada: `nome` único após normalização de espaços e caixa (`T02.04`).
   - Operações: listagem, pesquisa, filtro por status, ordenação, paginação, inclusão, edição e ativação/inativação controlada.
3. **Cadastro de Vacinas (`/vacinas`, tela `VACINAS`):**
   - Campos: `nome` (texto não vazio, 1–120 chars), `ativo` (boolean, default `true`).
   - Regra de unicidade normalizada: `nome` único após normalização de espaços e caixa (`T02.04`).
   - Operações: listagem, pesquisa, filtro por status, ordenação, paginação, inclusão, edição e ativação/inativação controlada. Sem calendário, alertas ou aplicações de vacina (SPEC-08).
4. **Permissões separadas por tela:**
   - Habilitar `implementada = true` em `public.telas` apenas para `PASTOS`, `RACAS` e `VACINAS` (`somente_admin = false`).
   - Permitir atribuição independente de cada tela em `/perfis`.
   - Menu dinâmico (`AppShell`) e dashboard (`/`) exibem somente telas liberadas ao perfil.
5. **Auditoria e integridade:**
   - Registrar criação, edição, inativação e reativação de pastos, raças e vacinas em `public.auditoria_acesso` de forma imutável.
   - Bloquear qualquer `DELETE` físico via privilégios e RLS, preservando referências futuras (`T02.06`).

---

## 3. Modelagem de Banco de Dados e Migration

### 3.1 Migration forward versionada
- Arquivo único forward (a ser sincronizado 1:1 com a versão aplicada no Supabase): `supabase/migrations/<versao>_spec02_cadastros_basicos.sql`.
- Nenhuma migration histórica (`spec00` ou `spec01`) será alterada.

### 3.2 Tabelas e Constraints

| Tabela | Colunas | Constraints & Índices |
|---|---|---|
| `public.pastos` | `id` (`uuid` PK), `nome` (`text`), `fazenda` (`text`), `ativo` (`boolean default true`), `created_by` (`uuid FK -> usuarios`), `updated_by` (`uuid FK -> usuarios`), `created_at` (`timestamptz`), `updated_at` (`timestamptz`) | `CHECK` `char_length(btrim(nome)) between 1 and 120`; `CHECK` `char_length(btrim(fazenda)) between 1 and 120`; `UNIQUE INDEX` `idx_pastos_fazenda_nome_normalizado` em `(lower(regexp_replace(btrim(fazenda), '\s+', ' ', 'g')), lower(regexp_replace(btrim(nome), '\s+', ' ', 'g')))`; índices em `created_by`, `updated_by` e `(ativo, fazenda, nome)`. |
| `public.racas` | `id` (`uuid` PK), `nome` (`text`), `ativo` (`boolean default true`), `created_by` (`uuid FK -> usuarios`), `updated_by` (`uuid FK -> usuarios`), `created_at` (`timestamptz`), `updated_at` (`timestamptz`) | `CHECK` `char_length(btrim(nome)) between 1 and 120`; `UNIQUE INDEX` `idx_racas_nome_normalizado` em `(lower(regexp_replace(btrim(nome), '\s+', ' ', 'g')))`; índices em `created_by`, `updated_by` e `(ativo, nome)`. |
| `public.vacinas` | `id` (`uuid` PK), `nome` (`text`), `ativo` (`boolean default true`), `created_by` (`uuid FK -> usuarios`), `updated_by` (`uuid FK -> usuarios`), `created_at` (`timestamptz`), `updated_at` (`timestamptz`) | `CHECK` `char_length(btrim(nome)) between 1 and 120`; `UNIQUE INDEX` `idx_vacinas_nome_normalizado` em `(lower(regexp_replace(btrim(nome), '\s+', ' ', 'g')))`; índices em `created_by`, `updated_by` e `(ativo, nome)`. |

### 3.3 Triggers, Segurança e RLS
- **Normalização e integridade (`BEFORE INSERT OR UPDATE`):** normaliza espaços (`regexp_replace(btrim(...), '\s+', ' ', 'g')`), força `created_by`/`updated_by` a partir de `auth.uid()` e protege `created_at`/`created_by` contra adulteração.
- **Auditoria automática (`AFTER INSERT OR UPDATE`, `SECURITY DEFINER`, `set search_path = ''`, `REVOKE ALL` de roles clientes):** grava em `public.auditoria_acesso` os eventos `CRIACAO_PASTO`, `EDICAO_PASTO`, `INATIVACAO_PASTO`, `REATIVACAO_PASTO`, `CRIACAO_RACA`, `EDICAO_RACA`, `INATIVACAO_RACA`, `REATIVACAO_RACA`, `CRIACAO_VACINA`, `EDICAO_VACINA`, `INATIVACAO_VACINA`, `REATIVACAO_VACINA`.
- **Grants mínimos:** `REVOKE ALL` de `public`, `anon`, `authenticated`; `GRANT SELECT, INSERT, UPDATE` para `authenticated` (sem `DELETE`).
- **RLS habilitado em todas as novas tabelas (1 política por operação por tabela):**
  - `public.pastos`: `SELECT`, `INSERT`, `UPDATE` exigindo `(select private.usuario_tem_tela('PASTOS'))`.
  - `public.racas`: `SELECT`, `INSERT`, `UPDATE` exigindo `(select private.usuario_tem_tela('RACAS'))`.
  - `public.vacinas`: `SELECT`, `INSERT`, `UPDATE` exigindo `(select private.usuario_tem_tela('VACINAS'))`.
- **RPCs operacionais (`SECURITY INVOKER`, `set search_path = ''`, grant `authenticated`):**
  - `ger_salvar_pasto(p_id uuid, p_nome text, p_fazenda text)`
  - `ger_alterar_status_pasto(p_id uuid, p_ativo boolean)`
  - `ger_salvar_raca(p_id uuid, p_nome text)`
  - `ger_alterar_status_raca(p_id uuid, p_ativo boolean)`
  - `ger_salvar_vacina(p_id uuid, p_nome text)`
  - `ger_alterar_status_vacina(p_id uuid, p_ativo boolean)`

---

## 4. Rotas, Componentes e Serviços Frontend

- `src/lib/auth/permissions.ts`: inclusão de `PASTOS` (`/pastos`), `RACAS` (`/racas`) e `VACINAS` (`/vacinas`) em `IMPLEMENTED_SCREENS`; ajuste de correspondência de rota exata ou sub-rota.
- `src/lib/auth/validation.ts`: inclusão de `/pastos`, `/racas` e `/vacinas` em `ALLOWED_INTERNAL_PATHS`.
- `src/lib/cadastros/validation.ts`: normalização compartilhada de texto, validação de comprimento/obrigatoriedade, formatação de datas e mapeamento seguro de erros do Supabase/PostgreSQL.
- `src/components/shell/AppShell.tsx`: ícones e links dinâmicos para `PASTOS`, `RACAS` e `VACINAS` no header e no dock vertical Verde Pinho, mantendo aderência ao layout desktop sem overflow.
- `src/components/cadastros/CatalogoSimplesClient.tsx`: componente cliente reutilizável para Raças e Vacinas com KPIs clicáveis (`.ikpi`), chips de filtro, busca, ordenação por coluna, paginação, modais de inclusão/edição e inativação/reativação controlada.
- `src/app/pastos/page.tsx` + `src/app/pastos/PastosClient.tsx`: Server Component protegido por `requireActiveUser('PASTOS')` + interface completa de Pastos com filtro por fazenda, KPIs clicáveis, busca, ordenação, paginação e modais.
- `src/app/racas/page.tsx`: Server Component protegido por `requireActiveUser('RACAS')`.
- `src/app/vacinas/page.tsx`: Server Component protegido por `requireActiveUser('VACINAS')`.
- `src/app/page.tsx`: exibição dinâmica de atalhos e contagens dos cadastros liberados ao perfil autenticado, atualizando referência para SPEC-02.
- `src/app/usuarios/UsuariosClient.tsx`: exibição amigável do alvo nos registros de auditoria de `PASTO`, `RACA` e `VACINA`.
- `src/types/database.types.ts`: regenerado via `generate_typescript_types`.

---

## 5. Critérios de Aceite e Cenários de Teste

### 5.1 Critérios oficiais (`T02.01` a `T02.06`) e complementares
- **`T02.01`:** Pasto homônimo em fazenda distinta aceito (UI e banco).
- **`T02.02`:** Pasto duplicado na mesma fazenda (incluindo variações de maiúsculas/minúsculas e espaços extras) rejeitado.
- **`T02.03`:** Nomes vazios ou compostos apenas por espaços rejeitados em Pastos (nome e fazenda), Raças e Vacinas (cliente, RPC e constraint de banco).
- **`T02.04`:** Raça e Vacina duplicadas (com normalização de caixa e espaços) rejeitadas na inclusão e na edição.
- **`T02.05`:** Usuário sem permissão da tela específica (e usuário `PENDENTE`, `BLOQUEADO`, com `trocar_senha_obrigatorio = true`, sessão expirada ou `anon`) bloqueado nas rotas e negado via API/PostgREST/RPC (`42501` / `0` linhas).
- **`T02.06`:** Exclusão física bloqueada na API (`42501`); inativação controlada e edição preservam `id` e permitem futura reutilização sem perda de histórico.
- **Funcionais complementares:** listagem, consulta, edição, pesquisa textual, filtros de status e fazenda, ordenação por colunas, paginação real, persistência pós-reload, auditoria imutável em `auditoria_acesso` e tratamento de erro de comunicação.
- **Regressão SPECs 00 e 01:** login/logout, cadastro `PENDENTE`, aprovação, perfis, bloqueio/reativação, redefinição administrativa de senha, troca obrigatória, proteção do último admin, imutabilidade de auditoria e preservação integral de `Paulo Tillmann` e `Rogerio`.
- **Homologação Visual Desktop Only:** verificação sem overflow horizontal, sem recortes e sem erros JS em `1280×720`, `1366×768`, `1440×900`, `1920×1080` e `2560×1440` para `/pastos`, `/racas`, `/vacinas`, `/` e `/perfis`.
- **Validação Técnica:** `pnpm typecheck`, `pnpm lint`, `pnpm build`, varredura de segredos, sincronização de migrations e comparação dos Security/Performance Advisors contra o baseline da Seção 1.2.
