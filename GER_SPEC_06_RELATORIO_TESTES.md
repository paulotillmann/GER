# GER — SPEC-06 — Relatório de Testes e Evidências

**Data:** 15/12/2026  
**Escopo:** **SPEC-06 — Desmame e Gado Solteiro** (`/desmames`)  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Status Final da SPEC-06:** **IMPLEMENTADA E TESTADA — AGUARDANDO HOMOLOGAÇÃO MANUAL DO PROPRIETÁRIO**  
**Status da SPEC-07:** **NÃO AUTORIZADA**

---

## 1. Resumo Executivo

1. **Encerramento formal da SPEC-05 e aprovação do Gate (`10/10 PASS`):** a **SPEC-05 — Nascimento e Bezerro ao Pé** foi formalmente encerrada em [`GER_SPEC_05_HOMOLOGACAO_FINAL.md`](./GER_SPEC_05_HOMOLOGACAO_FINAL.md) após confirmação manual pelo proprietário (`3.1`–`3.9`), encerramento sem defeito da ocorrência `GER-SPEC05-DIV-01`, justificativa técnica do teste bloqueado `REG-S05-CONC-REEXEC` e reconciliação factual do `CalfIcon.tsx`. Todos os **10 critérios do gate de liberação (`10/10 PASS`)** foram aprovados antes de iniciar a SPEC-06.
2. **Planejamento e implementação da SPEC-06:** elaborou-se [`GER_SPEC_06_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_06_PLANO_IMPLEMENTACAO.md), aplicou-se a migration forward [`20261215192033_spec06_desmame_gado_solteiro.sql`](./supabase/migrations/20261215192033_spec06_desmame_gado_solteiro.sql) (`11/11` migrations sincronizadas), regenerou-se [`src/types/database.types.ts`](./src/types/database.types.ts) e entregou-se o módulo `/desmames` seguindo integralmente o **Brasa Design System** e **Desktop Only**.
3. **Validação técnica, funcional, concorrência e segurança:**
   - **Compilação & Segurança (pós-última edição):** `pnpm typecheck` (`exit 0`), `pnpm lint` (`exit 0`, `0` warnings), `pnpm build` (`exit 0`, rota dinâmica `ƒ /desmames`), varredura de segredos aprovada (`0` exposições) e Advisors sem nenhum novo alerta.
   - **Bateria SQL isolada em subtransação (`ROLLBACK` automático) + Bateria E2E / Concorrência Real (`verify_spec06.mjs`) + Revalidação Visual & `REG-06-00` (`verify_spec06_visual.mjs`) + Preservação pós-limpeza:** **13/13 itens aprovados (`13 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)**, compostos por **12 cenários técnicos/funcionais/segurança/visuais/regressão** (`SQL-SPEC06-SUITE` com subtestes `T06.01`..`T06.07`, `SEC-06-01`..`05`, `CONC-06-01`..`02`, `UI-06-01`, `AUD-06-01`, `REG-06-00`, `VIS-06-01`) **+ 1 verificação formal de preservação pós-limpeza (`PRES-06-01`)**, com `16` capturas visuais em [`docs/evidencias-spec06/`](./docs/evidencias-spec06/) e **100% de preservação** dos dados oficiais e do contador global `966`.
4. **Encerramento formal:** após homologação manual acompanhada pelo proprietário (`12 PASS · 0 FAIL` em `15/12/2026`), o parecer conclusivo e o gate para SPEC-07 foram consolidados em [`GER_SPEC_06_HOMOLOGACAO_FINAL.md`](./GER_SPEC_06_HOMOLOGACAO_FINAL.md).

---

## 2. Resultado do Encerramento da SPEC-05 e Gate de Liberação

- **SPEC-05 formalmente encerrada em [`GER_SPEC_05_HOMOLOGACAO_FINAL.md`](./GER_SPEC_05_HOMOLOGACAO_FINAL.md):** registrada como **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA**, com `GER-SPEC05-DIV-01` encerrada como comportamento correto sem defeito (`#0A3391E0` + `#7616C0E7`).
- **Gate de Liberação da SPEC-06:** **10/10 PASS** (SPECs `00–04` preservadas, SPEC-05 encerrada, homologação manual documentada, `GER-SPEC05-DIV-01` encerrada, dados oficiais e contador `966` intactos, `10/10` migrations sincronizadas, zero regressões críticas com justificativa explícita para `REG-S05-CONC-REEXEC` suportada pelo `T05.08 PASS` de `14/12/2026`, zero bloqueios nos Advisors, auditoria íntegra `24/24` e dependências satisfeitas).

---

## 3. Fluxograma do Ciclo de Vida Autorizado (SPEC-06)

```mermaid
flowchart LR
  A["BEZERRO_AO_PE (NASCIMENTO ou LEGADO) vinculado à mãe"] --> B["Desmame transacional (ger_registrar_desmame)"]
  B --> C["Grava evento único em public.desmames (cria_id único, mae_id, data_desmame, operador_id)"]
  C --> D["Altera apenas categoria para SOLTEIRO"]
  D --> E["Preserva UUID imutável da cria"]
  D --> F["Preserva mae_id (vínculo materno vitalício) e parto de origem"]
  D --> G["Preserva pasto_id atual (sem movimentação automática — SPEC-07)"]
  D --> H["Mantém contador_matriz = inalterado e mãe como MATRIZ"]
  H --> I{"Mãe ainda tem outra cria em BEZERRO_AO_PE?"}
  I -- "Sim (ex.: gêmeo restante)" --> J["Status derivado da mãe permanece Com bezerro ao pé"]
  I -- "Não (0 crias ao pé)" --> K["Status derivado passa para Sem bezerro ao pé; Total histórico preservado"]
  D --> L["Auditoria imutável: REGISTRO_DESMAME"]
```

---

## 4. Escopo Oficial, Requisitos Atendidos e Regras de Negócio

Critérios oficiais `T06.01`..`T06.07` e regras `RN01`, `RN02`, `RN05`, `RN06`, `RN10` atendidos sem antecipação das SPECs `07–09`:

- **Transição `BEZERRO_AO_PE -> SOLTEIRO` (`T06.01`):** aceita exclusivamente animais na categoria `BEZERRO_AO_PE` com `mae_id` válido; registra `1` linha em `public.desmames` e atualiza a categoria para `SOLTEIRO` preservando UUID, `mae_id`, `origem_cadastro`, `dia_nascimento`, `mes_nascimento` e vínculo em `crias_parto`.
- **Preservação do pasto e da mãe (`T06.02`, `T06.03`):** mantém `pasto_id` intacto (inclusive se inativado posteriormente), preserva a mãe na categoria `MATRIZ` com seu número próprio e mantém `public.contador_matriz` inalterado (fêmeas desmamadas permanecem elegíveis à promoção apenas no 1º parto via SPEC-05).
- **Bloqueio de duplicidade, datas inválidas e CRUD direto (`T06.04`, `T06.05`):** índice único `idx_desmames_cria_id_unique`, `data_desmame` validada entre `1900-01-01` e a data atual no fuso `America/Sao_Paulo`, bloqueio de `data_desmame < data_parto` quando houver parto conhecido em `partos`, suporte a crias `LEGADO` sem inventar ano de nascimento e bloqueio de `INSERT`/`UPDATE`/`DELETE` diretos via API (`42501`).
- **Status derivado e concorrência/atomicidade (`T06.06`, `T06.07`):** desmamar 1 de 2 gêmeos mantém a matriz `Com bezerro ao pé` e `total_crias_count` intacto; locks determinísticos (`pg_advisory_xact_lock` + `FOR UPDATE` em cria e mãe) impedem duplo desmame concorrente e revertem integralmente em caso de falha.

---

## 5. Arquivos Criados e Modificados

### Criados
- [`GER_SPEC_05_HOMOLOGACAO_FINAL.md`](./GER_SPEC_05_HOMOLOGACAO_FINAL.md)
- [`GER_SPEC_06_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_06_PLANO_IMPLEMENTACAO.md)
- [`GER_SPEC_06_RELATORIO_TESTES.md`](./GER_SPEC_06_RELATORIO_TESTES.md) *(este documento)*
- [`supabase/migrations/20261215192033_spec06_desmame_gado_solteiro.sql`](./supabase/migrations/20261215192033_spec06_desmame_gado_solteiro.sql)
- [`src/lib/desmames/validation.ts`](./src/lib/desmames/validation.ts)
- [`src/app/desmames/page.tsx`](./src/app/desmames/page.tsx)
- [`src/app/desmames/DesmamesClient.tsx`](./src/app/desmames/DesmamesClient.tsx)
- [`docs/evidencias-spec06/`](./docs/evidencias-spec06/) (`16` capturas PNG)

### Modificados
- [`src/types/database.types.ts`](./src/types/database.types.ts) (regenerado via Supabase após migration da SPEC-06)
- [`src/lib/auth/permissions.ts`](./src/lib/auth/permissions.ts) (`DESMAMES` → `/desmames`)
- [`src/lib/auth/validation.ts`](./src/lib/auth/validation.ts) (`/desmames` em `ALLOWED_INTERNAL_PATHS`)
- [`src/components/shell/AppShell.tsx`](./src/components/shell/AppShell.tsx) (pill/dock `Desmames` com ícone `Sprout` e ajuste responsivo para 8 pills em 1 linha a `1280×720`)
- [`src/app/page.tsx`](./src/app/page.tsx) (fase `SPEC-06` e 4º card `Desmame e Gado Solteiro` em grid 2×2 equilibrado)
- [`src/app/usuarios/UsuariosClient.tsx`](./src/app/usuarios/UsuariosClient.tsx) (formatação de auditoria para `REGISTRO_DESMAME`)
- [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md), [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md), [`docs/GER_ARQUITETURA_E_MODELO_DADOS.md`](./docs/GER_ARQUITETURA_E_MODELO_DADOS.md), [`README.md`](./README.md)

### Preservados Intactos
- [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md), `.env.local`, [`src/components/icons/CowIcon.tsx`](./src/components/icons/CowIcon.tsx), [`src/components/icons/CalfIcon.tsx`](./src/components/icons/CalfIcon.tsx), `img/logo-GER.png` e todas as 10 migrations históricas (`spec00`–`spec05`).

---

## 6. Migrations, Modelo de Dados, RPCs e Matriz de Permissões

### Migrations Sincronizadas (`11/11`)
Confirmadas idênticas entre [`supabase/migrations/`](./supabase/migrations/) e `list_migrations` no projeto remoto `fkyfeattdaixdwizigbg`:
1..10. Migrations históricas das SPECs `00–05` (`20261211205229` até `20261214200147`) — **intactas**.
11. `20261215192033_spec06_desmame_gado_solteiro.sql` *(nova — SPEC-06)*.

### Modelo de Dados Atualizado e RPCs
- **`public.desmames`:** `id`, `cria_id` (`UNIQUE FK -> animais`), `mae_id` (`FK -> animais`, `idx_desmames_mae_id`), `data_desmame` (`>= 1900-01-01`), `chave_idempotencia` (`UNIQUE`), `operador_id` (`FK -> usuarios`, `idx_desmames_operador_id`), `created_at`, `desmames_cria_mae_distintos_check`. RLS `SELECT` apenas para `usuario_tem_tela('DESMAMES')`; zero `INSERT`/`UPDATE`/`DELETE` diretos.
- **`public.animais`:** política única `animais_select_authorized` atualizada contemplando `(usuario_tem_tela('DESMAMES') AND categoria IN ('BEZERRO_AO_PE', 'SOLTEIRO'))` sem expor `MATRIZ`.
- **`public.telas` & `public.auditoria_acesso`:** `DESMAMES` ativada (`implementada = true`) e evento `'REGISTRO_DESMAME'` adicionado; `private.audit_animal()` evita duplicar `EDICAO_ANIMAL` durante `registrar_desmame`.
- **Rotinas `private.*` (`SECURITY DEFINER`, `SET search_path = ''`, `anon_exec = false`) + Wrappers `public.ger_*` (`SECURITY INVOKER`, `SET search_path = ''`):**
  - `ger_listar_racas_seletor_desmames()`
  - `ger_listar_pastos_seletor_desmames()`
  - `ger_listar_maes_seletor_desmames()`
  - `ger_listar_origens_nascimento_desmames()`
  - `ger_registrar_desmame(uuid, date, uuid)`

### Matriz de Permissões Verificada
| Perfil / Estado | `/desmames` | `desmames` (`SELECT`) | `animais` (`SELECT`) | `partos` (`SELECT`) | `ger_registrar_desmame` |
|---|---|---|---|---|---|
| Anônimo / `PENDENTE` / `BLOQUEADO` / Troca Obrigatória | Bloqueado (`307`) | `0` / `42501` | `0` | `0` | Negado (`42501`) |
| Operador sem `DESMAMES` (`NASCIMENTOS`) | `/acesso-negado` (`307`) | `0` | Apenas `BEZERRO_AO_PE` | Permitido | Negado (`42501`) |
| Operador apenas `DESMAMES` | Permitido (`200`) | Permitido | Apenas `BEZERRO_AO_PE` e `SOLTEIRO` *(zero `MATRIZ`)* | `0` | Permitido |
| Administrador Ativo | Permitido (`200`) | Integral | Integral | Integral | Permitido |

---

## 7. Matriz Completa de Testes (`13/13 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)

> **Reconciliação documental da contabilização:** esta matriz consolida **13 verificações individuais aprovadas (`13 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)**, correspondentes a **12 cenários técnicos/funcionais/segurança/visuais/regressão** (`SQL-SPEC06-SUITE` cobrindo os 7 critérios oficiais `T06.01`..`T06.07`, `SEC-06-01`..`05`, `CONC-06-01`..`02`, `UI-06-01`, `AUD-06-01`, `REG-06-00` e `VIS-06-01`) **somados à verificação formal de preservação dos dados oficiais após limpeza cirúrgica (`PRES-06-01`)**. Versões anteriores deste cabeçalho citavam `12/12` considerando apenas os 12 cenários antes de incluir `PRES-06-01` na tabela; nenhum teste foi omitido ou reexecutado artificialmente.

> **Nota de cronologia técnica:** `SQL-SPEC06-SUITE` (`T06.01`..`T06.07`) e os testes mutadores/E2E da Fase 1 (`SEC-06-01`..`05`, `CONC-06-01`..`02`, `UI-06-01`, `AUD-06-01`) foram executados sobre o banco e regras finais imediatamente antes de um ajuste pontual de espaçamento JSX nas colunas da tabela de `Crias ao pé elegíveis` em [`DesmamesClient.tsx`](./src/app/desmames/DesmamesClient.tsx) (ajuste visual puro sem alteração em formulários, modal, RPCs ou banco). Após esse ajuste final, `pnpm typecheck`, `pnpm lint`, `pnpm build`, varredura de segredos, `VIS-06-01` (todas as 5 resoluções com verificação de zero recorte de tabela `tableOverflow = false`) e `REG-06-00` foram **integralmente reexecutados e aprovados**.

| ID | Origem | Cenário / Critério Oficial | Resultado | Evidência Real Observada |
|---|---|---|---|---|
| `SQL-SPEC06-SUITE` | Subtransação SQL (`ROLLBACK`) | `T06.01`..`T06.07`: desmame M/F (`NASCIMENTO` e `LEGADO` sem data), pasto inativo preservado, mãe mantida `MATRIZ nº 21`, gêmeo restante mantendo `Com bezerro ao pé`, fêmea desmamada apta à promoção no 1º parto (`967` em rollback), negativas (`P0002`, `MATRIZ`/`SOLTEIRO` `23514`, `< nascimento` `23514`, futura `23514`, duplicado `23505`), CRUD direto `42501`, rollback parcial e regressão `GER-SPEC05-DIV-01` na Matriz `966` (`1/2`) | **PASS** | Mensagem `SPEC06_SQL_ISOLATED_SUITE_PASS` retornada pelo PostgreSQL com reversão integral (`contador = 966`). |
| `SEC-06-01` | API Direta (`anon`) | Usuário anônimo bloqueado em `desmames` e `ger_registrar_desmame` | **PASS** | `SELECT desmames` e RPC retornaram `SQLSTATE 42501`. |
| `SEC-06-02` | HTTP Middleware | Rota `/desmames` sem sessão redireciona para `/login` | **PASS** | `GET /desmames` = `307 -> /login?next=%2Fdesmames`. |
| `SEC-06-03` | HTTP + RLS + RPC | `PENDENTE`, `BLOQUEADO` e `trocar_senha_obrigatorio` (após reset admin real) bloqueados | **PASS** | `307` para `/pendente`, `/bloqueado`, `/redefinir-senha`; `desmames = 0`; RPC `= 42501`. |
| `SEC-06-04` | HTTP + RLS + RPC | Operador sem tela `DESMAMES` (`NASCIMENTOS`) bloqueado em `/desmames` e API | **PASS** | `GET /desmames = 307 /acesso-negado`; `desmames = 0`; `ger_registrar_desmame = 42501`. |
| `SEC-06-05` | HTTP + RLS | Operador apenas `DESMAMES` isolado de `MATRIZ`, `partos` e `/matrizes` | **PASS** | `SELECT animais` retornou apenas `BEZERRO_AO_PE`/`SOLTEIRO`; `partos = 0`; `GET /matrizes = 307 /acesso-negado`. |
| `CONC-06-01` | Concorrência Real (`Promise.all`) | Duas sessões simultâneas desmamando o mesmo animal (`criaConcorrente`) | **PASS** | Exatamente `1` sucesso + `1` rejeição `23505`; `1` linha em `desmames` e `1` auditoria `REGISTRO_DESMAME`. |
| `CONC-06-02` | Idempotência / Concorrência | Duas chamadas simultâneas com mesma chave em `gemeo2` mantendo `gemeo1` ao pé | **PASS** | `1` execução (`idempotente: false`) + `1` reuso (`idempotente: true`); Matriz `21` mantida `Com bezerro ao pé (1)`. |
| `UI-06-01` | E2E Navegador (Chrome CDP) | Menu dinâmico `["Início", "Desmames"]`, modal, drawer, 3 abas e persistência após reload em `gemeo1` | **PASS** | Modal confirmou transição `#CE6BFBF9 -> SOLTEIRO`, toast + drawer exibidos e 3 abas consistentes após `navigate`. |
| `AUD-06-01` | Auditoria + UI `/matrizes` | Evento `REGISTRO_DESMAME` exibido em `/usuarios` e Matriz `21` atualizada em `/matrizes` | **PASS** | Auditoria formatada exibida em `/usuarios`; Matriz `21` exibiu `Sem bezerro ao pé` em `/matrizes`. |
| `REG-06-00` | Regressão SPEC-00/01 *(pós-edição final)* | Logout CSRF-safe (`Origin` inválida) + logout válido e invalidação imediata da sessão | **PASS** | `POST /auth/logout` externa = `403`, válida = `303`; token antigo em `/desmames` = `307 -> /login?next=%2Fdesmames`. |
| `VIS-06-01` | Desktop Only *(pós-edição final)* | Validação nas 5 resoluções (`1280×720` a `2560×1440`), 8 pills em 1 linha, zero recorte de tabela, Dashboard `SPEC-06` e regressão `/matrizes` & `/nascimentos` | **PASS** | `scrollWidth <= clientWidth`, `tableOverflow = false`, `navCount = 8`, `navTops = [22..22]`, `0` console/page errors; `10` novas capturas limpas + `6` capturas E2E. |
| `PRES-06-01` | Banco PostgreSQL | Preservação integral pós-limpeza cirúrgica dos dados oficiais e contador `966` | **PASS** | `3` usuários, `1` perfil, `1` pasto, `2` raças, `1` vacina, `6` animais, `2` partos, `2` `crias_parto`, `0` desmames, `24` auditorias e `contador_global = 966` (`2026-12-14 21:24:04.650976+00`). |

*(Totalização acima: 13 registros — 12 cenários de execução + 1 verificação `PRES-06-01` — totalizando **13 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN**.)*

---

## 8. Compilação, Varredura de Segredos e Advisors (Pós-Última Edição)

- **`pnpm typecheck` (`tsc --noEmit`):** **PASS** (`exit 0`).
- **`pnpm lint` (`eslint`):** **PASS** (`exit 0`, `0` warnings).
- **`pnpm build` (`next build`):** **PASS** (`exit 0`, rota `ƒ /desmames` compilada).
- **Varredura de segredos (`src/` e `.next/static/`):** **PASS** (`SUPABASE_SECRET_KEY` restrita a `src/lib/supabase/admin.ts`; única ocorrência em chunk estático confirmada como `a.startsWith("sb_secret_")` do SDK).
- **Migrations (`list_migrations` vs `supabase/migrations/`):** **`11/11` sincronizadas**.
- **Security Advisors (`get_advisors` `security` pós-limpeza):** exatamente os mesmos `3` `WARN` pré-existentes da plataforma/plano (`public.rls_auto_enable()` ×2 + `auth_leaked_password_protection`); **`0` alertas nos objetos do GER**.
- **Performance Advisors (`get_advisors` `performance` pós-limpeza):** `0` `multiple_permissive_policies`, `0` `unindexed_foreign_keys`, `0` `auth_rls_initplan`; mesmos `2` `INFO unused_index` pré-existentes.

---

## 9. Evidências Visuais Desktop Only (`docs/evidencias-spec06/`)

`16` capturas PNG armazenadas em [`docs/evidencias-spec06/`](./docs/evidencias-spec06/):

- **Validação pós-edição final nas 5 resoluções desktop sobre os dados oficiais limpos:**
  - `desmames-1280x720.png` *(8 pills em 1 linha, zero recorte de tabela, zero overflow horizontal)*
  - `desmames-1366x768.png`, `desmames-1440x900.png`, `desmames-1920x1080.png`, `desmames-2560x1440.png`
  - `desmames-solteiros-oficial-1366x768.png` *(exhibindo `#0A3391E0` com `Matriz nº 966 · #46472CDF` e `#94009FFE`)*
  - `inicio-1280x720.png` e `inicio-1366x768.png` *(Dashboard `SPEC-06` com grid 2×2 equilibrado)*
  - `matrizes-1280x720.png` *(contador `966` e matrizes `965`/`966` intactos)*
  - `nascimentos-1280x720.png`
- **Evidências funcionais E2E com massa isolada durante Fase 1 (`1366×768`):**
  - `desmames-operador-1366x768.png`, `desmames-modal-registrar-1366x768.png`, `desmames-drawer-desmame-teste-1366x768.png`, `desmames-lista-desmames-teste-1366x768.png`, `desmames-solteiros-teste-1366x768.png`, `usuarios-auditoria-spec06-1366x768.png`.

---

## 10. Comparação Pré × Pós-Execução dos Dados Oficiais e do Contador Global

| Entidade / Registro | Pré-Execução SPEC-06 (`15/12/2026`) | Pós-Execução e Limpeza (`15/12/2026`) | Preservação |
|---|---|---|---|
| `auth.users` / `public.usuarios` | `3` (`Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`) | `3` (mesmos UUIDs e status) | **100%** |
| `public.perfis` | `1` (`Administrador` protegido) | `1` (`Administrador` protegido) | **100%** |
| `public.pastos` / `racas` / `vacinas` | `1` / `2` (`ANGUS`, `NELORE`) / `1` | `1` / `2` / `1` (mesmos UUIDs) | **100%** |
| `public.animais` | `6` (`#94009FFE`, `#46472CDF`, `#0A3391E0`, `#D0038D1E`, `#7616C0E7`, `#1AB4A02D`) | `6` (mesmos 6 UUIDs e categorias originais) | **100%** |
| `public.partos` / `crias_parto` | `2` (`#7992068A`, `#073732D1`) / `2` | `2` / `2` (mesmos UUIDs) | **100%** |
| `public.desmames` | `0` *(tabela criada na SPEC-06)* | `0` | **100%** |
| **`public.contador_matriz`** | **`GLOBAL`, `ultimo_numero = 966`** (`2026-12-14 21:24:04.650976+00`) | **`GLOBAL`, `ultimo_numero = 966`** (`2026-12-14 21:24:04.650976+00`) | **100%** |
| `public.auditoria_acesso` | `24` eventos oficiais | `24` (exatamente os mesmos 24 UUIDs iniciais) | **100%** |

---

## 11. Pendências, Riscos e Limitações

- **Pendências pré-produção mantidas:** `PEND-00-04`, mitigação `/auth/v1/recover` (*Send Email Auth Hook* compatível com Free Plan), `auth_leaked_password_protection` (Pro+) e `public.rls_auto_enable()`. `PEND-01-01` mantida **RESOLVIDA**.
- **Limitações intencionais de escopo:**
  - Movimentações de pasto após o desmame não estão habilitadas nesta fase (pertencem exclusivamente à **SPEC-07 — Movimentação entre pastos**, não autorizada).
  - Registros em `public.desmames` são append-only (sem edição/exclusão direta pela API, preservando histórico zootécnico e integridade do ciclo de vida).

---

## 12. Checklist para Homologação Manual pelo Proprietário

> **Nota operacional:** no estado atual oficial do banco há exatamente `2` bezerras ao pé (`#1AB4A02D` da Matriz `965` e `#7616C0E7` da Matriz `966`) e `2` machos solteiros (`#0A3391E0` e `#94009FFE`). Caso queira testar o desmame no navegador sem alterar definitivamente os animais oficiais já existentes, cadastre previamente uma matriz e cria de teste, ou utilize os registros ciente de que o desmame real persistirá no banco.

- [ ] Acessar `/` com a conta `Paulo Tillmann` e confirmar a fase **`SPEC-06`**, as **8 opções em linha única no menu superior** e os **4 módulos de rebanho** (com destaque para **Desmame e Gado Solteiro**).
- [ ] Acessar `/desmames` e conferir os 4 KPIs (`2` bezerros ao pé, `0` desmames, `2` gado solteiro, `2` matrizes com cria ao pé) e as 3 abas (`Crias ao pé elegíveis`, `Desmames registrados`, `Gado solteiro`).
- [ ] Na aba **Gado solteiro**, confirmar a exibição de `#0A3391E0` (vinculado à `Matriz nº 966 · #46472CDF`) e `#94009FFE` com status `Solteiro inicial (SPEC-03)`.
- [ ] Testar **Registrar desmame** (em cria de teste), validando: aviso de preservação do pasto atual (sem transferência), data futura bloqueada pelo calendário e data anterior ao parto rejeitada.
- [ ] Confirmar o desmame pela interface, verificar a exibição automática na aba **Desmames registrados**, abrir os detalhes e recarregar a página para comprovar persistência.
- [ ] Verificar na aba **Gado solteiro** e em `/animais` que a cria desmamada preservou o **UUID original**, o **vínculo materno** e o **pasto**, sem receber numeração de matriz.
- [ ] Verificar em `/matrizes` e `/nascimentos` → **Status das matrizes** que a mãe permanece **`MATRIZ`** com seu número original inalterado, o **contador global (`966`) não mudou**, `Crias ao pé atuais` diminuiu corretamente (permanecendo `Com bezerro ao pé` caso reste outra cria ao pé) e `Total histórico` foi preservado.
- [ ] Acessar `/usuarios` → **Auditoria de Acesso** e confirmar o evento `REGISTRO_DESMAME`.
