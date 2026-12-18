# GER — SPEC-09 — Relatório Técnico Consolidado de Testes e Evidências

**Data:** 16/12/2026  
**Escopo:** **SPEC-09 — Consultas e Rastreabilidade** (`CONSULTAS` → `/consultas`)  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Status da SPEC-08:** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA** ([`GER_SPEC_08_HOMOLOGACAO_FINAL.md`](./GER_SPEC_08_HOMOLOGACAO_FINAL.md))  
**Status da SPEC-09:** **IMPLEMENTADA, CORRIGIDA, TESTADA E FUNCIONALMENTE CONCLUÍDA (`1.0.0-rc.1` — ver [`GER_SPEC_09_HOMOLOGACAO_FINAL.md`](./GER_SPEC_09_HOMOLOGACAO_FINAL.md))**

---

## 1. Resumo Executivo

1. **Encerramento formal da SPEC-08 e Gate da SPEC-09 (`10/10 PASS`):** auditoria final concluída, ajustes de determinismo/rastreabilidade aplicados em [`src/app/vacinacoes/VacinacoesClient.tsx`](./src/app/vacinacoes/VacinacoesClient.tsx), aplicação simulada ativa `9aada08e-...` oficialmente estornada (`0` ativas, `3` retificadas preservadas, `38` eventos de auditoria à época do encerramento) e gate `10/10` aprovado em [`GER_SPEC_08_HOMOLOGACAO_FINAL.md`](./GER_SPEC_08_HOMOLOGACAO_FINAL.md).
2. **Planejamento e implementação integral da SPEC-09:**
   - Elaborado [`GER_SPEC_09_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_09_PLANO_IMPLEMENTACAO.md).
   - Aplicada a 14ª migration forward [`20261216151034_spec09_consultas_rastreabilidade.sql`](./supabase/migrations/20261216151034_spec09_consultas_rastreabilidade.sql) (`14/14` migrations sincronizadas), ativando `CONSULTAS` (`/consultas`, `13/13` telas ativas) e entregando as 4 projeções somente leitura (`ger_listar_filtros_consultas`, `ger_resumo_consultas_rebanho`, `ger_consultar_rebanho`, `ger_obter_rastreabilidade_animal`) sem ampliar políticas de leitura/escrita em tabelas brutas.
   - Regenerado [`src/types/database.types.ts`](./src/types/database.types.ts) e entregue [`/consultas`](./src/app/consultas/page.tsx) integrado ao [`AppShell`](./src/components/shell/AppShell.tsx) (`11` pills em linha única e `13` ícones no dock vertical dentro do viewport em `1280×720` a `2560×1440`) e ao Dashboard ([`src/app/page.tsx`](./src/app/page.tsx), fase **`SPEC-09`**).
   - Entregues [`docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md`](./docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md) e [`GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md`](./GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md).
3. **Validação completa e limpeza cirúrgica (`13/13 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`):**
   - Suíte transacional SQL `T09.08` (`SQL_SPEC09_PASS` com `ROLLBACK`, preservando `contador_matriz = 966`), suíte real Auth/RBAC/Paginação/Rastreabilidade/Regressão/Chrome CDP (`SEC-09-01..04`, `T09.01..04`, `REG-09-00`, `UI-09-01`, `VIS-09-01` com `21` capturas PNG em [`docs/evidencias-spec09/`](./docs/evidencias-spec09/)) e verificação integral pós-limpeza (`PRES-09-01`, `0` resíduos temporários em `public.*` e `auth.*`).

---

## 2. Compilação, Segredos, Migrations e Advisors

| Verificação | Resultado | Observação Factual |
|---|---|---|
| `pnpm typecheck` (`tsc --noEmit`) | **PASS** (`exit 0`) | Executado sobre a versão final do código |
| `pnpm lint` (`eslint`) | **PASS** (`exit 0`, `0` warnings) | Zero alertas |
| `pnpm build` (`next build`) | **PASS** (`exit 0`) | Rota dinâmica `ƒ /consultas` publicada |
| Varredura de segredos (`src/` e `.next/static/`) | **PASS** (`0` exposições) | Ocorrem apenas `process.env.SUPABASE_SECRET_KEY`/`SERVICE_ROLE_KEY` em `src/lib/supabase/admin.ts` (server-only) e prefixo literal `"sb_secret_"` no SDK Supabase; `0` chaves reais expostas no cliente |
| Sincronização de Migrations | **PASS (`14/14`)** | `supabase/migrations/` == `list_migrations` (`20261211205229` .. `20261216151034`) |
| `get_advisors(security)` | **PASS** (`0` alertas GER) | Apenas os `3` `WARN` pré-existentes da plataforma/plano (`public.rls_auto_enable()` ×2 e `auth_leaked_password_protection`) |
| `get_advisors(performance)` | **PASS** (`0` regressões) | `0` `unindexed_foreign_keys`, `0` `multiple_permissive_policies`, `0` `auth_rls_initplan` (mantidos `2` `INFO unused_index` pré-existentes) |

---

## 3. Matriz Consolidada de Testes (`13/13 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)

> **Contabilização padronizada:** **`13` itens individuais (`13 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)**, cobrindo integralmente `T09.01`..`T09.08`, segurança `SEC-09-01`..`04`, regressão `REG-09-00`, E2E/Visual (`UI-09-01`, `VIS-09-01`) e preservação integral `PRES-09-01`. Mantém-se o registro histórico `REG-S05-CONC-REEXEC = BLOCKED` da SPEC-05.

| ID | Critério / Origem | Descrição Validada | Classificação | Evidência Factual |
|---|---|---|---|---|
| `SQL-SPEC09-SUITE` | **`T09.08`** (`BEGIN ... ROLLBACK`) | Jornada completa: cadastros temporários → fêmea solteira → 1º parto/promoção (`967` dentro da transação) + cria ao pé → vacina mãe e cria → transferência mãe+cria A→B (`2` animais em B sem duplicação) → desmame → transferência individual cria B→A → `ROLLBACK` total | **PASS** | `SQL_SPEC09_PASS: pA=1, pB=1, movCria=2, criasMae=1`; `contador_matriz = 966` intacto após `ROLLBACK`. |
| `T09.01` | Busca por referência materna | `ger_consultar_rebanho({ p_ref_materna: 966 })` e `p_busca = '966'` com sessão real `tmpConsultasOnly` | **PASS** | `p_ref_materna = 966` retornou exatamente `2` animais distintos (`#0A3391E0` e `#7616C0E7`); `p_busca = '966'` retornou `3` animais distintos (`#46472CDF`, `#0A3391E0`, `#7616C0E7`). |
| `T09.02` | Contagens exatas sem duplicação | `ger_resumo_consultas_rebanho()` confrontado com contagens diretas do PostgreSQL | **PASS** | `7` animais (`2` matrizes sendo `1` com cria ao pé e `1` sem cria, `1` cria ao pé, `4` solteiros, `5` fêmeas, `2` machos), soma `por_pasto = 7`, `2` partos, `1` desmame, `2` ops / `3` movs, `0` vac. ativas / `3` retificadas e `0` dados administrativos. |
| `T09.03` | Histórico completo após promoção | `ger_obter_rastreabilidade_animal` para Matriz `966` (`#46472CDF`) e Matriz `965` (`#D0038D1E`) | **PASS** | Matriz `966` exibe `nascimento_precisao = 'PARCIAL_DIA_MES'`, `2` crias (`0` ao pé, `1` desmamada, `1` legado), parto `#7992068A` (`promoveu_mae = true`) e desmame de `#7616C0E7`; Matriz `965` exibe movimentação `#83F18199` e vacinação estornada. |
| `T09.04` | Filtros e paginação no servidor | Paginação server-side (`p_por_pagina = 2`, páginas `1..4`) e filtro combinado (`Fazenda + Sexo + Categoria`) | **PASS** | `7` UUIDs únicos sem repetição/omissão; filtro `FAZENDA ESPERANÇA` + `F` + `BEZERRO_AO_PE` retornou apenas `#1AB4A02D`. |
| `SEC-09-01` | Acesso anônimo bloqueado | `anon` nas 4 RPCs e `GET /consultas` | **PASS** | `SQLSTATE 42501` nas 4 RPCs e `307 -> /login?next=%2Fconsultas`. |
| `SEC-09-02` | Usuários não liberados bloqueados | Contas `PENDENTE`, `BLOQUEADO` e `trocar_senha_obrigatorio = true` | **PASS** | `307` para `/pendente`, `/bloqueado` e `/redefinir-senha?motivo=troca-obrigatoria`; `42501` nas RPCs. |
| `SEC-09-03` | **`T09.06`** (Operador sem `CONSULTAS`) | Usuário ativo apenas `VACINACOES` tentando acessar `/consultas` e RPCs | **PASS** | `GET /consultas = 307 /acesso-negado`; `42501` nas 4 RPCs. |
| `SEC-09-04` | **`T09.05`** (Isolamento somente leitura) | Usuário ativo apenas `CONSULTAS` em tabelas brutas, DML, RPCs mutadoras e demais rotas | **PASS** | `GET /consultas = 200`; `0` linhas em leitura direta de tabelas operacionais; erro em `INSERT`/`DELETE`; `42501` em RPCs mutadoras; `307 /acesso-negado` em todas as outras 11 rotas internas. |
| `REG-09-00` | **`T09.07`** (Regressão SPECs 00–08 + CSRF) | `HTTP 200` nas `13` rotas implementadas, `POST /auth/logout` CSRF `403`, logout `303` e replay bloqueado | **PASS** | `13/13` rotas `200`; CSRF `403` com sessão sobrevivendo; logout `303`; replay `307 -> /login?next=%2Fconsultas`. |
| `UI-09-01` | E2E Chrome CDP (`/consultas`) | Filtro `Ref. materna = 966`, aba contagens por pasto, drawers Matriz `966` e `965`, navegação mãe ↔ cria, visão somente `CONSULTAS` | **PASS** | Fluxo E2E completo sem erros (`consoleErrors = 0`, `pageErrors = 0`). |
| `VIS-09-01` | Validação visual Desktop Only (5 resoluções) | `1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440` + regressão `/vacinacoes`, `/movimentacoes`, `/desmames`, `/nascimentos`, `/matrizes`, `/animais` | **PASS** | `11` pills em linha única sem sobreposição, `13` ícones no dock dentro da altura do viewport (`dockFitsViewport = true`), `horizontalOverflow = false`, `tableOverflow = false`, `21` capturas PNG. |
| `PRES-09-01` | Limpeza cirúrgica e preservação `READ-ONLY` | Remoção dos `6` usuários e `2` perfis temporários do manifesto + conferência pós-limpeza | **PASS** | `0` resíduos em `public.*` e `auth.*`; `100%` dos dados oficiais e `contador_matriz = 966` preservados. |

---

## 4. Evidências Visuais (`docs/evidencias-spec09/` — `21` PNGs)

- **Dashboard `SPEC-09` (`5` resoluções):** `dashboard-spec09-1280x720.png`, `dashboard-spec09-1366x768.png`, `dashboard-spec09-1440x900.png`, `dashboard-spec09-1920x1080.png`, `dashboard-spec09-2560x1440.png`.
- **Tela `/consultas` (`5` resoluções):** `consultas-lista-1280x720.png`, `consultas-lista-1366x768.png`, `consultas-lista-1440x900.png`, `consultas-lista-1920x1080.png`, `consultas-lista-2560x1440.png`.
- **Fluxos E2E & Somente Leitura (`5` PNGs em `1366×768`):** `consultas-ref-materna-966-1366x768.png`, `consultas-contagens-pastos-1366x768.png`, `consultas-drawer-matriz-966-1366x768.png`, `consultas-drawer-matriz-965-vac-1366x768.png`, `consultas-perfil-somente-leitura-1366x768.png`.
- **Regressão visual SPECs anteriores (`6` PNGs em `1366×768`):** `regressao-vacinacoes-1366x768.png`, `regressao-movimentacoes-1366x768.png`, `regressao-desmames-1366x768.png`, `regressao-nascimentos-1366x768.png`, `regressao-matrizes-1366x768.png`, `regressao-animais-1366x768.png`.

---

## 5. Preservação da Linha de Base Oficial Pós-SPEC-09 (`READ-ONLY`)

> **Nota factual de linha de base:** durante a execução da validação, às `15:19:30 UTC` (`16/12/2026`), o proprietário (`Paulo Tillmann`, `b9f45f53-...`) registrou legitimamente pela interface administrativa (`ADMIN_UI`, evento `6379ad97-...`) o 7º animal oficial (`#90D552FC` / `90d552fc-7851-40e6-9d83-d84e8bd70014`, fêmea solteira `NELORE`, `PASTO NELORES VACAS` / `FAZENDA BOA VISTA`, nascimento parcial `10/02`). Esse registro oficial foi integralmente preservado.

| Indicador Oficial | Valor Verificado (`READ-ONLY`) |
|---|---|
| Usuários oficiais (`public.usuarios` / `auth.users` / `auth.identities`) | **3 / 3 / 3** (`Paulo Tillmann` ATIVO Admin, `Rogerio` BLOQUEADO Admin, `Kelly Tillmann` PENDENTE) |
| Perfil protegido (`public.perfis`) | **1** (`Administrador` `05370437-...`) |
| Telas implementadas (`public.telas`) | **13/13** (incluindo `CONSULTAS` `/consultas`) |
| Pastos / Raças / Vacinas ativas | **3 / 2 / 1** (`FEBRE AFTOSE AMARELA` ativa) |
| Animais oficiais (`public.animais`) | **7** (`2` matrizes `965` e `966`, `1` bezerro ao pé `#1AB4A02D`, `4` solteiros: `#94009FFE`, `#0A3391E0`, `#7616C0E7`, `#90D552FC`) |
| Partos / `crias_parto` / Desmames | **2 / 2 / 1** |
| Movimentações (`operacoes` / `registros`) | **2** (`#83F18199`, `#5A05603C`) / **3** |
| Vacinações (`ATIVA` / `RETIFICADA`) | **0 / 3** (histórico da homologação SPEC-08 preservado) |
| Eventos oficiais em `auditoria_acesso` | **39** (`38` do encerramento SPEC-08 + `1` `CRIACAO_ANIMAL` `#90D552FC`) |
| Contador global (`public.contador_matriz`) | **966** (próximo sequencial: `967`) |
| Resíduos temporários da suíte SPEC-09 | **0** (`6` usuários + `2` perfis + `6` `auth.users` removidos pelo manifesto) |

---

## 6. Adendo de Correção da Linha do Tempo e Encerramento (`18/12/2026` — `1.0.0-rc.1`)

- Durante a homologação manual de `18/12/2026`, todos os fluxos de `/consultas` foram aprovados pelo proprietário, com única inconsistência na ordenação cronológica da linha do tempo (`05/2000` antes de dez/2026 na Matriz `965` e `29/02 (sem ano)` entre eventos de dez/2026 na Matriz `966`).
- A causa raiz foi eliminada com a extração do módulo puro [`src/lib/consultas/timeline.ts`](./src/lib/consultas/timeline.ts), separando **Eventos cronológicos** (mais recente → mais antigo, sem inferência de dia/ano) e **Registros legados sem ano / sem data completa**, validado por `pnpm run test:timeline` (`10/10 PASS`), E2E/RBAC/Visual (`15/15 PASS`, `3` novos PNGs: `consultas-timeline-matriz-965-1366x768.png`, `consultas-timeline-matriz-966-1366x768.png`, `consultas-timeline-cria-1ab4a02d-1366x768.png`) e preservação integral `READ-ONLY`.
- Consolidação final em [`GER_SPEC_09_HOMOLOGACAO_FINAL.md`](./GER_SPEC_09_HOMOLOGACAO_FINAL.md), [`GER_RELATORIO_FINAL_TESTES.md`](./GER_RELATORIO_FINAL_TESTES.md) e [`GER_ENCERRAMENTO_DESENVOLVIMENTO.md`](./GER_ENCERRAMENTO_DESENVOLVIMENTO.md).
