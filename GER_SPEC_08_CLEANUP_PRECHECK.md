# GER — SPEC-08 — Checkpoint de Segurança Pré-Limpeza (`GER_SPEC_08_CLEANUP_PRECHECK.md`)

**Data/Hora do Checkpoint:** 16/12/2026  
**Sistema:** GER — Gestão de Rebanho de Gado  
**Workspace:** `C:\GER`  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`, status `ACTIVE_HEALTHY`)  
**Migrations Sincronizadas:** `13/13` (`20261211205229` a `20261215223454_spec08_historico_vacinacao.sql`)  
**Manifesto Original Auditado (Preservado Intacto):** [`cleanup_manifest_spec08.json`](file:///C:/Users/Dell/.gemini/antigravity/brain/a343f566-9962-4ab5-9c22-53e34d35f7c7/scratch/cleanup_manifest_spec08.json) · Seção 8 de [`GER_SPEC_08_RELATORIO_TESTES.md`](./GER_SPEC_08_RELATORIO_TESTES.md)

---

## 1. Resumo Executivo do Precheck

Todas as validações pré-exclusão em modo `READ-ONLY` e a simulação relacional em transação com `ROLLBACK` (`DRY_RUN_SPEC08_PASS`, `ERRCODE P0099`) foram **100% aprovadas (`PASS`)**, sem divergências de manifesto, sem vínculos com registros oficiais, sem processos concorrentes em execução e sem gatilhos de auditoria em `DELETE`.

---

## 2. Snapshot Lógico Pré-Limpeza (Quantitativos Reais no PostgreSQL e Auth)

| Tabela / Entidade | Total Pré-Limpeza | Oficial Protegido | Temporário Autorizado (Manifesto) | Cascata Física Esperada | Total Esperado Pós-Limpeza |
|---|---:|---:|---:|---:|---:|
| `public.aplicacoes_vacina` | 14 | 0 | 14 | 0 | **0** |
| `public.movimentacoes` | 9 | 3 *(2 ops)* | 6 | 0 | **3** *(2 ops)* |
| `public.animais` | 9 | 6 | 3 | 0 | **6** |
| `public.pastos` | 5 | 3 | 2 | 0 | **3** |
| `public.racas` | 3 | 2 | 1 | 0 | **2** |
| `public.vacinas` | 3 | 1 | 2 | 0 | **1** |
| `public.auditoria_acesso` | 67 | 31 | 36 | 0 | **31** |
| `public.usuarios` | 11 | 3 | 8 | 0 | **3** |
| `public.perfis` | 3 | 1 | 2 | 0 | **1** |
| `public.perfil_telas` | 4 | 0 | *(via cascata)* | 4 *(ON DELETE CASCADE dos 2 perfis)* | **0** |
| `public.partos` | 2 | 2 | 0 | 0 | **2** |
| `public.crias_parto` | 2 | 2 | 0 | 0 | **2** |
| `public.desmames` | 1 | 1 | 0 | 0 | **1** |
| `public.contador_matriz` | 1 (`966`) | 1 (`966`) | 0 | 0 | **1 (`966`, próx. `967`)** |
| `auth.users` | 11 | 3 | 8 | — | **3** |
| `auth.identities` | 11 | 3 | 8 *(Auth Admin cascade)* | — | **3** |
| `auth.sessions` | 18 | 0 | 18 *(Auth Admin cascade)* | — | **0** |
| `auth.refresh_tokens` | 18 | 0 | 18 *(Auth Admin cascade)* | — | **0** |
| `auth.mfa_factors` / `auth.one_time_tokens` | 0 / 1 *(rogerio)* | 0 / 1 | 0 / 0 | — | **0 / 1** |

### Distinção Explícita: Objetos Catalogados (`74`) × Linhas Físicas Excluídas
- **Objetos catalogados no manifesto original:** **`74`** (`14` `aplicacoes_vacina` + `6` `movimentacoes` + `3` `animais` + `2` `pastos` + `1` `raca` + `2` `vacinas` + `36` `auditoria_acesso` + `8` identidades `usuarios`/`auth.users` + `2` `perfis`).
- **Linhas físicas em `public.*`:** **`78`** (`74` linhas das tabelas catalogadas + **`4`** linhas em `public.perfil_telas` removidas automaticamente por `perfil_telas_perfil_id_fkey ON DELETE CASCADE` ao excluir os 2 perfis temporários).
- **Linhas físicas em `auth.*` (via Auth Admin API `deleteUser()`):** `8` `auth.users` + `8` `auth.identities` + `18` `auth.sessions` + `18` `auth.refresh_tokens` (total `52` registros nos objetos Auth verificados).

---

## 3. Linha de Base Oficial Protegida (UUIDs e Atributos Conferidos em `READ-ONLY`)

1. **Usuários Oficiais (`3`):**
   - `b9f45f53-a959-4f3e-ab61-46d7e4f53576` — `Paulo Tillmann` (`paulogtillmann@gmail.com`) · `ATIVO` · perfil `Administrador` (`05370437-...`) · `trocar_senha_obrigatorio = false`
   - `b222eae2-d1e0-49bc-ab07-5fc22c126201` — `Rogerio` (`rogerio@gmail.com`) · `BLOQUEADO` · perfil `Administrador` (`05370437-...`)
   - `897e492d-b9c6-4ad1-8042-3080a677049f` — `Kelly Tillmann` (`kelly@email.com`) · `PENDENTE` · `perfil_id = null`
2. **Perfil Protegido (`1`):** `05370437-e16b-4701-9b33-0b363bcdaa7f` (`Administrador`, `is_admin = true`, `protegido = true`).
3. **Pastos Oficiais (`3`):**
   - `9dc9f008-2782-4080-9667-be939a2623f0` — `PASTO NELORES VACAS` / `FAZENDA BOA VISTA`
   - `568af89a-5874-405a-8e97-9e26cddc942a` — `PASTO FAZ. ESPERANÇA` / `FAZENDA ESPERANÇA`
   - `0ab6df2e-4520-4d7a-a297-24dcb2449ecc` — `PASTO FAZ. ARAGUARI` / `FAZENDA ARAGUARI`
4. **Raças (`2`) e Vacina Oficial (`1`):** `107b5d7d-130d-44db-aea3-143c87f7b3de` (`ANGUS`), `67d2fe01-70cb-4c1b-a7c4-4426cada8938` (`NELORE`), `e3520e1e-0300-4cbd-8507-611e84f53cb9` (`FEBRE AFTOSE AMARELA`).
5. **Animais Oficiais (`6`):**
   - **Fazenda Boa Vista (`3`):** Matriz `966` (`#46472CDF` / `46472cdf-6cff-4fb5-893a-6fde3bfa00ee`, `MATRIZ`, F, `NELORE`), Fêmea desmamada (`#7616C0E7` / `7616c0e7-bfc5-4398-9f7c-f8688a53f3e0`, `SOLTEIRO`, F, `NELORE`, `mae_id = 46472cdf-...`) e Macho solteiro (`#0A3391E0` / `0a3391e0-5e3f-4433-9b80-0908bc98e5a2`, `SOLTEIRO`, M, `NELORE`, `mae_id = 46472cdf-...`).
   - **Fazenda Esperança (`2`):** Matriz `965` (`#D0038D1E` / `d0038d1e-afc5-4cb7-afc5-3f4d1090e3b4`, `MATRIZ`, F, `ANGUS`) e sua cria ao pé (`#1AB4A02D` / `1ab4a02d-ef07-45ab-8982-ffe364f85cf4`, `BEZERRO_AO_PE`, F, `ANGUS`, `mae_id = d0038d1e-...`).
   - **Fazenda Araguari (`1`):** Macho solteiro (`#94009FFE` / `94009ffe-3917-4add-993f-23c414965e33`, `SOLTEIRO`, M, `ANGUS`).
6. **Partos (`2`), `crias_parto` (`2`), Desmame (`1`) e Movimentações (`2` ops / `3` linhas):**
   - Partos `7992068a-443d-4271-96d4-eb020c157518` e `073732d1-9f17-482d-857a-7e9916114b9f`; Desmame `09ff44db-69f9-4c6f-b1da-e4856dac4a1d`; Operação `#83F18199` (`c922b9b8-...`, `f186412c-...`); Operação `#5A05603C` (`fb9dc8fd-...`).
7. **Contador Global:** `GLOBAL = 966` (`updated_at = 2026-12-14T21:24:04.650976+00:00`, próximo `967`).
8. **Auditoria Oficial (`31`):** `6400e40f-...` até `f86fda2b-...` (`<= 2026-12-15T22:17:40.865429+00:00`).

---

## 4. Relação Exata dos `74` UUIDs Temporários Validados

- **`public.aplicacoes_vacina` (`14`):** `e15c563f-b50a-48ca-8c9a-bb6bd70b9099` *(RETIFICADA)*; `199c7ab8-6f01-4aa7-a0af-68f2b3e1ac19`, `ef5bdab5-87b9-4819-9b92-b522c9679ffc`, `bfb40e70-cdaa-4685-af23-c136ecc4dcb4`, `45b95340-e024-406c-8cb3-3f88187f9a89`, `e11caa3b-d9ff-475a-a5f3-c717cbb73ec6`, `77a793fe-6b4a-460e-80f7-4f0fa425fcac`, `0d301ec6-3ffe-45f7-a5c5-fd814ae74a26`, `ddd5533d-c5b3-4085-af5a-b74a8f86204b`, `5f5ddcf0-24f2-458e-a929-ea14581b7c70`, `c183f772-c5f4-4a7a-a5f1-c40e0ed70bc1`, `f1dcba63-6640-4ba2-b779-1ea9835b374e`, `09cfe4aa-f5fd-4909-8b3d-90fb82eea7a5`, `41873d25-0d3a-46b4-9286-65cc4e421e66`.
- **`public.movimentacoes` (`6`):** `f057b1e8-6826-4db2-b00f-01ef97ce671f`, `1cdf11c9-9dee-497e-a140-c809283c83e7`, `5c6354e5-d3b9-4ad9-b32a-bb950f8c887a`, `3d1c4c41-7ece-4ef4-8fae-1a5dc87c9cc1`, `9c1bf128-66ec-478b-9f81-de215f68466e`, `8a48d0a7-983f-442d-ba2a-4b57ba753c82`.
- **`public.animais` (`3`):** filhos `73276668-f63d-4bb9-8678-45d0f8bb6bfe`, `7667062c-5ea0-4449-900d-eeaa35abea59` e Matriz nº 41 `554465ad-8c74-463e-bb97-61dfc6dd900f`.
- **`public.pastos` (`2`):** `81bfd9f7-e727-43b0-9822-2104442e8308`, `972c6600-2a5f-466b-baa7-dfcbc4ae56c6`.
- **`public.racas` (`1`):** `985b1d28-f762-4c10-91c9-f96313428167`.
- **`public.vacinas` (`2`):** `a8faeb4a-519b-410e-9828-17b0256f6392`, `8da44b05-8e99-4e3f-9b14-454bfd243464`.
- **`public.auditoria_acesso` (`36`):** `4c9ae396-408d-4770-bb21-13784b45cd2f` até `6ab6d69f-22e4-4447-b567-1eaa51c71a2a` *(100% atribuídos a atores/alvos temporários `TMP ... 08` entre `2026-12-16T00:48:19Z` e `02:05:20Z`)*.
- **`public.usuarios` / `auth.users` (`8`):** `929ad52b-ff39-440b-84c0-0b19c2b461a4`, `f12c17b7-6e99-476c-907a-f79ad0913c87`, `74e2817d-86f6-4dab-b4b7-c780b76d9d26`, `20dfd9f3-4e49-4b86-9093-fd67a86b9fcc`, `267911f8-6d29-4dc4-8707-0d24a859f023` *(5 não-admins aprovados por `68c9e532-...`)* + `68c9e532-f57b-4f5c-b094-8cbfb1ea0dda`, `decdf430-e073-4169-b80e-b32de93cc84f`, `bbb526d4-3ac6-4869-8c36-58ff691de582` *(3 admins temporários `tmp.admin.s08.*`)*.
- **`public.perfis` (`2`):** `ea55cda0-5298-4fdd-bc39-09812450cdd9`, `f58ab64e-a6aa-4632-b3ce-28739de6dabc`.

---

## 5. Análise Técnica de Dependências (FKs, Triggers) e Ordem Validada

1. **Trigger `DELETE` em tabelas `public.*`:** nenhum trigger gera novos eventos de auditoria em `DELETE`.
2. **Subordem obrigatória em `aplicacoes_vacina`:** `aplicacoes_vacina_substituida_por_id_fkey` (`ON DELETE RESTRICT`) obriga remover `e15c563f-b50a-48ca-8c9a-bb6bd70b9099` (`RETIFICADA`) **antes** do registro substituto `199c7ab8-6f01-4aa7-a0af-68f2b3e1ac19`.
3. **Subordem obrigatória em `animais`:** `animais_mae_id_fkey` (`ON DELETE RESTRICT`) obriga remover os filhos (`73276668-...`, `7667062c-...`) **antes** da matriz temporária `554465ad-...`.
4. **Subordem obrigatória em `auditoria_acesso` → `usuarios`:** `trg_usuarios_governance` (`private.enforce_usuarios_governance()`) rejeita `DELETE` se houver linhas em `auditoria_acesso` (`ator_id`/`alvo_usuario_id`) ou `usuarios.aprovado_por` apontando para o usuário excluído. Por isso:
   - Os `36` UUIDs de `auditoria_acesso` são removidos **antes** de `public.usuarios`;
   - Os `5` usuários não-admin aprovados por `68c9e532-...` são removidos **antes** dos `3` admins temporários (`68c9e532-...`, `decdf430-...`, `bbb526d4-...`).
5. **Subordem obrigatória `usuarios` → `perfis`:** `trg_perfis_governance` rejeita `DELETE` enquanto existir usuário associado ao perfil; excluindo os `8` usuários antes, os `2` perfis temporários são removidos com cascata automática das `4` linhas temporárias em `public.perfil_telas`.
6. **Subordem obrigatória `public.usuarios` → Supabase Auth Admin API:** `usuarios_id_fkey` (`ON DELETE RESTRICT`) exige que o commit SQL em `public.usuarios` conclua antes das chamadas `adminAuth.auth.admin.deleteUser(uid)` para os `8` UUIDs em `auth.users`.

### Estratégia para Operações Externas ao `ROLLBACK` SQL (Auth Admin API) e Recuperação
- As chamadas `adminAuth.auth.admin.deleteUser(uid)` ocorrem via HTTPS após o `COMMIT` relacional e **não participam da transação SQL**.
- Em caso de falha parcial durante as 8 chamadas sequenciais, o script `cleanup_auth_spec08.mjs` interrompe imediatamente (`process.exit(1)`), grava exatamente quais UUIDs foram excluídos e quais restaram em `cleanup_auth_spec08_result.json`, preservando intactos os 3 usuários oficiais. Como `public.usuarios` já estará livre de referências temporárias, eventuais identidades órfãs remanescentes em `auth.users` não afetam integridade relacional e podem ser reprocessadas com nova chamada idempotente por UUID via Auth Admin API.

---

## 6. Matriz de Critérios do Checkpoint Pré-Exclusão

| Critério | Verificação | Evidência Real Observada | Classificação |
|---|---|---|---|
| **PC-01** | Projeto e migrations sincronizadas | `fkyfeattdaixdwizigbg` (`ACTIVE_HEALTHY`), `13/13` migrations | **PASS** |
| **PC-02** | Existência e ausência de duplicidade no manifesto | `74/74` UUIDs distintos presentes em `public.*` e `8/8` em `auth.users` | **PASS** |
| **PC-03** | Zero interseção ou referência com dados oficiais | `0` animais/usuários/auditorias/partos/desmames/movimentações/pastos/raças/vacinas/contador oficiais afetados | **PASS** |
| **PC-04** | Ausência de processos concorrentes | `Get-Process node, chrome` retornou zero processos ativos | **PASS** |
| **PC-05** | Dry-run em transação SQL com `ROLLBACK` | Executado bloco completo: `DRY_RUN_SPEC08_PASS` (`ERRCODE P0099`); verificação pós-rollback confirmou `14/9/9/5/3/3/67/11/3/4` preservados | **PASS** |
| **PC-06** | Estratégia Auth Admin API e recuperação documentadas | Sequência após `COMMIT`, validação contra `OFFICIAL_USER_IDS`, log individual e parada fail-closed | **PASS** |

**Resultado Final do Checkpoint:** **`6/6 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`** — **LIBERADA A EXECUÇÃO DA LIMPEZA CIRÚRGICA AUTORIZADA.**
