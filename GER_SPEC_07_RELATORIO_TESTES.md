# GER — SPEC-07 — Relatório de Testes, Limpeza Cirúrgica e Evidências

**Data:** 15/12/2026  
**Escopo:** **SPEC-07 — Movimentação entre Pastos** (`/movimentacoes`)  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Status Final da SPEC-06:** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA** ([`GER_SPEC_06_HOMOLOGACAO_FINAL.md`](./GER_SPEC_06_HOMOLOGACAO_FINAL.md))  
**Status Final da SPEC-07:** **IMPLEMENTADA E TESTADA — AGUARDANDO HOMOLOGAÇÃO MANUAL DO PROPRIETÁRIO**  
**Status da SPEC-08 e Posteriores:** **NÃO AUTORIZADAS**

---

## 1. Resumo Executivo

1. **Encerramento formal da SPEC-06 e Gate da SPEC-07 (`10/10 PASS`):** a **SPEC-06 — Desmame e Gado Solteiro** foi encerrada formalmente em [`GER_SPEC_06_HOMOLOGACAO_FINAL.md`](./GER_SPEC_06_HOMOLOGACAO_FINAL.md) (`12 PASS · 0 FAIL` manuais + reconciliação `13/13 PASS` automatizados + linha de base pós-desmame `#09FF44DB` validada). Todos os **10 critérios do gate de liberação da SPEC-07 (`10/10 PASS`)** foram aprovados em modo somente leitura antes de qualquer intervenção.
2. **Planejamento e implementação da SPEC-07:** elaborou-se [`GER_SPEC_07_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_07_PLANO_IMPLEMENTACAO.md), aplicou-se a migration forward [`20261215203624_spec07_movimentacao_pastos.sql`](./supabase/migrations/20261215203624_spec07_movimentacao_pastos.sql) (`12/12` migrations sincronizadas), regenerou-se [`src/types/database.types.ts`](./src/types/database.types.ts) e entregou-se o módulo `/movimentacoes` integrado ao `AppShell` (9 opções em linha única), Dashboard (`SPEC-07`) e trilha de auditoria (`REGISTRO_MOVIMENTACAO`).
3. **Validação técnica, segurança, concorrência, limpeza cirúrgica, visual e preservação (`14/14 PASS`):**
   - **Totalização unificada:** **14/14 itens aprovados (`14 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)**, compostos por **13 cenários de validação** (`SQL-SPEC07-SUITE` cobrindo `T07.01`..`T07.07`, `SEC-07-01`..`05`, `CONC-07-01`..`03`, `UI-07-01`, `AUD-07-01`, `REG-07-00` e `VIS-07-01`) **+ 1 comprovação integral de preservação pós-limpeza (`PRES-07-01`)**.
   - **Limpeza cirúrgica (Opção A1 autorizada pelo proprietário):** remoção atômica de 100% da massa temporária da SPEC-07 por UUIDs exatos do manifesto, preservando integralmente os 2 eventos legítimos `EDICAO_PASTO` gerados pelo proprietário (`4220a666-...` e `ccbd6c28-...`), resultando em **1 pasto oficial** e **27 eventos oficiais de auditoria**.
   - **Compilação & Segurança (sobre a versão final do código):** `pnpm typecheck` (`exit 0`), `pnpm lint` (`exit 0`, `0` warnings), `pnpm build` (`exit 0`, `ƒ /movimentacoes`), varredura de segredos (`0` exposições), Security Advisors (`0` alertas em objetos GER) e Performance Advisors (`0` regressões).

---

## 2. Resultado do Encerramento da SPEC-06 e Gate de Liberação da SPEC-07

- **SPEC-06:** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA** (`12 PASS · 0 FAIL` manuais em `15/12/2026`, `13/13 PASS` automatizados reconciliados em [`GER_SPEC_06_RELATORIO_TESTES.md`](./GER_SPEC_06_RELATORIO_TESTES.md)).
- **Gate da SPEC-07 (`10/10 PASS` em [`GER_SPEC_06_HOMOLOGACAO_FINAL.md`](./GER_SPEC_06_HOMOLOGACAO_FINAL.md)):**
  1. Preservação integral das SPECs `00–05`: **PASS**.
  2. Encerramento formal da SPEC-06 documentado: **PASS**.
  3. Homologação manual da SPEC-06 confrontada ponto a ponto: **PASS**.
  4. Contagens automatizadas da SPEC-06 reconciliadas (`13/13 PASS`): **PASS** *(mantendo `REG-S05-CONC-REEXEC = BLOCKED` histórico sem reclassificação artificial)*.
  5. Integridade dos 6 animais oficiais: **PASS**.
  6. Desmame oficial `#09FF44DB` (`#7616C0E7` → `SOLTEIRO`) e auditoria `#816C72D2` preservados: **PASS**.
  7. Contador global de matrizes preservado em `966` (`2026-12-14 21:24:04.650976+00`): **PASS**.
  8. `11/11` migrations anteriores sincronizadas: **PASS**.
  9. Zero regressões críticas e zero novos alertas nos Advisors: **PASS**.
  10. Dependências oficiais da SPEC-07 integralmente satisfeitas: **PASS**.

---

## 3. Fluxograma Transacional da SPEC-07

```mermaid
flowchart LR
  A["Operador seleciona 1 animal (MATRIZ ou SOLTEIRO) e pasto destino ativo"] --> B{"Lock na linha principal FOR UPDATE — categoria?"}
  B -- "BEZERRO_AO_PE" --> ERR1["Rejeita (23514): T07.04 — cria ao pé não move isolada"]
  B -- "MATRIZ ou SOLTEIRO" --> C{"Destino ativo, distinto da origem e origem esperada válida?"}
  C -- "Não" --> ERR2["Rejeita (23514 / 22023): T07.05 / concorrência"]
  C -- "Sim" --> D{"Idempotência (ger_mov_idem)?"}
  D -- "Mesma chave e mesmos dados" --> IDEM["Retorna operacao_id existente (idempotente: true)"]
  D -- "Chave inédita" --> E["Trava crias BEZERRO_AO_PE vinculadas (ORDER BY id ASC FOR UPDATE)"]
  E --> F["Grava linha principal + 1 linha por cria acompanhante em public.movimentacoes (mesmo operacao_id)"]
  F --> G["Atualiza animais.pasto_id da mãe e de cada cria acompanhante"]
  G --> H["Grava 1 evento imutável REGISTRO_MOVIMENTACAO em public.auditoria_acesso"]
```

---

## 4. Escopo Implementado e Regras de Negócio Atendidas

- **`T07.01` & `RN06` (Acompanhamento automático de crias ao pé):** ao movimentar uma `MATRIZ`, todas as crias em `BEZERRO_AO_PE` vinculadas por `mae_id` acompanham a mãe automaticamente na mesma transação, recebendo registros individuais em `public.movimentacoes` com o mesmo `operacao_id` e `acompanhando_mae_id = matriz.id`.
- **`T07.02` & `T07.03` (Movimentação independente após desmame e de solteiros/matrizes sem cria):** `MATRIZ` sem cria ao pé e `SOLTEIRO` (inicial ou desmamado) movem-se individualmente sem afetar mãe ou irmãs.
- **`T07.04` (Bloqueio de movimentação isolada de bezerro ao pé):** bloqueio explícito na interface (badge `Move com a mãe` substituindo `Transferir`) e no banco (`SQLSTATE 23514`).
- **`T07.05` (Validação de origem, destino e pasto inativo):** origem real validada no servidor; `pasto_destino_id <> pasto_origem_id`; destino precisa existir e estar `ativo = true`; animal localizado em pasto inativado posteriormente pode sair para um pasto ativo; `animais.pasto_id` continua protegido contra CRUD direto via `private.prepare_animal()`.
- **`T07.06` & `T07.07` (Preservação e rastreabilidade):** `animais.id`, `categoria`, `mae_id`, `partos`, `desmames`, `numero_matriz` e `contador_matriz` permanecem intactos; data da movimentação validada exclusivamente na data atual no fuso `America/Sao_Paulo` (bloqueio de datas retroativas e futuras via `SQLSTATE 23514`, conforme proposta aprovada).
- **Prevenção global de deadlock (`parto` / `desmame` / `movimentacao`):** `private.registrar_desmame` foi alinhada na migration para adquirir o lock `FOR UPDATE` na mãe **antes** da cria, unificando a ordem canônica de travamento em todo o banco (`mãe primeiro → crias ORDER BY id ASC`).

---

## 5. Arquivos Criados e Modificados

### Criados
- [`GER_SPEC_07_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_07_PLANO_IMPLEMENTACAO.md)
- [`GER_SPEC_07_RELATORIO_TESTES.md`](./GER_SPEC_07_RELATORIO_TESTES.md) *(este documento)*
- [`supabase/migrations/20261215203624_spec07_movimentacao_pastos.sql`](./supabase/migrations/20261215203624_spec07_movimentacao_pastos.sql)
- [`src/lib/movimentacoes/validation.ts`](./src/lib/movimentacoes/validation.ts)
- [`src/app/movimentacoes/page.tsx`](./src/app/movimentacoes/page.tsx)
- [`src/app/movimentacoes/MovimentacoesClient.tsx`](./src/app/movimentacoes/MovimentacoesClient.tsx)
- [`docs/evidencias-spec07/`](./docs/evidencias-spec07/) (`23` capturas PNG)

### Modificados
- [`src/types/database.types.ts`](./src/types/database.types.ts) (regenerado via Supabase CLI/MCP após migration SPEC-07)
- [`src/lib/auth/permissions.ts`](./src/lib/auth/permissions.ts) (`MOVIMENTACOES` → `/movimentacoes`)
- [`src/lib/auth/validation.ts`](./src/lib/auth/validation.ts) (`/movimentacoes` em `ALLOWED_INTERNAL_PATHS`)
- [`src/components/shell/AppShell.tsx`](./src/components/shell/AppShell.tsx) (`ArrowLeftRight`, 9 pills calibrados em 1 linha sem quebra a `1280×720`, 11 ícones no dock vertical e ajuste final de largura do badge do usuário)
- [`src/app/page.tsx`](./src/app/page.tsx) (fase `SPEC-07` e 5º card `Movimentação entre Pastos`)
- [`src/app/usuarios/UsuariosClient.tsx`](./src/app/usuarios/UsuariosClient.tsx) (formatação de auditoria para `entidade === 'MOVIMENTACAO'`)
- [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md), [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md), [`docs/GER_ARQUITETURA_E_MODELO_DADOS.md`](./docs/GER_ARQUITETURA_E_MODELO_DADOS.md), [`README.md`](./README.md)

### Preservados Intactos
- [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md), `.env.local`, [`src/components/icons/CowIcon.tsx`](./src/components/icons/CowIcon.tsx), [`src/components/icons/CalfIcon.tsx`](./src/components/icons/CalfIcon.tsx), `img/logo-GER.png` e todas as 11 migrations históricas (`spec00`–`spec06`).

---

## 6. Migrations, Modelo de Dados, RPCs e Matriz de Permissões

### Sincronização das Migrations (`12/12`)
1..11. Migrations históricas das SPECs `00–06` (`20261211205229` até `20261215192033`) — **intactas**.  
12. `20261215203624_spec07_movimentacao_pastos.sql` *(nova — SPEC-07)*.

### Modelo de Dados & Funções SPEC-07
- **`public.movimentacoes`:** `id`, `operacao_id`, `animal_id` (`FK -> animais`), `pasto_origem_id` (`FK -> pastos`), `pasto_destino_id` (`FK -> pastos`), `data_movimentacao` (`>= 1900-01-01`), `acompanhando_mae_id` (`FK -> animais`, opcional), `chave_idempotencia`, `operador_id` (`FK -> usuarios`), `created_at`; `CHECK` `pasto_origem_id <> pasto_destino_id` e `acompanhando_mae_id <> animal_id`; índices únicos parciais `idx_movimentacoes_chave_idempotencia_principal_unique`, `idx_movimentacoes_operacao_principal_unique`, `idx_movimentacoes_operacao_animal_unique`, e índices em todas as FKs.
- **RLS & Política única em `animais`:** `movimentacoes` com `SELECT` restrito a `(select private.usuario_tem_tela('MOVIMENTACOES'))` e zero `INSERT`/`UPDATE`/`DELETE` diretos pela API; `animais_select_authorized` atualizada com `or (select private.usuario_tem_tela('MOVIMENTACOES'))` mantendo `0` `multiple_permissive_policies`.
- **RPCs (`private.*` `SECURITY DEFINER` + `public.ger_*` `SECURITY INVOKER`, `SET search_path = ''`, `anon` revogado):**
  - `ger_listar_pastos_seletor_movimentacoes()`
  - `ger_listar_racas_seletor_movimentacoes()`
  - `ger_listar_operadores_seletor_movimentacoes()` *(expõe apenas `id` e `nome` referenciados em `movimentacoes.operador_id`)*
  - `ger_registrar_movimentacao(uuid, uuid, uuid, date, uuid)`

| Perfil / Estado | `/movimentacoes` | `movimentacoes` (`SELECT`) | `animais` (`SELECT`) | `desmames` / `partos` (`SELECT`) | `ger_registrar_movimentacao` |
|---|---|---|---|---|---|
| Anônimo / `PENDENTE` / `BLOQUEADO` / Troca Obrigatória | Bloqueado (`307`) | `0` / `42501` | `0` | `0` | Negado (`42501`) |
| Operador sem `MOVIMENTACOES` (`DESMAMES`) | `/acesso-negado` (`307`) | `0` | Restrito à tela concedida | Conforme perfil | Negado (`42501`) |
| Operador apenas `MOVIMENTACOES` | Permitido (`200`) | Permitido | Integral para exibição/busca | `0` | Permitido |
| Administrador Ativo | Permitido (`200`) | Integral | Integral | Integral | Permitido |

---

## 7. Limpeza Cirúrgica Executada (Opção A1) e Manifesto Completo de Remoção

### 7.1 Validação Prévia e Diagnóstico de Divergência
Antes da exclusão, a conferência `READ-ONLY` no projeto `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`) detectou divergência legítima entre o manifesto gerado às `21:13 UTC` (`cleanup_manifest_spec07.json`) e o estado às `21:29 UTC`: a conta oficial **Paulo Tillmann** (`b9f45f53-a959-4f3e-ab61-46d7e4f53576`) havia editado 2 dos 3 pastos temporários (`1a45b633-...` renomeado para `PASTO FAZ. ESPERANÇA` / `FAZENDA ESPERANÇA` e `3604f88f-...` renomeado para `PASTO FAZ. ARAGUARI` / `FAZENDA ARAGUARI`), gerando `2` novos eventos `EDICAO_PASTO` (`4220a666-83e3-4cf7-9a81-0a281dc55e3b` e `ccbd6c28-f135-497b-85b6-029b70699d85`).

Seguindo o protocolo de segurança, **a limpeza foi interrompida antes de qualquer `DELETE`**, o diagnóstico foi apresentado ao proprietário, e o proprietário autorizou expressamente a **Opção A1**: remover os 3 pastos temporários e toda a massa temporária do manifesto original, **preservando os 2 eventos legítimos `EDICAO_PASTO`** (resultando em **1 pasto oficial** e **27 eventos oficiais de auditoria**).

### 7.2 Atomicidade e Estratégia de Recuperação em Falha Parcial
A exclusão relacional foi executada em **bloco único atômico `DO $$ ... END $$` no PostgreSQL** com validação de `GET DIAGNOSTICS ROW_COUNT` em cada tabela na ordem estrita das FKs `ON DELETE RESTRICT` e triggers `enforce_usuarios_governance` / `enforce_perfis_governance`. Qualquer divergência de contagem dispararia `RAISE EXCEPTION` com rollback integral automático; `auth.users` foi limpo via Auth Admin API apenas após o commit relacional bem-sucedido. **Resultado:** commit atômico 100% conforme em todas as 10 etapas relacionais + remoção dos 6 `auth.users` via `adminAuth.auth.admin.deleteUser()`.

### 7.3 Manifesto Completo dos Registros Temporários Removidos (Opção A1)

- **`public.movimentacoes` (`4` `operacao_id`s · `7` linhas individuais):**
  - `dfb7526e-fe8e-45b1-81c7-2db9b3acccce` *(2 linhas: Matriz 32 + cria `0b48ad32-...`)*
  - `a3c7ba00-1be2-4999-bf2f-1fc550ce3aa7` *(1 linha: `solteiroTmp` `e49d11af-...`)*
  - `e3e860ed-ba1b-44cd-b34b-0c143d282fdd` *(2 linhas: Matriz 31 + gêmeo `b9556b21-...`)*
  - `63a6bdf4-429b-46e8-8eae-a23406f5d499` *(2 linhas: Matriz 33 + cria `6e453f65-...`)*
- **`public.desmames` (`1` linha):** `60e271bb-6490-449b-88b6-700181f0b88e` *(preservado integralmente o desmame oficial `09ff44db-69f9-4c6f-b1da-e4856dac4a1d`)*.
- **`public.partos` e `public.crias_parto` (`3` partos · `4` vínculos de cria):**
  - `851339ba-f332-4954-abd7-50ec65c0eee9`, `19f4aec3-f5a0-4a66-a5cf-4ace287142c6`, `582dca97-a344-4b95-9919-fc6820477472`.
- **`public.animais` (`8` linhas — 4 crias primeiro, 4 adultos depois):**
  - Crias: `b9556b21-789e-45f1-bff5-4d92a11ecc86`, `177d767c-193e-4f24-adef-b33ff4a5ab7b`, `0b48ad32-8aac-486e-b969-58c25c4ef93e`, `6e453f65-4b82-4c31-a165-757028f0326c`.
  - Adultos: `ad92f6f7-3c93-4e33-85c3-f7f080ae64f8` (Matriz 31), `d71f0131-73cf-45cd-968b-b9a7a7813182` (Matriz 32), `4b27216e-0724-4fe9-9e9b-fdfa08a81288` (Matriz 33), `e49d11af-83cc-470e-8e1e-b84a62c08170` (`solteiroTmp`).
- **`public.pastos` (`3` linhas):** `1a45b633-62e8-4670-89b6-459092f99c08`, `3604f88f-da30-436d-b551-123c54bfb516`, `6c5b39d5-27f8-4f8a-a3b0-9ec0627e8d0c`.
- **`public.racas` (`1` linha):** `32e9ed2f-33dd-43fd-b154-e543101d5906`.
- **`public.auditoria_acesso` (`29` UUIDs exatos do manifesto, sem filtro temporal; preservados `25` anteriores + `2` `EDICAO_PASTO` legítimos = `27`):**
  - `5eebdfb5-f5d2-4d9d-ab88-2c03d6899275`, `c73fcbbf-af6c-441c-b89e-cd05ee21d868`, `db7d234a-752e-4145-b764-2ffce770199e`, `dd2f3cf4-df91-4b1c-85d8-57be6b29c301`, `9b7758b0-caf5-4594-92be-e77aa28df8d8`, `0ba55e15-be53-4e02-961a-91e3c47360cb`, `fc608dda-6288-4718-8b40-58ed6c732b8d`, `55030a72-c0bb-406d-87a5-6f79bfa3ecf7`, `c909e821-4ef5-4ffa-b618-f77dfa02700c`, `a1619ef9-0626-4abd-8a4f-5d466772a319`, `880ecc8c-e3d3-47bd-80df-318d125fac54`, `eeccfbdb-072f-41d0-84a6-4aa76054df89`, `582d9ef9-7f5f-442a-94f6-2f2e1960649d`, `9f096aea-4530-4710-b494-a4b21b24a9c4`, `3e87502c-6593-4aef-a24c-004e7e7e437d`, `8eb755a7-4dff-4839-a3b3-1d773ef8eb09`, `9d7e5f7c-252a-4939-9d2a-11ce9ce5cd0b`, `d3e97195-e84f-4650-b1b3-a83dcb17a6e9`, `83c8828c-73ea-45cf-b5d3-1b6b4f129d88`, `82d19d41-6aac-4745-b418-096656377355`, `6bda18ba-bb22-4eb6-a1be-259eff0a5d2f`, `e0350953-f689-412e-b2c0-3ec6890d3cfd`, `9dc55e26-04be-490f-a5bb-00cbc402bfcf`, `224e116e-0610-4885-91fb-56a02d77445b`, `f1e17a8e-9cbf-408d-8f63-9e0fbe6d00cc`, `df8dcc9f-882f-41da-a997-4055b4f990d2`, `b1a70dd2-baa3-4c86-a6ab-104b84c24014`, `56e778fd-9044-44d8-a83b-9c2b833cd279`, `61231c44-7ffb-4616-be93-2f7e6f1c7f56`.
- **`public.usuarios` e `auth.users` (`6` usuários — 5 não-admin primeiro, admin temporário por último):**
  - `6d442466-eaf2-46d3-8c6d-96592286d08b`, `6c148252-2c46-4261-b2a0-ebb09817155f`, `1e16e3f2-8135-4af3-9f95-b8b115c3cdab`, `fa061cab-3e93-4d79-81ab-9ab2feaa3d3c`, `3224bd57-392b-410d-b7e9-94c753804cdb`, `68b265bd-c231-4697-9c48-58f9c58e7113`.
- **`public.perfis` (`2` perfis + `4` vínculos em `perfil_telas` por `ON DELETE CASCADE`):**
  - `a329d942-1329-4882-8cf6-d9510ed48fe9`, `e19e6ad7-9528-4b6d-a0b1-1d602029d1d4`.

---

## 8. Matriz Completa e Reconciliada de Testes (`14/14 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)

> **Contabilização padronizada:** esta matriz reúne **14 itens individuais (`14 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)**: **13 cenários de validação** (`SQL-SPEC07-SUITE`, `SEC-07-01`..`05`, `CONC-07-01`..`03`, `UI-07-01`, `AUD-07-01`, `REG-07-00`, `VIS-07-01`) **+ 1 validação formal de preservação dos dados oficiais pós-limpeza e pós-testes finais (`PRES-07-01`)**.

> **Cronologia dos ajustes finais e revalidações:** após a execução de `UI-07-01` em [`verify_spec07.mjs`] revelar falha na busca pela string `"Matriz nº 33"` em `MovimentacoesClient.tsx`, aplicou-se a correção de busca textual (`"matriz nº <n>"`) e ajuste de largura no cabeçalho em `AppShell.tsx`. Em seguida, `UI-07-01` e `AUD-07-01` foram reexecutados em `verify_spec07_e2e_finish.mjs` (com aprovação), executou-se a limpeza cirúrgica A1 e, sobre a versão final compilada do código e dados limpos, executaram-se `pnpm typecheck`, `pnpm lint`, `pnpm build`, varredura de segredos, `VIS-07-01` (`18` checagens em 5 resoluções), `REG-07-00`, Advisors e `PRES-07-01`.

> **Nota sobre `REG-07-00`:** na execução anterior (`verify_spec07_e2e_finish.mjs`), o cliente temporário de API havia sido instanciado apenas com `global.headers.Authorization` sem `setSession()`, fazendo `signOut()` no cliente JS atuar como no-op (retornando `HTTP 200` no redirect check). O caso foi corrigido em `verify_spec07_visual.mjs`, validando **pelo endpoint real da aplicação (`POST /auth/logout`)**: `Origin` externa rejeitada com **`403`** (sessão mantida válida em `200`), `Origin` válida aceita com **`303`** (`/login?mensagem=sessao-encerrada`) e reenvio do **cookie antigo revogado** em `GET /movimentacoes` bloqueado com **`307 -> /login?next=%2Fmovimentacoes`**.

> **Nota histórica preservada:** a classificação `BLOCKED` do teste `REG-S05-CONC-REEXEC` (SPEC-05, respaldo histórico em `T05.08 PASS` de `14/12/2026`) permanece registrada como registro histórico da SPEC-05 sem reclassificação artificial.

| ID | Categoria / Origem | Cenário / Critério Oficial | Classificação | Evidência Real Observada |
|---|---|---|---|---|
| `SQL-SPEC07-SUITE` | Subtransação SQL (`ROLLBACK` via `P0099`) | `T07.01`..`T07.07`: matriz com gêmeos acompanhando automaticamente (`1` operação / `3` linhas), cria ao pé isolada rejeitada (`23514`), cria desmamada movendo sozinha, matriz sem cria e solteiro movendo sozinhos, saída de pasto inativo permitida, destino inativo rejeitado (`22023`), origem=destino (`23514`), data retroativa/futura (`23514`), origem esperada divergente (`23514`), animal inexistente (`P0002`), CRUD direto bloqueado (`42501`), rollback parcial e idempotência com conflito `23505` | **PASS** | Subtransação concluída e revertida integralmente mantendo `animais = 6`, `movimentacoes = 0`, `desmames = 1`, `contador_matriz = 966`. |
| `SEC-07-01` | Segurança (`anon`) | Usuário anônimo bloqueado em `public.movimentacoes` e `ger_registrar_movimentacao` | **PASS** | `SELECT` e RPC retornaram `SQLSTATE 42501`. |
| `SEC-07-02` | Segurança HTTP | Acesso a `/movimentacoes` sem sessão redireciona para login | **PASS** | `GET /movimentacoes` retornou `307 -> /login?next=%2Fmovimentacoes`. |
| `SEC-07-03` | Segurança (`PENDENTE` / `BLOQUEADO` / Troca Obrigatória) | Usuários não liberados bloqueados na rota, RLS e seletores | **PASS** | `307` para `/pendente`, `/bloqueado`, `/redefinir-senha`; `movimentacoes = 0`; seletores = `42501`. |
| `SEC-07-04` | Segurança RBAC (`DESMAMES`-only) | Operador sem tela `MOVIMENTACOES` bloqueado | **PASS** | `GET /movimentacoes = 307 /acesso-negado`; `movimentacoes = 0`; `ger_registrar_movimentacao = 42501`. |
| `SEC-07-05` | Segurança RBAC (`MOVIMENTACOES`-only) | Operador com `MOVIMENTACOES` isolado de `desmames`, `partos`, `/usuarios` e `/desmames` | **PASS** | `desmames = 0`; `partos = 0`; `GET /usuarios` e `/desmames = 307 /acesso-negado`. |
| `CONC-07-01` | Concorrência Real (`Promise.all`) | Duas sessões simultâneas movendo Matriz `32` (`A→B` vs `A→C`) com origem esperada `A` | **PASS** | Exatamente `1` sucesso atômico (mãe + cria `c32`) + `1` rejeição `23514`. |
| `CONC-07-02` | Idempotência Concorrente | Duas chamadas simultâneas com mesma chave em `solteiroTmp` | **PASS** | `1` execução (`idempotente: false`) + `1` reuso (`idempotente: true`) com o mesmo `operacao_id`. |
| `CONC-07-03` | Concorrência Cruzada (Anti-Deadlock) | Execução simultânea de `ger_registrar_desmame` (`g2`) e `ger_registrar_movimentacao` (Matriz `31`) | **PASS** | Zero deadlocks (`0× 40P01`); `g2` transicionou para `SOLTEIRO` e Matriz `31` + gêmeo remanescente foram movidos atomicamente. |
| `UI-07-01` | E2E Chrome CDP *(pós-ajuste busca/cabeçalho)* | Menu dinâmico `["Início", "Movimentações"]`, bloqueio visual de `#6E453F65`, busca `"Matriz nº 33"`, preview da cria acompanhante, transferência (`operacao_id 63a6bdf4-...`) e persistência pós-reload | **PASS** | `2` linhas gravadas, drawer exibido, persistência confirmada pós-reload, `0` erros JS (`5` capturas E2E em `docs/evidencias-spec07/`). |
| `AUD-07-01` | Auditoria & Integração *(pós-ajuste)* | Evento `REGISTRO_MOVIMENTACAO` formatado em `/usuarios` + preservação do `REGISTRO_DESMAME` oficial | **PASS** | Exibição confirmada em `/usuarios` sem erros JS. |
| `REG-07-00` | Regressão SPEC-00/01 *(pós-limpeza e pós-edição final)* | CSRF no logout (`403`), logout válido (`303`), bloqueio de reutilização de cookie revogado (`307 -> /login?next=%2Fmovimentacoes`) | **PASS** | `POST /auth/logout` externa = `403` (sessão mantida `200`); válida = `303` (`/login?mensagem=sessao-encerrada`); cookie antigo em `GET /movimentacoes` = `307 -> /login?next=%2Fmovimentacoes`. |
| `VIS-07-01` | Visual Desktop Only *(pós-limpeza e pós-edição final)* | 5 resoluções (`1280×720` a `2560×1440`): 9 pills em 1 linha, sem sobreposição no cabeçalho, sem overflow, modal 1 pasto, Dashboard `SPEC-07` e regressão `/desmames`, `/nascimentos`, `/matrizes`, `/usuarios` | **PASS** | `18/18` checagens DOM aprovadas (`navCount = 9`, `navSingleLine = true`, `navNoOverlap = true`, `scrollWidth = clientWidth`, `tableOverflow = false`, `0` erros console/página); `18` capturas limpas + `5` E2E = `23` PNGs. |
| `PRES-07-01` | Preservação Integral (`READ-ONLY` pós-limpeza e pós-testes finais) | Conferência por UUID, categoria, pasto, vínculos maternos, partos, desmame `09ff44db-...`, contador `966`/`967` e 27 eventos de auditoria | **PASS** | `100%` dos registros oficiais preservados sem alteração; `0` movimentações residuais e `contador_global = 966` intacto. |

**Total Consolidado:** **`14 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`**.

---

## 9. Compilação, Varredura de Segredos e Advisors (Versão Final do Código)

- **`pnpm typecheck` (`tsc --noEmit`):** **PASS** (`exit 0`).
- **`pnpm lint` (`eslint`):** **PASS** (`exit 0`, `0` warnings).
- **`pnpm build` (`next build`):** **PASS** (`exit 0`, rota dinâmica `ƒ /movimentacoes`).
- **Varredura de segredos (`src/` e `.next/static/`):** **PASS** (`0` ocorrências do valor de `SUPABASE_SECRET_KEY` no bundle estático; chave restrita a `src/lib/supabase/admin.ts`).
- **Migrations (`list_migrations` vs `supabase/migrations/`):** **`12/12` sincronizadas**.
- **Security Advisors (`get_advisors` `security` pós-limpeza):** exatamente os mesmos `3` `WARN` pré-existentes da plataforma/plano (`public.rls_auto_enable()` ×2 + `auth_leaked_password_protection`); **`0` alertas nos objetos do GER**.
- **Performance Advisors (`get_advisors` `performance` pós-limpeza):** `0` `multiple_permissive_policies`, `0` `unindexed_foreign_keys`, `0` `auth_rls_initplan`; mesmos `2` `INFO unused_index` pré-existentes (`idx_pastos_ativo_fazenda_nome`, `idx_animais_categoria_sexo_pasto`).

---

## 10. Evidências Visuais Desktop Only (`docs/evidencias-spec07/`)

Total de **`23` capturas PNG** armazenadas em [`docs/evidencias-spec07/`](./docs/evidencias-spec07/):

- **Validação final pós-limpeza nas 5 resoluções oficiais sobre os dados oficiais limpos (`18` PNGs):**
  - `/movimentacoes`: `movimentacoes-1280x720.png`, `movimentacoes-1366x768.png`, `movimentacoes-1440x900.png`, `movimentacoes-1920x1080.png`, `movimentacoes-2560x1440.png` *(9 pills em linha única, sem recorte de tabela, sem overflow horizontal)*.
  - Estado vazio de `Histórico de movimentações`: `movimentacoes-historico-vazio-1280x720.png`, `movimentacoes-historico-vazio-1366x768.png`, `movimentacoes-historico-vazio-1440x900.png`.
  - Modal com 1 pasto ativo + cria acompanhante `#1AB4A02D` (`Matriz nº 965`): `movimentacoes-modal-1pasto-1366x768.png`.
  - Dashboard `SPEC-07` nas 5 resoluções: `dashboard-spec07-1280x720.png`, `dashboard-spec07-1366x768.png`, `dashboard-spec07-1440x900.png`, `dashboard-spec07-1920x1080.png`, `dashboard-spec07-2560x1440.png`.
  - Regressão visual SPECs anteriores + auditoria oficial (`1366×768`): `desmames-regressao-1366x768.png`, `nascimentos-regressao-1366x768.png`, `matrizes-regressao-1366x768.png`, `usuarios-auditoria-oficial-1366x768.png`.
- **Evidências E2E com massa isolada durante Fase 1 (`5` PNGs em `1366×768`):**
  - `movimentacoes-operador-1366x768.png`, `movimentacoes-modal-transferir-1366x768.png`, `movimentacoes-drawer-operacao-1366x768.png`, `movimentacoes-historico-teste-1366x768.png`, `usuarios-auditoria-spec07-1366x768.png`.

---

## 11. Comparação Pré × Pós-Execução (`PRES-07-01`)

| Entidade / Registro | Linha de Base Oficial Pré-SPEC-07 | Pós-Limpeza (A1) e Pós-Testes Finais | Preservação |
|---|---|---|---|
| `auth.users` / `public.usuarios` | `3` (`Paulo Tillmann` ATIVO, `Rogerio` BLOQUEADO, `Kelly Tillmann` PENDENTE) | `3` (exatamente os mesmos UUIDs e status) | **100%** |
| `public.perfis` | `1` (`Administrador` protegido, `is_admin = true`) | `1` (`Administrador` protegido) | **100%** |
| `public.pastos` | `1` (`9dc9f008-2782-4080-9667-be939a2623f0` · `PASTO NELORES VACAS` / `FAZENDA BOA VISTA`) | `1` (`9dc9f008-...`, `ativo = true`) | **100%** |
| `public.racas` / `vacinas` | `2` (`ANGUS` `107b5d7d-...`, `NELORE` `67d2fe01-...`) / `1` (`FEBRE AFTOSE AMARELA` `e3520e1e-...`) | `2` / `1` (mesmos UUIDs e nomes) | **100%** |
| `public.animais` (`6` oficiais) | `#94009FFE` (SOLTEIRO M), `#46472CDF` (MATRIZ 966), `#0A3391E0` (SOLTEIRO M mãe 966), `#D0038D1E` (MATRIZ 965), `#7616C0E7` (SOLTEIRO F desmamada mãe 966), `#1AB4A02D` (BEZERRO_AO_PE F mãe 965) | Exatamente os mesmos `6` UUIDs, categorias, raças, pasto `9dc9f008-...` e `mae_id`s | **100%** |
| `public.partos` / `crias_parto` | `2` (`#7992068A` `2026-12-14`, `#073732D1` `2026-12-15`) / `2` | `2` / `2` (mesmos UUIDs) | **100%** |
| `public.desmames` | `1` (`09ff44db-69f9-4c6f-b1da-e4856dac4a1d`, `#7616C0E7`, `2026-12-15`) | `1` (`09ff44db-...` intacto) | **100%** |
| `public.movimentacoes` | `0` *(tabela criada na SPEC-07)* | `0` movimentações oficiais | **100%** |
| **`public.contador_matriz`** | **`GLOBAL = 966`** (`2026-12-14 21:24:04.650976+00`, próximo `967`) | **`GLOBAL = 966`** (`2026-12-14 21:24:04.650976+00`, próximo `967`) | **100%** |
| `public.auditoria_acesso` | `25` linha de base anterior + `2` edições `EDICAO_PASTO` do proprietário às `21:29 UTC` (`4220a666-...`, `ccbd6c28-...`) | **`27`** (`25` anteriores intactos até `816c72d2-...` + `2` `EDICAO_PASTO` legítimos preservados pela Opção A1) | **100%** |

---

## 12. Pendências, Riscos e Limitações

- **Pendências pré-produção mantidas (não bloqueiam desenvolvimento):** `PEND-00-04` (`NEXT_PUBLIC_SITE_URL` / `Site URL`), mitigação do endpoint nativo `/auth/v1/recover` (*Send Email Auth Hook* compatível com Free Plan), `auth_leaked_password_protection` (exclusivo Pro+ ou mitigação compensatória) e `public.rls_auto_enable()` (2 `WARN` da plataforma). `PEND-01-01` mantida **RESOLVIDA**.
- **Limitações intencionais de escopo (SPEC-07):**
  - Registros em `public.movimentacoes` são *append-only* (sem exclusão física ou edição retroativa via API).
  - Data da movimentação restrita à data atual (`America/Sao_Paulo`) sem lançamentos retroativos ou movimentação em lote arbitrário.
  - Histórico detalhado de vacinação e consultas analíticas consolidadas pertencem exclusivamente às **SPECs 08 e 09** (não autorizadas).

---

## 13. Estratégia Segura e Checklist Numerado para Homologação Manual do Proprietário

> **Estratégia segura para o cenário atual de 1 pasto oficial (`PASTO NELORES VACAS`):**  
> Como a linha de base oficial possui apenas `1` pasto cadastrado e `6` animais oficiais, para validar transferências reais sem alterar os `6` animais oficiais sem decisão expressa:  
> 1. Acesse `/pastos` com sua conta oficial `Paulo Tillmann` e **cadastre os novos pastos reais desejados** (ex.: `PASTO FAZ. ESPERANÇA` / `FAZENDA ESPERANÇA` e `PASTO FAZ. ARAGUARI` / `FAZENDA ARAGUARI`).  
> 2. Caso queira realizar uma transferência apenas para homologação sem movimentar o rebanho oficial definitivo, **cadastre em `/animais` ou `/matrizes` um animal/matriz específico de homologação** (e optionalmente uma cria de teste em `/nascimentos`) no pasto inicial antes de testar `/movimentacoes` — ou, caso deseje mover os animais reais da fazenda (como a `Matriz nº 965` com sua cria `#1AB4A02D`), execute ciente de que a mudança de pasto e o histórico ficarão registrados oficialmente no banco.

### Checklist de Homologação Manual

1. [ ] Acessar `/` com a conta `Paulo Tillmann` e confirmar a identificação da fase **`SPEC-07`**, as **9 opções em linha única no menu superior** e os **5 módulos de rebanho** (incluindo **Movimentação entre Pastos**).
2. [ ] Acessar `/movimentacoes` ainda com 1 pasto oficial, clicar em `Transferir` na `Matriz nº 965` e confirmar a exibição da cria acompanhante `#1AB4A02D` e do aviso amigável informando a necessidade de um segundo pasto ativo em **Pastos**.
3. [ ] Acessar `/pastos`, cadastrar os novos pastos ativos necessários para o manejo real (ex.: `PASTO FAZ. ESPERANÇA` e `PASTO FAZ. ARAGUARI`) e retornar a `/movimentacoes`.
4. [ ] Confirmar na listagem de `/movimentacoes` que o bezerro ao pé (`BEZERRO_AO_PE`) exibe o bloqueio **`Move com a mãe`** em vez do botão `Transferir`.
5. [ ] Executar transferência de uma **matriz com cria ao pé** (real oficial ou de teste), confirmando que o modal exibe a matriz, a origem atual, a data atual e a lista automática das crias acompanhantes antes da confirmação.
6. [ ] Após confirmar, verificar na aba **Histórico de movimentações**, no drawer da operação e após **recarregar a página** que foram gravados registros individuais para a mãe e para a(s) cria(s) sob o mesmo `operacao_id`, e que ambos passaram a constar no pasto de destino (também visível em `/animais`).
7. [ ] Executar transferência de um **animal solteiro** (ex.: solteiro desmamado ou de teste), confirmando movimentação unitária sem alterar o pasto da mãe ou de irmãs.
8. [ ] Validar que **`public.contador_matriz` (`966` / próximo `967`)** e os UUIDs/categorias dos animais permaneceram intactos, e acessar `/usuarios` → **Auditoria de Acesso** para confirmar a gravação do evento **`REGISTRO_MOVIMENTACAO`**.
