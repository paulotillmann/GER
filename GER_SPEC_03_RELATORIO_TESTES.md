# GER — SPEC-03 — Relatório de Testes e Evidências

**Data:** 14/12/2026  
**Escopo:** **SPEC-03 — Cadastro e Identificação de Animais**  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Status da Homologação:** **IMPLEMENTADA E TESTADA — AGUARDANDO HOMOLOGAÇÃO MANUAL DO PROPRIETÁRIO** *(não declarada homologada antes da validação manual)*

---

## 1. Resumo Executivo

A **SPEC-03 — Cadastro e identificação de animais** foi planejada, implementada e validada ponta-a-ponta sobre a fundação já homologada das SPECs 00, 01 e 02, preservando integralmente os dados oficiais existentes:

- **Modelo de dados e governança:** criada a tabela única `public.animais` com ID interno imutável (`uuid`), validação de dia/mês (incluindo `29/02` sem ano), bloqueio de macho como matriz ou portador de numeração própria, prevenção de autorreferência e ciclos maternos multi-salto, proteção contra mutações diretas de `categoria`, `pasto_id`, `numero_matriz`, `mae_id` e `sexo` por CRUD genérico (`SQLSTATE 42501`), bloqueio integral de `DELETE` físico, triggers de preparação/auditoria (`CRIACAO_ANIMAL`, `EDICAO_ANIMAL`) e seletores de projeção mínima para raças e pastos sem vazamento de acesso às telas de origem.
- **Interface Desktop Only (`/animais`):** listagem paginada (10/página) e ordenável, 4 KPIs clicáveis `.ikpi`, chips de categoria (`Todos`, `Solteiros`, `Matrizes`, `Ao pé`), filtros por `sexo`, `raça` e `pasto`, busca textual, drawer lateral direito de **Ficha Individual** e modais de **Cadastro de Solteiro** e **Edição de Dados Básicos** (`Raça` e `Dia/Mês`).
- **Validação real e compilação:** `pnpm typecheck`, `pnpm lint` e `pnpm build` aprovados (`exit 0`); bateria real `verify_spec03.mjs` concluída com **23 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN** + verificação em transação controlada SQL de ciclo multi-salto (`ROLLBACK`); `21` capturas visuais em [`docs/evidencias-spec03/`](./docs/evidencias-spec03/); `0` novos alertas de segurança nos Advisors.

---

## 2. Escopo Implementado e Requisitos Atendidos

Todos os requisitos oficiais e critérios `T03.01`..`T03.07` da SPEC-03 em [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) foram atendidos sem antecipação indevida de funcionalidades das SPECs 04–09:

- Entidade única `public.animais` com ID interno permanente (`id uuid`), `sexo` (`M` | `F`), `categoria` (`MATRIZ` | `BEZERRO_AO_PE` | `SOLTEIRO`), `origem_cadastro` (`LEGADO` | `NASCIMENTO`), `raca_id`, `mae_id` opcional, `pasto_id`, `dia_nascimento`/`mes_nascimento` opcionais e campos de matriz (`numero_matriz`, `mes_matriz`, `ano_matriz` opcionais e bloqueados na criação direta até a SPEC-04).
- Cadastro inicial restrito a animais `SOLTEIRO` (`origem_cadastro = 'LEGADO'`), sem fabricar mãe nem data de nascimento desconhecidas (`RN02`, `RN05`).
- Machos impedidos no banco de serem `MATRIZ` ou receberem número de matriz (`T03.02`).
- Vínculo materno tratado exclusivamente como referência de exibição, permitindo múltiplos animais com a mesma mãe e IDs internos distintos (`T03.01`).
- Validação de calendário dia/mês aceitando `29/02` sem ano (`T03.04`) e rejeitando datas inválidas ou parciais (`T03.03`).
- Prevenção de autorreferência, mãe do sexo masculino, mãe `BEZERRO_AO_PE` e ciclos maternos multi-salto (`T03.05`).
- Validação de FKs existentes e ativas na criação/troca de raça e preservação de histórico quando uma raça ou pasto é posteriormente inativado (`T03.06`).
- Bloqueio de alteração direta de `categoria`, `pasto_id`, `numero_matriz`, `mes_matriz`, `ano_matriz`, `mae_id` e `sexo` por CRUD genérico (`T03.07`) e bloqueio integral de `DELETE` físico.
- Ativação da tela `ANIMAIS` (`/animais`) em `public.telas` (`somente_admin = false`), projeção mínima de seletores de raças e pastos e atualização dinâmica do Dashboard `/` e da aba `Auditoria de Acesso` em `/usuarios`.

---

## 3. Arquivos Criados e Modificados

### Criados
- [`GER_SPEC_02_HOMOLOGACAO_FINAL.md`](./GER_SPEC_02_HOMOLOGACAO_FINAL.md) *(encerramento formal da SPEC-02)*
- [`GER_SPEC_03_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_03_PLANO_IMPLEMENTACAO.md)
- [`GER_SPEC_03_RELATORIO_TESTES.md`](./GER_SPEC_03_RELATORIO_TESTES.md) *(este documento)*
- [`supabase/migrations/20261214154357_spec03_cadastro_animais.sql`](./supabase/migrations/20261214154357_spec03_cadastro_animais.sql)
- [`src/lib/animais/validation.ts`](./src/lib/animais/validation.ts)
- [`src/app/animais/page.tsx`](./src/app/animais/page.tsx)
- [`src/app/animais/AnimaisClient.tsx`](./src/app/animais/AnimaisClient.tsx)
- [`docs/evidencias-spec03/`](./docs/evidencias-spec03/) (`21` arquivos PNG nas 5 resoluções desktop)

### Modificados
- [`src/types/database.types.ts`](./src/types/database.types.ts) (regenerado via `generate_typescript_types`)
- [`src/lib/auth/permissions.ts`](./src/lib/auth/permissions.ts) (inclusão de `ANIMAIS` em `IMPLEMENTED_SCREENS`)
- [`src/lib/auth/validation.ts`](./src/lib/auth/validation.ts) (rota `/animais` em `ALLOWED_INTERNAL_PATHS`)
- [`src/components/shell/AppShell.tsx`](./src/components/shell/AppShell.tsx) (ícone `Beef` para a tela `ANIMAIS`)
- [`src/app/page.tsx`](./src/app/page.tsx) (fase `SPEC-03` e atalho/contagem condicional de `Cadastro de Animais`)
- [`src/app/usuarios/UsuariosClient.tsx`](./src/app/usuarios/UsuariosClient.tsx) (formatação de `entidade === 'ANIMAL'` na auditoria)
- [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md), [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md), [`docs/GER_ARQUITETURA_E_MODELO_DADOS.md`](./docs/GER_ARQUITETURA_E_MODELO_DADOS.md), [`README.md`](./README.md)

### Preservados
- [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) e todas as migrations históricas (`spec00`, `spec01`, `spec02`).

---

## 4. Migrations e Modelo de Dados Atualizado

### Migrations Sincronizadas (`8/8`)
Confirmadas idênticas entre [`supabase/migrations/`](./supabase/migrations/) e o histórico remoto do projeto `fkyfeattdaixdwizigbg` (`list_migrations`):
1. `20261211205229_spec00_fundacao_autenticacao.sql`
2. `20261211214006_spec01_usuarios_perfis_permissoes.sql`
3. `20261211214204_spec01_rls_performance_refinement.sql`
4. `20261213200020_spec01_rev_auth_sem_email_reset_admin.sql`
5. `20261213203214_spec01_rev_sessao_imediata.sql`
6. `20261214021726_spec02_cadastros_basicos.sql`
7. `20261214023837_spec02_normalize_whitespace_fix.sql`
8. `20261214154357_spec03_cadastro_animais.sql` *(nova — SPEC-03)*

### Estrutura Criada (`public.animais`)
- **Colunas:** `id` (`uuid PK`), `sexo` (`text`), `categoria` (`text`), `origem_cadastro` (`text default 'LEGADO'`), `raca_id` (`uuid FK -> public.racas`), `mae_id` (`uuid NULL FK -> public.animais`), `pasto_id` (`uuid FK -> public.pastos`), `dia_nascimento` (`smallint NULL`), `mes_nascimento` (`smallint NULL`), `numero_matriz` (`integer NULL`), `mes_matriz` (`smallint NULL`), `ano_matriz` (`smallint NULL`), `created_by`, `updated_by` (`FK -> public.usuarios`), `created_at`, `updated_at`.
- **Constraints principais:** `animais_sexo_check`, `animais_categoria_check`, `animais_origem_cadastro_check`, `animais_sem_autorreferencia_check`, `animais_numero_matriz_positivo_check`, `animais_macho_sem_matriz_check`, `animais_matriz_campos_check`, `animais_data_matriz_check`, `animais_nascimento_par_check` (aceita `29/02` sem ano), `animais_origem_nascimento_check`.
- **Índices:** `idx_animais_numero_matriz_unique` (único parcial `where numero_matriz is not null`), `idx_animais_raca_id`, `idx_animais_mae_id`, `idx_animais_pasto_id`, `idx_animais_created_by`, `idx_animais_updated_by`, `idx_animais_categoria_sexo_pasto`.
- **Triggers & Helpers:** `private.raca_status`, `private.pasto_status`, `private.prepare_animal` (`SECURITY INVOKER`), `private.audit_animal` (`SECURITY DEFINER`, `SET search_path = ''`), `private.listar_racas_seletor_animais`, `private.listar_pastos_seletor_animais`.
- **RPCs públicas (`SECURITY INVOKER`, `SET search_path = ''`):** `ger_listar_racas_seletor_animais`, `ger_listar_pastos_seletor_animais`, `ger_cadastrar_solteiro`, `ger_atualizar_dados_basicos_animal`.

---

## 5. Matriz de Testes Executados (`23/23 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)

Bateria real executada com `verify_spec03.mjs` (`task-461`) contra `next start` em produção + projeto Supabase `fkyfeattdaixdwizigbg` + Chrome headless CDP (mais verificação SQL controlada de ciclo multi-salto):

| ID | Categoria | Descrição | Resultado | Evidência Real Observada |
|---|---|---|---|---|
| `SEC-03-01` | Segurança | Usuário anônimo (`anon`) bloqueado em animais e seletores | **PASS** | `SELECT`, `ger_cadastrar_solteiro` e `ger_listar_racas_seletor_animais` retornaram `SQLSTATE 42501`. |
| `SEC-03-02` | Segurança | Rota `/animais` sem sessão bloqueada | **PASS** | `GET /animais` sem cookies retornou `307 -> /login?next=%2Fanimais`. |
| `SEC-03-03` | Segurança | `PENDENTE`, `BLOQUEADO` e `trocar_senha_obrigatorio` bloqueados | **PASS** | `GET /animais` retornou `307` para `/pendente`, `/bloqueado` e `/redefinir-senha`; RLS `0` linhas e RPC `42501`. |
| `SEC-03-04` | Segurança | Operador sem tela `ANIMAIS` bloqueado | **PASS** | `GET /animais` retornou `307 /acesso-negado`; RPC, seletores e `INSERT` PostgREST retornaram `42501`. |
| `SEC-03-05` | Segurança | Projeção mínima de seletores sem vazar `pastos`/`racas` | **PASS** | Operador com apenas `ANIMAIS` leu `ger_listar_*_seletor_animais` (`4` raças, `4` pastos) e acessou `/animais` (`200`), sendo bloqueado em `/pastos` e `/racas` (`307`), com `SELECT` direto `= 0` e escrita `42501`. |
| `T03.01` | Funcional | Dois animais com mesma mãe possuem IDs distintos | **PASS** | Mãe `a4e39b51` vinculada a `9dfcadc8` e `3bce983e` (UUIDs distintos; nascimento desconhecido preservado `NULL`). |
| `T03.02` | Integridade | Macho não pode ser `MATRIZ` nem ter `numero_matriz` | **PASS** | Tentativas com `sexo='M'` e `categoria='MATRIZ'` ou `numero_matriz` rejeitadas com `SQLSTATE 23514`. |
| `T03.03` | Validação | Datas inválidas ou parciais rejeitadas | **PASS** | `30/02`, `31/04`, `0/05`, `15/13`, `10/NULL` e `NULL/10` rejeitadas com `SQLSTATE 23514` (e `30/02` bloqueado na UI). |
| `T03.04` | Validação | Data `29/02` aceita sem ano | **PASS** | Animal `ed06c226` gravado via RPC e `b7e3cbde` via modal UI com `dia_nascimento=29, mes_nascimento=2`. |
| `T03.05` | Integridade | Autorreferência, mãe macho e ciclos maternos rejeitados | **PASS** | Autorreferência e mãe macho rejeitadas via API (`23514`), e ciclo multi-salto `A -> B -> C -> A` rejeitado pelo trigger `prepare_animal` em transação SQL isolada com `ROLLBACK`. |
| `T03.06` | Integridade | FKs válidas exigidas, `DELETE` bloqueado e referências preservadas | **PASS** | FK inexistente (`23503`), catálogo inativo (`22023`), `DELETE` (`42501`); animal manteve `raca_id` após inativação da raça. |
| `T03.07` | Integridade | Mutação direta de categoria/pasto/matriz/vínculo/sexo negada | **PASS** | Todas as `7` tentativas diretas via PostgREST (`UPDATE` de `categoria`, `pasto_id`, `numero_matriz`, `mae_id`, `sexo` e `INSERT` de `MATRIZ`/`BEZERRO_AO_PE`) retornaram `SQLSTATE 42501`. |
| `UI-03-01` | E2E UI | Login no navegador e Dashboard `SPEC-03` | **PASS** | Login real em `/login` exibiu fase `SPEC-03` e o card dinâmico `Cadastro de Animais`. |
| `UI-03-02` | E2E UI | Cadastro, validação, ficha individual, edição básica e reload | **PASS** | Modal rejeitou `30/02` (`"máximo 29"`), cadastrou `#B7E3CBDE` (`29/02`), abriu Ficha Individual, editou raça e `14/08`, persistindo após recarregamento completo. |
| `UI-03-03` | E2E UI | Paginação, filtros combinados e busca | **PASS** | Paginação `Página 1 de 2 ↔ 2 de 2`, filtros (`Fêmea` + `Raça` + `Pasto`) e busca por ID `#B7E3CBDE` validados. |
| `UI-03-04` | Permissões UI | Menu e Dashboard de operador restrito (`INICIO` + `ANIMAIS`) | **PASS** | Menu exibiu exclusivamente `["Início", "Animais"]` e `/` exibiu apenas `Cadastro de Animais`. |
| `AUD-03-01` | Auditoria | Auditoria gravada, exibida em `/usuarios` e imutável | **PASS** | `CRIACAO_ANIMAL` e `EDICAO_ANIMAL` exibidos na aba `Auditoria de Acesso`; `UPDATE`/`DELETE` retornaram `42501`. |
| `VIS-03-01` | Desktop Only | Homologação visual nas 5 resoluções desktop | **PASS** | `21` capturas PNG geradas em `docs/evidencias-spec03/`, `scrollWidth <= clientWidth` em todas e `0` erros JS/console. |
| `REG-03-01` | Regressão | Invalidação imediata de sessão em `/animais` | **PASS** | Após revogação, `ger_sessao_atual_valida` retornou `false` e `GET /animais` retornou `307 /login`. |
| `REG-03-02` | Regressão | Proteções de perfis (`Administrador` e em uso) | **PASS** | `ger_excluir_perfil` bloqueou `PROTECTED_PROFILE` e `PROFILE_IN_USE`; modal `/perfis` listou `Animais` e ocultou SPECs `04–09`. |
| `REG-03-03` | Regressão | Cadastros básicos da SPEC-02 preservados | **PASS** | Pastos homônimos aceitos em fazendas distintas, duplicidade `23505` e vacina gravada normalmente. |
| `REG-03-04` | Preservação | Contas oficiais e cadastros do proprietário intactos | **PASS** | `Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`, `PASTO NELORES VACAS`, `ANGUS` e `FEBRE AFTOSE AMARELA` preservados. |
| `REG-03-05` | Regressão | Login inválido e Logout CSRF-safe | **PASS** | Login incorreto rejeitado; `POST /auth/logout` retornou `403` para origem inválida e `303` para origem válida. |

---

## 6. Compilação, Varredura de Segredos e Advisors

- **`pnpm typecheck` (`tsc --noEmit`):** **PASS** (exit `0`).
- **`pnpm lint` (`eslint`):** **PASS** (exit `0`, `0` warnings).
- **`pnpm build` (`next build`):** **PASS** (exit `0`; `/animais` compilada como rota dinâmica `ƒ /animais`).
- **Varredura de segredos em `src/` e `.next/static/`:** **PASS** (nenhuma chave privilegiada exposta).
- **Security Advisors (`get_advisors` após SPEC-03 e pós-limpeza):** **exatamente os 3 `WARN` pré-existentes** da plataforma (`public.rls_auto_enable()` ×2 + `auth_leaked_password_protection` exclusivo Pro+); **`0` novos alertas de segurança**.
- **Performance Advisors (`get_advisors` pós-limpeza):** **`0` `multiple_permissive_policies`**, **`0` `unindexed_foreign_keys`**, **`0` `auth_rls_initplan`**; `3` `INFO unused_index` (`idx_perfil_telas_tela_codigo`, `idx_pastos_ativo_fazenda_nome`, `idx_animais_categoria_sexo_pasto`), mantidos para consultas filtradas em produção.

---

## 7. Evidências Visuais (`docs/evidencias-spec03/`)

`21` capturas PNG geradas via Chrome headless contra servidor Next.js em produção (`next start`) e inspecionadas:
- `inicio-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `animais-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `perfis-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `animais-ficha-1366x768.png`
- `animais-modal-novo-1366x768.png`
- `animais-modal-editar-1366x768.png`
- `perfis-modal-spec03-1366x768.png`
- `usuarios-auditoria-spec03-1366x768.png`
- `inicio-operador-animais-1366x768.png`

---

## 8. Preservação dos Dados Oficiais (Pré × Pós-Execução)

Limpeza cirúrgica executada estritamente pelos UUIDs temporários do manifesto `cleanup_manifest_spec03.json` (incluindo remoção de 9 eventos `EDICAO_ANIMAL` gerados pela quebra de FK `mae_id` durante a remoção dos animais de teste e exclusão dos 7 usuários temporários no Auth), sem `TRUNCATE` ou reset. Fotografia pós-execução comprovada 100% idêntica à fotografia inicial:

| Entidade | Pré-Execução (14/12/2026) | Pós-Execução (14/12/2026) | Preservação |
|---|---|---|---|
| `auth.users` / `public.usuarios` | `3` (`Paulo Tillmann` ATIVO, `Rogerio` BLOQUEADO, `Kelly Tillmann` PENDENTE) | `3` (mesmos IDs e status exatos) | **100%** |
| `public.perfis` | `1` (`Administrador` protegido) | `1` (`Administrador` protegido) | **100%** |
| `public.pastos` | `1` (`PASTO NELORES VACAS` / `FAZENDA BOA VISTA`) | `1` (mesmo UUID e dados) | **100%** |
| `public.racas` | `1` (`ANGUS`) | `1` (mesmo UUID e dados) | **100%** |
| `public.vacinas` | `1` (`FEBRE AFTOSE AMARELA`) | `1` (mesmo UUID e dados) | **100%** |
| `public.animais` | `0` *(tabela ainda não existia)* | `0` *(nenhum dado fictício permanente)* | **100%** |
| `public.auditoria_acesso` | `12` eventos oficiais | `12` (exatamente os mesmos 12 UUIDs) | **100%** |

---

## 9. Pendências, Riscos e Limitações Remanescentes

Mantidas sem alteração para o gate de publicação em produção (não bloqueiam o desenvolvimento):
- **`PEND-00-04`:** alinhamento de `NEXT_PUBLIC_SITE_URL` e `Site URL` no Supabase Auth ao domínio definitivo de produção.
- **Endpoint nativo `/auth/v1/recover`:** mitigável no plano Free via *Send Email Auth Hook* mediante autorização para alteração global do Supabase Auth antes da produção.
- **`auth_leaked_password_protection`:** recurso nativo exige plano Pro+ (organização no plano `free`; medidas compensatórias registradas em [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md)).
- **Limitações funcionais intencionais desta etapa:** criação manual de `MATRIZ` (SPEC-04), registro de parto / `BEZERRO_AO_PE` (SPEC-05), desmame (SPEC-06) e movimentação entre pastos (SPEC-07) permanecem corretamente bloqueados no banco e ocultos no menu até a autorização de suas respectivas SPECs.

---

## 10. Checklist para Homologação Manual pelo Proprietário

- [ ] Iniciar a aplicação (`pnpm dev` ou `pnpm start`) e acessar `/login` com a conta oficial `Paulo Tillmann`.
- [ ] Conferir no Dashboard (`/`) a fase `SPEC-03` e o card **Cadastro de Animais**.
- [ ] Em `/animais`: tentar cadastrar data inválida (ex.: `30/02`) e confirmar o bloqueio pela interface.
- [ ] Cadastrar dois animais **Solteiros** (ex.: usando o pasto `PASTO NELORES VACAS` e raça `ANGUS`), sendo pelo menos um com data `29/02`, e verificar persistência após recarregar a página.
- [ ] Vincular duas crias à mesma fêmea e abrir a **Ficha Individual** lateral de cada uma, conferindo IDs distintos, referência materna exibida corretamente e nota de proteção dos campos de domínio.
- [ ] Testar `Editar dados` (alterando apenas Raça ou Dia/Mês de nascimento), confirmando que Sexo, Categoria, Pasto e Mãe permanecem bloqueados.
- [ ] Testar os filtros por sexo, categoria, raça, pasto e pesquisa textual.
- [ ] Em `/usuarios` → `Auditoria de Acesso`, confirmar os registros `CRIACAO_ANIMAL` e `EDICAO_ANIMAL`.
- [ ] Confirmar a homologação manual da **SPEC-03** e autorizar expressamente o avanço para a **SPEC-04 — Matrizes e Numeração Sequencial**.
