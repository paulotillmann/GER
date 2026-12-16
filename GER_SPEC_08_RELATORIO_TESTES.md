# GER — SPEC-08 — Relatório de Testes, Manifesto de Limpeza e Evidências

**Data:** 15–16/12/2026  
**Escopo:** **SPEC-08 — Histórico de Vacinação** (`/vacinacoes`)  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Status Final da SPEC-07:** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA** ([`GER_SPEC_07_HOMOLOGACAO_FINAL.md`](./GER_SPEC_07_HOMOLOGACAO_FINAL.md))  
**Status Final da SPEC-08:** **IMPLEMENTADA E TESTADA — LIMPEZA CIRÚRGICA CONCLUÍDA — AGUARDANDO HOMOLOGAÇÃO MANUAL DO PROPRIETÁRIO**  
**Status da SPEC-09 e Posteriores:** **NÃO AUTORIZADAS**

---

## 1. Resumo Executivo

1. **Encerramento formal da SPEC-07 e Gate da SPEC-08 (`10/10 PASS`):** após auditoria `READ-ONLY` da linha de base pós-homologação da SPEC-07 (`3` pastos oficiais, `2` operações/`3` registros em `movimentacoes` `#83F18199` e `#5A05603C`, `31` eventos de auditoria e contador `966`), a SPEC-07 foi formalmente encerrada e o gate de liberação da SPEC-08 aprovado em `10/10` critérios em [`GER_SPEC_07_HOMOLOGACAO_FINAL.md`](./GER_SPEC_07_HOMOLOGACAO_FINAL.md).
2. **Planejamento e implementação da SPEC-08:** elaborou-se [`GER_SPEC_08_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_08_PLANO_IMPLEMENTACAO.md), aplicou-se a 13ª migration forward [`20261215223454_spec08_historico_vacinacao.sql`](./supabase/migrations/20261215223454_spec08_historico_vacinacao.sql) (`13/13` migrations sincronizadas), regenerou-se [`src/types/database.types.ts`](./src/types/database.types.ts) e entregou-se o módulo `/vacinacoes` integrado ao `AppShell` (`10` pills em linha única em todas as resoluções de `1280×720` a `2560×1440`), Dashboard (`SPEC-08`, 6º card `Histórico de Vacinação`) e auditoria em `/usuarios` (`REGISTRO_VACINACAO` e `CORRECAO_VACINACAO`).
3. **Validação técnica, segurança, concorrência, visual e preservação (`14/14 PASS`):**
   - **Totalização unificada:** **`14 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`** (`SQL-SPEC08-SUITE` cobrindo `T08.01`..`T08.07` em subtransação com `ROLLBACK`, `SEC-08-01`..`05`, `CONC-08-01`..`03`, `UI-08-01`, `AUD-08-01`, `REG-08-00`, `VIS-08-01` em 5 resoluções e `PRES-08-01`).
   - **Compilação, Segredos e Advisors (versão final do código):** `pnpm typecheck` (`exit 0`), `pnpm lint` (`exit 0`, `0` warnings), `pnpm build` (`exit 0`, `ƒ /vacinacoes`), varredura de segredos (`SECRET_SCAN_HITS: 0`), `13/13` migrations sincronizadas, Security Advisors (`0` alertas GER) e Performance Advisors (`0` `unindexed_foreign_keys` / `multiple_permissive_policies` / `auth_rls_initplan`).
   - **Proteção estrita dos dados oficiais e limpeza cirúrgica concluída:** zero registros oficiais alterados. Após autorização expressa do proprietário em `16/12/2026`, executou-se o precheck com dry-run (`ROLLBACK`, `6/6 PASS` em [`GER_SPEC_08_CLEANUP_PRECHECK.md`](./GER_SPEC_08_CLEANUP_PRECHECK.md)), a limpeza cirúrgica integral dos `74` objetos catalogados (`78` linhas físicas em `public.*` incluindo `4` cascatas em `perfil_telas` + `8` identidades via Auth Admin API em [`GER_SPEC_08_CLEANUP_REPORT.md`](./GER_SPEC_08_CLEANUP_REPORT.md) e [`cleanup_manifest_spec08_executed.json`](./cleanup_manifest_spec08_executed.json)) e a auditoria final `READ-ONLY` comprovando **zero resíduos** e **100% da linha de base oficial preservada** ([`GER_SPEC_08_POST_CLEANUP_AUDIT.md`](./GER_SPEC_08_POST_CLEANUP_AUDIT.md)).

---

## 2. Escopo Implementado e Regras de Negócio Atendidas

- **`T08.01` & `RN01`/`RN02` (Seleção individual e não confusão entre mãe e cria):** lista e permite selecionar qualquer animal (`MATRIZ`, `SOLTEIRO`, `BEZERRO_AO_PE`), exibindo ID permanente `#XXXXXXXX`, categoria, sexo, número de matriz (quando `MATRIZ`) e referência materna (`Mãe: Matriz nº X · #XXXXXXXX`).
- **`T08.02` (Preservação do histórico após ciclo de vida):** aplicações permanecem vinculadas ao `animal_id` permanente após desmame (`SPEC-06`), promoção a matriz (`SPEC-05`) e transferências entre pastos (`SPEC-07`), comprovado na suíte SQL com rollback e em runtime.
- **`T08.03` & `RN05` (Validação de data):** bloqueia datas futuras no fuso `America/Sao_Paulo` (`SQLSTATE 23514`), bloqueia datas anteriores ao `partos.data_parto` quando conhecido em `crias_parto`, aceita datas históricas válidas (`>= 1900-01-01`) em animais legados sem inventar ano de nascimento e permite aplicações repetidas legítimas em datas distintas.
- **`T08.04` (Idempotência e duplicidade aparente no mesmo dia):** `pg_advisory_xact_lock` + índice `UNIQUE` em `chave_idempotencia` devolvem `idempotente: true` em reenvio idêntico e `SQLSTATE 23505` em reuso com payload diferente. Aplicações da mesma vacina no mesmo animal e na mesma data sem `p_confirmar_duplicidade_mesmo_dia = true` são bloqueadas (`SQLSTATE 23514`, prefixo `DUPLICIDADE_MESMO_DIA:`), exigindo confirmação consciente explícita para doses legítimas no mesmo dia.
- **`T08.05` (Permissões e RLS):** acesso restrito a usuários `ATIVO`, sem troca obrigatória pendente, com sessão válida em `auth.sessions` e tela `VACINACOES` concedida. CRUD direto (`INSERT`/`UPDATE`/`DELETE`) em `public.aplicacoes_vacina` bloqueado (`SQLSTATE 42501`).
- **`T08.06` (Preservação de identificação de vacinas inativadas):** `ON DELETE RESTRICT` em `vacina_id`, bloqueio de novas aplicações com vacina inativa (`SQLSTATE 22023`) e preservação integral do nome via `ger_listar_vacinas_seletor_vacinacoes()` (com badge `Inativa`).
- **Correções rastreáveis sem exclusão silenciosa (`ger_corrigir_aplicacao_vacina`):** permite retificação com substituição (`RETIFICADA` + `substituida_por_id`) ou estorno rastreável (`RETIFICADA`), exigindo justificativa entre `5` e `300` caracteres e gravando evento imutável `CORRECAO_VACINACAO`.
- **Escopo excluído respeitado:** nenhum alerta, agenda, previsão automática ou aplicação em massa foi implementado.

---

## 3. Arquivos Criados e Modificados

### Criados
- [`GER_SPEC_07_HOMOLOGACAO_FINAL.md`](./GER_SPEC_07_HOMOLOGACAO_FINAL.md) *(encerramento formal da SPEC-07 e gate `10/10 PASS` da SPEC-08)*
- [`GER_SPEC_08_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_08_PLANO_IMPLEMENTACAO.md)
- [`GER_SPEC_08_RELATORIO_TESTES.md`](./GER_SPEC_08_RELATORIO_TESTES.md) *(este documento)*
- [`GER_SPEC_08_CLEANUP_PRECHECK.md`](./GER_SPEC_08_CLEANUP_PRECHECK.md) · [`GER_SPEC_08_CLEANUP_REPORT.md`](./GER_SPEC_08_CLEANUP_REPORT.md) · [`GER_SPEC_08_POST_CLEANUP_AUDIT.md`](./GER_SPEC_08_POST_CLEANUP_AUDIT.md) · [`cleanup_manifest_spec08_executed.json`](./cleanup_manifest_spec08_executed.json)
- [`supabase/migrations/20261215223454_spec08_historico_vacinacao.sql`](./supabase/migrations/20261215223454_spec08_historico_vacinacao.sql)
- [`src/lib/vacinacoes/validation.ts`](./src/lib/vacinacoes/validation.ts)
- [`src/app/vacinacoes/page.tsx`](./src/app/vacinacoes/page.tsx)
- [`src/app/vacinacoes/VacinacoesClient.tsx`](./src/app/vacinacoes/VacinacoesClient.tsx)
- [`docs/evidencias-spec08/`](./docs/evidencias-spec08/) (`22` capturas PNG)

### Modificados
- [`src/types/database.types.ts`](./src/types/database.types.ts) (regenerado via `supabase_mcp:generate_typescript_types`)
- [`src/lib/auth/permissions.ts`](./src/lib/auth/permissions.ts) (`VACINACOES` → `/vacinacoes`)
- [`src/lib/auth/validation.ts`](./src/lib/auth/validation.ts) (`/vacinacoes` em `ALLOWED_INTERNAL_PATHS`)
- [`src/components/shell/AppShell.tsx`](./src/components/shell/AppShell.tsx) (`ShieldPlus`, `10` pills em linha única de `1280×720` a `2560×1440` e `12` ícones no dock vertical)
- [`src/app/page.tsx`](./src/app/page.tsx) (fase `SPEC-08` e 6º card `Histórico de Vacinação`)
- [`src/app/usuarios/UsuariosClient.tsx`](./src/app/usuarios/UsuariosClient.tsx) (formatação de auditoria para `entidade === 'VACINACAO'`)
- [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md), [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md), [`docs/GER_ARQUITETURA_E_MODELO_DADOS.md`](./docs/GER_ARQUITETURA_E_MODELO_DADOS.md), [`README.md`](./README.md)

### Preservados Intactos
- [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md), `.env.local`, [`src/components/icons/CowIcon.tsx`](./src/components/icons/CowIcon.tsx), [`src/components/icons/CalfIcon.tsx`](./src/components/icons/CalfIcon.tsx), `img/logo-GER.png` e todas as 12 migrations anteriores (`spec00`–`spec07`).

---

## 4. Migrations, Segurança, Advisors e Matriz de Permissões

- **Migrations (`13/13` sincronizadas):** `20261211205229` (`spec00`) até `20261215203624` (`spec07`) + `20261215223454_spec08_historico_vacinacao.sql` (`spec08`).
- **RLS & Política única em `public.animais`:** `aplicacoes_vacina` com `SELECT` restrito a `(select private.usuario_tem_tela('VACINACOES'))`; `animais_select_authorized` atualizada com `or (select private.usuario_tem_tela('VACINACOES'))` (`0` `multiple_permissive_policies`).
- **Compilação & Segurança (versão final do código):**
  - `pnpm typecheck`: **PASS** (`exit 0`).
  - `pnpm lint`: **PASS** (`exit 0`, `0` warnings).
  - `pnpm build`: **PASS** (`exit 0`, rota dinâmica `ƒ /vacinacoes`).
  - **Varredura de segredos (`src/` e `.next/static/`):** **PASS** (`SECRET_SCAN_HITS: 0`).
  - **Security Advisors (`get_advisors` `security`):** apenas os `3` `WARN` pré-existentes da plataforma/plano (`public.rls_auto_enable()` ×2 + `auth_leaked_password_protection`); **`0` alertas nos objetos GER**.
  - **Performance Advisors (`get_advisors` `performance`):** **`0`** `unindexed_foreign_keys`, **`0`** `multiple_permissive_policies`, **`0`** `auth_rls_initplan`; `4` `INFO unused_index` sem impacto de regressão.

---

## 5. Matriz Consolidada de Testes (`14/14 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)

> **Contabilização padronizada:** **`14` itens individuais (`14 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)**, sendo `13` cenários funcionais/segurança/concorrência/interface/regressão + `1` validação integral de preservação da linha de base oficial (`PRES-08-01`). Mantém-se inalterado o registro histórico `REG-S05-CONC-REEXEC = BLOCKED` da SPEC-05.

| ID | Origem / Escopo | Critérios Validados | Classificação | Evidência Real Observada |
|---|---|---|---|---|
| `SQL-SPEC08-SUITE` | Subtransação SQL (`ROLLBACK` via `P0099`) | `T08.01`..`T08.07`: vacinar solteira → 1º parto/promoção → movimentação preservando histórico no mesmo `animal_id`, mãe e cria separadas, bloqueio data futura e anterior ao parto (`23514`), animal legado aceitando data histórica, idempotência (`idempotente: true` + `23505`), guarda de duplicidade no mesmo dia (`23514` vs confirmação `true`), retificação por substituição e estorno (`RETIFICADA`), re-retificação negada, vacina inativa bloqueada e preservada no seletor, bloqueio CRUD direto (`42501`), bloqueio `anon` / `PENDENTE` / sessão revogada / operador sem tela `VACINACOES` | **PASS** | Subtransação finalizada com `SQL_SPEC08_PASS` e revertida integralmente mantendo `animais = 6`, `aplicacoes = 0`, `auditoria = 31`, `contador_matriz = 966`. |
| `SEC-08-01` | Segurança (`anon`) | Usuário anônimo negado em `aplicacoes_vacina` e `ger_registrar_aplicacao_vacina` | **PASS** | `SELECT` e RPC retornaram `SQLSTATE 42501`. |
| `SEC-08-02` | Segurança HTTP | Acesso a `/vacinacoes` sem sessão redireciona para login | **PASS** | `GET /vacinacoes` retornou `307 -> /login?next=%2Fvacinacoes`. |
| `SEC-08-03` | Segurança (`PENDENTE` / `BLOQUEADO` / Troca Obrigatória) | Usuários não liberados bloqueados na rota, RLS e seletores | **PASS** | Redirecionamentos `307` para `/pendente`, `/bloqueado` e `/redefinir-senha?motivo=troca-obrigatoria`; `aplicacoes_vacina = 0`; seletor `42501`. |
| `SEC-08-04` | Segurança RBAC (`MOVIMENTACOES`-only) | Operador sem tela `VACINACOES` bloqueado | **PASS** | `GET /vacinacoes = 307 /acesso-negado`; `aplicacoes_vacina = 0`; `ger_registrar_aplicacao_vacina = 42501`. |
| `SEC-08-05` | Segurança RBAC (`VACINACOES`-only) | Operador apenas `VACINACOES` isolado de `movimentacoes`, `desmames`, `/movimentacoes` e `/usuarios` | **PASS** | `movimentacoes = 0`, `desmames = 0`; `GET /movimentacoes` e `/usuarios = 307 /acesso-negado`. |
| `CONC-08-01` | Concorrência Real (`Promise.all`) | Duas chamadas simultâneas com mesma `chave_idempotencia` em `Matriz 41` | **PASS** | Mesmo `aplicacao_id` (`77a793fe-...`) com `flags: [true, false]` (`1` criação + `1` reuso idempotente). |
| `CONC-08-02` | Concorrência Real (`Promise.all`) | Duas chamadas simultâneas mesma vacina/data em `tmpCria` com `confirmar = false` | **PASS** | `1` criada (`e11caa3b-...`) + `1` rejeição `23514 DUPLICIDADE_MESMO_DIA`. |
| `CONC-08-03` | Concorrência Cruzada (Anti-Deadlock) | Execução simultânea `ger_registrar_aplicacao_vacina` × `ger_registrar_movimentacao` na mesma `Matriz 41` | **PASS** | Ambos executaram sem deadlock (`0× 40P01`): vacina `45b95340-...` e operação `37b3c3a6-...`. |
| `UI-08-01` | E2E Chrome CDP (`tmpVacOnly`) | Menu dinâmico `["Início", "Vacinações"]`, vacinar cria separadamente, alerta + confirmação de 2ª dose mesmo dia, drawer cronológico, retificação rastreável com motivo e persistência pós-reload | **PASS** | Fluxo E2E completo aprovado sem erros (`consoleErrors = 0`, `pageErrors = 0`), com evidências PNG em `docs/evidencias-spec08/`. |
| `AUD-08-01` | Auditoria em `/usuarios` | Conferência visual da exibição de `REGISTRO_VACINACAO` e `CORRECAO_VACINACAO` formatados em `/usuarios` → `Auditoria de Acesso` | **PASS** | Eventos formatados (`Vacinação #E15C563F (Animal #7667062C · ... · retificação)`) exibidos sem erro. |
| `REG-08-00` | Regressão SPEC-00/01 | `POST /auth/logout` CSRF `403` (sessão sobrevivendo `200`), logout válido `303`, replay de cookie revogado em `GET /vacinacoes` | **PASS** | CSRF=`403` → `200`; logout=`303`; replay revogado=`307 -> /login?next=%2Fvacinacoes`. |
| `VIS-08-01` | Visual Desktop Only (5 resoluções) | `1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440`: `10` pills em linha única, zero sobreposição, zero overflow horizontal, zero recorte de tabela, estados vazios e regressão `/movimentacoes`, `/desmames`, `/nascimentos`, `/matrizes` | **PASS** | `10/10` checagens DOM finais + `22` capturas PNG em `docs/evidencias-spec08/` (`navCount = 10`, `navSingleLine = true`, `navNoOverlap = true`, `horizontalOverflow = false`, `tableOverflow = false`, `0` erros JS). |
| `PRES-08-01` | Preservação Integral (`READ-ONLY` pós-testes) | Comparação por UUID e contagem dos dados oficiais e contador global pré × pós-testes | **PASS** | `100%` dos registros oficiais preservados sem qualquer mutação; `contador_matriz = 966` (`2026-12-14 21:24:04.650976+00`). |

---

## 6. Evidências Visuais Desktop Only (`docs/evidencias-spec08/` — `22` PNGs)

- **Dashboard SPEC-08 (`5` resoluções):** `dashboard-spec08-1280x720.png`, `dashboard-spec08-1366x768.png`, `dashboard-spec08-1440x900.png`, `dashboard-spec08-1920x1080.png`, `dashboard-spec08-2560x1440.png`.
- **Tela `/vacinacoes` sobre dados oficiais limpos (`5` resoluções):** `vacinacoes-1280x720.png`, `vacinacoes-1366x768.png`, `vacinacoes-1440x900.png`, `vacinacoes-1920x1080.png`, `vacinacoes-2560x1440.png`.
- **Estado vazio de histórico (`3` resoluções):** `vacinacoes-historico-vazio-1280x720.png`, `vacinacoes-historico-vazio-1366x768.png`, `vacinacoes-historico-vazio-1440x900.png`.
- **Regressão visual SPECs anteriores (`4` PNGs em `1366×768`):** `movimentacoes-regressao-1366x768.png`, `desmames-regressao-1366x768.png`, `nascimentos-regressao-1366x768.png`, `matrizes-regressao-1366x768.png`.
- **Fluxos E2E & Auditoria (`5` PNGs em `1366×768`):** `vacinacoes-modal-registrar-1366x768.png`, `vacinacoes-drawer-historico-1366x768.png`, `vacinacoes-modal-corrigir-1366x768.png`, `vacinacoes-e2e-historico-1366x768.png`, `usuarios-auditoria-spec08-1366x768.png`.

---

## 7. Comparativo Pré × Pós-Implementação dos Dados Oficiais (`PRES-08-01`)

| Entidade / Registro Oficial | Pré-SPEC-08 (Pós-SPEC-07) | Pós-SPEC-08 (`READ-ONLY`) | Preservação |
|---|---:|---:|---|
| Usuários oficiais (`Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`) | `3` | `3` *(mesmos UUIDs e status)* | **100%** |
| Perfil protegido `Administrador` (`05370437-...`) | `1` | `1` | **100%** |
| Pastos oficiais (`PASTO NELORES VACAS`, `PASTO FAZ. ESPERANÇA`, `PASTO FAZ. ARAGUARI`) | `3` | `3` | **100%** |
| Raças oficiais (`ANGUS`, `NELORE`) / Vacina oficial (`FEBRE AFTOSE AMARELA`) | `2` / `1` | `2` / `1` | **100%** |
| Animais oficiais (`#94009FFE`, `#46472CDF`, `#0A3391E0`, `#D0038D1E`, `#7616C0E7`, `#1AB4A02D`) | `6` | `6` *(zero aplicações nos animais oficiais)* | **100%** |
| Partos (`#7992068A`, `#073732D1`) / `crias_parto` / Desmame (`09ff44db-...`) | `2` / `2` / `1` | `2` / `2` / `1` | **100%** |
| Movimentações oficiais (`#83F18199`, `#5A05603C`) | `2` ops (`3` linhas) | `2` ops (`3` linhas) | **100%** |
| Auditoria oficial anterior | `31` | `31` *(preservados integralmente até `2026-12-15 22:17:40.865429+00`)* | **100%** |
| **`public.contador_matriz`** | **`966`** (`2026-12-14 21:24:04.650976+00`) | **`966`** (`2026-12-14 21:24:04.650976+00`, próximo `967`) | **100%** |

---

## 8. Manifesto Completo da Massa Temporária — Limpeza Cirúrgica Executada (`74` Catalogados · `0` Resíduos)

Conforme o manifesto original preservado em [`cleanup_manifest_spec08.json`](file:///C:/Users/Dell/.gemini/antigravity/brain/a343f566-9962-4ab5-9c22-53e34d35f7c7/scratch/cleanup_manifest_spec08.json), após o precheck e dry-run com `ROLLBACK` ([`GER_SPEC_08_CLEANUP_PRECHECK.md`](./GER_SPEC_08_CLEANUP_PRECHECK.md)), todos os **`74` objetos temporários catalogados** (`78` linhas físicas em `public.*` contando `4` cascatas em `perfil_telas` + `8` identidades no Auth Admin API) foram **efetivamente excluídos em `16/12/2026`** com **`0` resíduos** comprovados em auditoria `READ-ONLY` ([`GER_SPEC_08_CLEANUP_REPORT.md`](./GER_SPEC_08_CLEANUP_REPORT.md) · [`cleanup_manifest_spec08_executed.json`](./cleanup_manifest_spec08_executed.json) · [`GER_SPEC_08_POST_CLEANUP_AUDIT.md`](./GER_SPEC_08_POST_CLEANUP_AUDIT.md)):

- **`public.aplicacoes_vacina` (`14` registros):** `199c7ab8-6f01-4aa7-a0af-68f2b3e1ac19`, `ef5bdab5-87b9-4819-9b92-b522c9679ffc`, `bfb40e70-cdaa-4685-af23-c136ecc4dcb4`, `45b95340-e024-406c-8cb3-3f88187f9a89`, `e11caa3b-d9ff-475a-a5f3-c717cbb73ec6`, `77a793fe-6b4a-460e-80f7-4f0fa425fcac`, `e15c563f-b50a-48ca-8c9a-bb6bd70b9099`, `0d301ec6-3ffe-45f7-a5c5-fd814ae74a26`, `ddd5533d-c5b3-4085-af5a-b74a8f86204b`, `5f5ddcf0-24f2-458e-a929-ea14581b7c70`, `c183f772-c5f4-4a7a-a5f1-c40e0ed70bc1`, `f1dcba63-6640-4ba2-b779-1ea9835b374e`, `09cfe4aa-f5fd-4909-8b3d-90fb82eea7a5`, `41873d25-0d3a-46b4-9286-65cc4e421e66`.
- **`public.movimentacoes` (`6` registros temporários da `Matriz nº 41` + cria):** `f057b1e8-6826-4db2-b00f-01ef97ce671f`, `1cdf11c9-9dee-497e-a140-c809283c83e7`, `5c6354e5-d3b9-4ad9-b32a-bb950f8c887a`, `3d1c4c41-7ece-4ef4-8fae-1a5dc87c9cc1`, `9c1bf128-66ec-478b-9f81-de215f68466e`, `8a48d0a7-983f-442d-ba2a-4b57ba753c82`.
- **`public.animais` (`3` animais temporários — filhos primeiro, matriz nº 41 depois):** `73276668-f63d-4bb9-8678-45d0f8bb6bfe`, `7667062c-5ea0-4449-900d-eeaa35abea59`, `554465ad-8c74-463e-bb97-61dfc6dd900f`.
- **`public.pastos` (`2`):** `81bfd9f7-e727-43b0-9822-2104442e8308`, `972c6600-2a5f-466b-baa7-dfcbc4ae56c6`.
- **`public.racas` (`1`):** `985b1d28-f762-4c10-91c9-f96313428167`.
- **`public.vacinas` (`2`):** `a8faeb4a-519b-410e-9828-17b0256f6392`, `8da44b05-8e99-4e3f-9b14-454bfd243464`.
- **`public.auditoria_acesso` (`36` eventos temporários):** `4c9ae396-408d-4770-bb21-13784b45cd2f`, `6ea36187-8ed1-434b-9d15-e917e97b0a9d`, `2b4f274d-e0ec-4276-a1a8-89c89a83164a`, `00b66250-07ee-4db7-a891-e2e21fdfb77e`, `ac0c0793-d574-49ba-9920-3049e98fe290`, `05973ebf-1f4a-4b46-9021-a36294792f2c`, `18ffed46-fd39-4f69-b76c-9a28c33e7b32`, `9146872c-814a-4cbb-9d13-b91b5caceb8a`, `b3d3f0d2-4e8f-4a07-a5b1-39e0b82df01a`, `efd0bf47-4717-4d86-a9b6-592c120d2bb8`, `8e7da834-5d3d-41d2-9ebb-71cac50ef04d`, `2b9ee64f-e486-4c05-9355-bc9b770daad3`, `ad53cfea-acb7-49dc-8924-4ed28b754dc0`, `a18775f9-ca8c-4b9a-b02a-f9ffe5aa1814`, `262de490-3470-41e9-8f74-22102287554f`, `35be7572-b40c-46b5-8418-3ac051fda226`, `3de5d40a-8ce9-4707-80e7-2a24e4f0e6e0`, `cd6f28e5-898b-4cb3-87f6-e0dd94143c2e`, `1acc6f3b-65cd-4ad7-85f0-b824ac1d629b`, `05f423ac-c070-4e49-a32d-8d8f1ca8a7ac`, `5f31de1e-4c17-4a12-8099-d13f408b8018`, `4da3d83d-43ab-4111-b887-1deb8adebd9e`, `af8227f3-126f-456f-b249-5328b5faac9e`, `97082100-cf7f-427b-a343-d6e0e847495d`, `32049731-80a9-4ea6-91ee-63dfb2a23a58`, `5e975d25-61bd-4e89-8de3-603a93d9e046`, `0d7f5621-d7b9-44df-a5e6-b12d636d9ef1`, `cad16716-e603-4adb-a0aa-82da7571bed5`, `ea66be3d-e175-4ec2-8535-e2336adce353`, `1e6db45a-fa3b-4341-9d9b-345f725399a1`, `df5aaa23-e8b4-410c-bdbb-606df856188c`, `f051be9d-3030-4e41-8fc0-0e515161f8f5`, `2ce935d4-da02-42ec-a29e-1cab8af6f1a6`, `9ecdc15f-5581-4dbd-8374-c47c66f1d961`, `42bbd31a-7af3-4d55-aa3a-7912581789e3`, `6ab6d69f-22e4-4447-b567-1eaa51c71a2a`.
- **`public.usuarios` e `auth.users` (`8` usuários temporários — não-admin primeiro):** `929ad52b-ff39-440b-84c0-0b19c2b461a4`, `f12c17b7-6e99-476c-907a-f79ad0913c87`, `74e2817d-86f6-4dab-b4b7-c780b76d9d26`, `20dfd9f3-4e49-4b86-9093-fd67a86b9fcc`, `267911f8-6d29-4dc4-8707-0d24a859f023`, `68c9e532-f57b-4f5c-b094-8cbfb1ea0dda`, `decdf430-e073-4169-b80e-b32de93cc84f`, `bbb526d4-3ac6-4869-8c36-58ff691de582`.
- **`public.perfis` (`2` perfis temporários):** `ea55cda0-5298-4fdd-bc39-09812450cdd9`, `f58ab64e-a6aa-4632-b3ce-28739de6dabc`.

---

## 9. Checklist Numerado para Homologação Manual do Proprietário

> **Estado do banco pronto para homologação:** limpeza cirúrgica concluída com **`0` resíduos** ([`GER_SPEC_08_POST_CLEANUP_AUDIT.md`](./GER_SPEC_08_POST_CLEANUP_AUDIT.md)), reconduzindo o ambiente exatamente à linha de base oficial (`3` usuários, `3` pastos, `2` raças, `1` vacina `FEBRE AFTOSE AMARELA`, `6` animais, `0` aplicações, `contador_matriz = 966`).  
> **Roteiro completo estruturado** (com Identificador, Objetivo, Pré-condições, Passo a passo, Resultado esperado, Evidência necessária e Impacto em dados oficiais para cada caso `HM-08-01`..`HM-08-11` e nota `HM-08-N/A` para aplicação coletiva): ver **Seção 2 de [`GER_SPEC_08_POST_CLEANUP_AUDIT.md`](./GER_SPEC_08_POST_CLEANUP_AUDIT.md)**.

1. [ ] **`HM-08-01`:** Acessar `/` com `Paulo Tillmann` e confirmar a fase **`SPEC-08`**, os **10 pills em linha única no menu superior**, os **6 cards de rebanho** e `/vacinacoes` zerado sobre os `6` animais oficiais.
2. [ ] **`HM-08-02` (`T08.01`):** Registrar vacinação para a **Matriz `965`** e registrar vacinação separadamente para a **cria `#1AB4A02D`** com `FEBRE AFTOSE AMARELA`, confirmando distinção após recarregamento (`F5`). *(Nota **`HM-08-N/A`**: aplicação coletiva/em lote está expressamente fora do escopo da SPEC-08).*
3. [ ] **`HM-08-03` (`T08.04`):** Tentar registrar outra dose da mesma vacina na mesma data em um desses animais e confirmar a exibição do alerta **"Duplicidade aparente na mesma data detectada"**, exigindo marcação explícita da caixa de confirmação para registrar dose adicional legítima no mesmo dia.
4. [ ] **`HM-08-04` (`T08.03`):** Validar o bloqueio de data futura no calendário e, na cria nascida por parto (`#1AB4A02D` ou `#7616C0E7`), confirmar rejeição de data anterior ao parto conhecido.
5. [ ] **`HM-08-05` / `HM-08-06`:** Na aba **Histórico de aplicações** (ou no drawer), testar **Corrigir** (retificação com substituição e estorno rastreável com motivo obrigatório), confirmar preservação sem exclusão física (`Retificada`) e conferir recarregamento (`F5`).
6. [ ] **`HM-08-07`:** Abrir o drawer **Histórico** de um animal, confirmar a linha do tempo cronológica sem agenda/alertas de próximas doses e testar filtros por status, vacina, categoria e busca.
7. [ ] **`HM-08-08` (`T08.06`):** *(Opcional — com reativação imediata em `/vacinas`)* Confirmar que vacina inativada mantém identificação legível no histórico (`Inativa`) e bloqueia nova aplicação.
8. [ ] **`HM-08-09` (`T08.05`):** Em `/perfis`, confirmar a tela `Vacinações` (`/vacinacoes`) disponível na governança por perfil sem alterar usuários oficiais.
9. [ ] **`HM-08-10` / `HM-08-11`:** Acessar `/usuarios` → **Auditoria de Acesso** e confirmar **`REGISTRO_VACINACAO`** e **`CORRECAO_VACINACAO`**, além da preservação integral das SPECs anteriores e do **`contador_matriz = 966`**.
