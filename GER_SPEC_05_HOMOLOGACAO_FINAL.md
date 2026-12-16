# GER — SPEC-05 — Homologação Final e Encerramento

**Data do Encerramento:** 15/12/2026  
**Sistema:** GER — Gestão de Rebanho de Gado  
**Workspace:** `C:\GER`  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Supabase (Auth + PostgreSQL)  
**Design System & Plataforma:** **Brasa Design System** · Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`)

---

## 1. Declaração de Encerramento e Status Consolidado

Em **15/12/2026**, o proprietário do projeto concluiu a **homologação funcional manual** da **SPEC-05 — Nascimento e Bezerro ao Pé**, incluindo a revalidação manual e técnica da ocorrência **`GER-SPEC05-DIV-01`**, autorizando expressamente o encerramento formal da SPEC-05, a atualização da documentação oficial e o início da **SPEC-06 — Desmame e Gado Solteiro**, condicionado à aprovação integral do gate de liberação (`10/10 PASS`).

Status consolidado ao encerrar a etapa:
- **SPEC-00 (Fundação, arquitetura e autenticação):** **IMPLEMENTADA, TESTADA E HOMOLOGADA.**
- **SPEC-01 (Usuários, perfis e permissões):** **IMPLEMENTADA, TESTADA E HOMOLOGADA.**
- **SPEC-02 (Cadastros básicos — Pastos, Raças e Vacinas):** **HOMOLOGADA E FORMALMENTE ENCERRADA.**
- **SPEC-03 (Cadastro e identificação de animais):** **HOMOLOGADA E FORMALMENTE ENCERRADA.**
- **SPEC-04 (Matrizes e numeração sequencial):** **HOMOLOGADA E FORMALMENTE ENCERRADA.**
- **SPEC-05 (Nascimento e bezerro ao pé):** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA.**

---

## 2. Escopo Implementado e Requisitos Atendidos

Todos os requisitos oficiais e critérios `T05.01`..`T05.07` e regras `RN01`, `RN02`, `RN04`, `RN05`, `RN06`, `RN10` de [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) foram implementados sem antecipação de funcionalidades das SPECs `06–09`:

1. **Registro de parto / nascimento com data completa (`/nascimentos` — `ger_registrar_nascimento`):**
   - Cria UUID interno próprio e imutável para cada cria em `public.animais` (`categoria = 'BEZERRO_AO_PE'`, `origem_cadastro = 'NASCIMENTO'`), vincula à mãe (`mae_id`), deriva `dia_nascimento` e `mes_nascimento` de `data_parto` e herda obrigatoriamente `pasto_id = mae.pasto_id` diretamente no PostgreSQL (inclusive quando o pasto da mãe tiver sido inativado posteriormente).
   - **Promoção atômica única no 1º parto (`T05.01`, `T05.03`):** quando a mãe é fêmea `SOLTEIRO`, executa `private.promover_femea_para_matriz(mae_id, mes_parto, ano_parto, 'SPEC05_PRIMEIRO_PARTO')` na mesma transação com lock `FOR UPDATE` em `public.contador_matriz`, atribuindo o próximo número sequencial, preservando UUID/pasto/vínculos da mãe e gravando exatamente `1` evento `PROMOCAO_MATRIZ` mesmo em partos gemelares.
   - **Parto posterior de matriz existente (`T05.02`):** preserva `numero_matriz` e `mes_matriz`/`ano_matriz` da mãe sem alterar o contador global.
   - **Atomicidade integral (`T05.04`) e idempotência (`T05.05`):** erro em qualquer cria reverte parto, crias anteriores, promoção da mãe, `contador_matriz` e auditoria; chave `chave_idempotencia` única com `pg_advisory_xact_lock` impede duplicação por reenvio.
2. **Cadastro inicial de cria legada já ao pé (`ger_cadastrar_cria_legada_ao_pe` — `T05.06`):**
   - Exige matriz existente (`MATRIZ`), herda `pasto_id` da mãe, aceita `dia_nascimento`/`mes_nascimento` ausentes sem fabricar data fictícia nem gerar linha sintética em `public.partos`, e audita `CRIACAO_CRIA_LEGADA`.
3. **Status materno derivado em tempo real (`T05.07`, `RN06`):**
   - Status **Com bezerro ao pé** (`crias_ao_pe_count > 0`) vs **Sem bezerro ao pé** (`crias_ao_pe_count = 0`) derivado exclusivamente de `public.animais` (`categoria = 'BEZERRO_AO_PE'`), e total histórico (`total_crias_count`) contando todas as crias legítimas vinculadas por `mae_id` sem dupla contagem.

---

## 3. Modelo de Dados, Migration, RPCs e Permissões

- **Migration aplicada e sincronizada (`10/10`):** [`supabase/migrations/20261214200147_spec05_nascimento_bezerro_ao_pe.sql`](./supabase/migrations/20261214200147_spec05_nascimento_bezerro_ao_pe.sql) (idêntica entre repositório local e projeto remoto `fkyfeattdaixdwizigbg`).
- **Estruturas criadas/atualizadas:**
  - `public.animais`: coluna `chave_idempotencia uuid null`, índice único parcial `idx_animais_chave_idempotencia_unique` e constraint `animais_bezerro_mae_obrigatoria_check`.
  - `public.partos`: `id`, `mae_id`, `data_parto`, `origem` (`'NASCIMENTO'`), `promoveu_mae`, `numero_matriz_atribuido`, `chave_idempotencia`, `operador_id`, `created_at`, `UNIQUE (mae_id, data_parto)` e índices em todas as FKs (`idx_partos_mae_id`, `idx_partos_operador_id`, `idx_partos_data_parto`).
  - `public.crias_parto`: PK composta `(parto_id, cria_id)` com `cria_id UNIQUE`.
  - `public.telas`: tela `NASCIMENTOS` ativada (`implementada = true`).
  - `public.auditoria_acesso`: eventos `REGISTRO_NASCIMENTO` e `CRIACAO_CRIA_LEGADA` adicionados.
- **Triggers, RPCs e Segurança verificada diretamente no catálogo `pg_proc` (`15/12/2026`):**
  - `anon` e `PUBLIC`: zero privilégios nas tabelas `partos`, `crias_parto` e funções.
  - `authenticated`: `SELECT` exclusivo em `partos` e `crias_parto` via `(select private.usuario_tem_tela('NASCIMENTOS'))`; política única `animais_select_authorized` contemplando `(usuario_tem_tela('NASCIMENTOS') AND categoria = 'BEZERRO_AO_PE')` sem vazar `SOLTEIRO`/`MATRIZ`.
  - Rotinas internas `private.alocar_proximo_numero_matriz()`, `private.promover_femea_para_matriz(...)` e `private.audit_animal()` (`SECURITY DEFINER`, `search_path = ""`): confirmadas com `anon_exec = false` e `auth_exec = false`.
  - Wrappers `SECURITY INVOKER` em `public` (`search_path = ""`): `ger_listar_maes_seletor_nascimentos`, `ger_listar_racas_seletor_nascimentos`, `ger_listar_pastos_seletor_nascimentos`, `ger_listar_status_ao_pe_matrizes`, `ger_registrar_nascimento`, `ger_cadastrar_cria_legada_ao_pe`.

---

## 4. Homologação Manual do Proprietário e Limites Explícitos (14–15/12/2026)

Resultados confirmados manualmente pelo proprietário usando o sistema real no navegador com sua conta oficial de administrador (`Paulo Tillmann`):

| Item | Fluxo Validado Manualmente | Resultado | Evidência Oficial Registrada |
|---|---|---|---|
| **3.1** | Acesso ao módulo `/nascimentos` | **PASS** | Exibição correta das 3 abas: `Partos registrados`, `Bezerros ao pé` e `Status das matrizes`. |
| **3.2** | Nascimento de cria de matriz existente (`965`) | **PASS** | Matriz `965` (`#D0038D1E`), parto `#073732D1` em `15/12/2026`, cria `#1AB4A02D` (Fêmea, `ANGUS`, `BEZERRO_AO_PE`), matriz mantida, pasto herdado e persistência confirmada. |
| **3.3** | Promoção automática de fêmea solteira (`#46472CDF` → `966`) | **PASS** | Realizada em `14/12/2026`: Matriz atribuída `966`, UUID `#46472CDF` preservado, parto `#7992068A`, cria `#7616C0E7` (Fêmea, `NELORE`, `BEZERRO_AO_PE`), pasto herdado e contador global atualizado para `966`. |
| **3.4** | Identificação dos bezerros ao pé | **PASS** | Exibição das 2 bezerras vinculadas às respectivas mães e identificadas individualmente. |
| **3.5** | Fichas individuais | **PASS** | Confirmados UUID permanente, referência materna, categoria, raça, data de nascimento, pasto herdado e ausência de numeração própria de matriz nas crias. |
| **3.6** | Status das matrizes (após revalidação `GER-SPEC05-DIV-01`) | **PASS** | Matriz `965`: `1 ao pé` / `1 total histórico`; Matriz `966`: `1 ao pé` / `2 total histórico`. Contagem validada com os dados oficiais. |
| **3.7** | Bloqueio de nascimento duplicado na mesma data | **PASS** | Nova tentativa para Matriz `966` em `14/12/2026` bloqueada com mensagem clara. |
| **3.8** | Bloqueio de datas futuras na interface | **PASS NA INTERFACE** | Calendário impediu datas posteriores à data atual. |
| **3.9** | Auditoria em `/usuarios` | **PASS** | Confirmados `REGISTRO_NASCIMENTO`, `PROMOCAO_MATRIZ`, `CRIACAO_ANIMAL` e preservação integral da identidade da fêmea `#46472CDF` até promoção para `966`. |

### Limites Explícitos da Homologação Manual
- As validações internas de data/histórico no PostgreSQL, o bloqueio de parto gemelar em duplicidade de promoção (`T05.03`), a reversão atômica em falha intermediária (`T05.04`), a idempotência por chave (`T05.05`), o cadastro de cria legada ao pé (`T05.06`), as restrições de RLS por perfil/status e a concorrência multi-sessão não foram executados manualmente pelo proprietário no navegador, permanecendo **integralmente respaldados pelas baterias automatizadas e SQL descritas abaixo**.

---

## 5. Encerramento da Ocorrência `GER-SPEC05-DIV-01` e Reconciliação Documental

### 5.1 Encerramento de `GER-SPEC05-DIV-01`
- **Classificação Final:** **ENCERRADA — COMPORTAMENTO CORRETO — DEFEITO NÃO CONFIRMADO.**
- **Causa raiz comprovada em modo somente leitura ([`GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md`](./GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md)):** a Matriz nº `966` (`#46472CDF`) possui efetivamente **2 crias oficiais distintas** vinculadas por `mae_id` em `public.animais`:
  1. **Cria 1 (`#0A3391E0`):** Macho · `SOLTEIRO` · `NELORE` · origem `LEGADO` · nascimento `30/11`, cadastrado pelo próprio proprietário em `14/12/2026` na homologação da **SPEC-03** (auditoria `f02e1dd1-359c-460e-aee3-35e15c46e40c`).
  2. **Cria 2 (`#7616C0E7`):** Fêmea · `BEZERRO_AO_PE` · `NELORE` · origem `NASCIMENTO` · nascimento `14/12` (Parto `#7992068A`).
- **Revalidação manual confirmada:** em `15/12/2026`, o proprietário acessou `/animais`, pesquisou por `966` e confirmou os três registros (`Matriz 966`, macho solteiro legado `#0A3391E0` e bezerra ao pé `#7616C0E7`). Nenhuma alteração de código ou lógica histórica foi necessária, preservando integralmente os vínculos maternos.

### 5.2 Tratamento do Teste de Concorrência Bloqueado (`REG-S05-CONC-REEXEC`)
- Na bateria de revalidação de `15/12/2026`, o teste `REG-S05-CONC-REEXEC` foi classificado explicitamente como **`BLOCKED`** (não reclassificado para `PASS`), em estrita observância à proibição da Seção 7 de avançar ou reduzir o contador oficial `966` ou gerar registros definitivos de auditoria fora de transação reversível.
- A garantia técnica de concorrência permanece sustentada pela aprovação histórica **`T05.08 PASS`** executada com múltiplas conexões reais em `14/12/2026` ([`GER_SPEC_05_RELATORIO_TESTES.md`](./GER_SPEC_05_RELATORIO_TESTES.md)): nenhuma função de lock (`private.alocar_proximo_numero_matriz`, `private.promover_femea_para_matriz`, `private.registrar_nascimento`) ou constraint (`idx_animais_numero_matriz_unique`, `idx_partos_mae_data_unique`) sofreu qualquer modificação entre `14/12/2026` e `15/12/2026`, e `pg_proc` confirma `anon_exec = false` / `auth_exec = false`. Não há impedimento ao gate de liberação.

### 5.3 Reconciliação Documental Factual (`CalfIcon.tsx`)
- Verificação direta nos timestamps do workspace (`src/components/icons/CalfIcon.tsx`, `src/components/shell/AppShell.tsx`, `src/app/nascimentos/NascimentosClient.tsx`):
  - O componente `CalfIcon.tsx` foi criado em **`14/12/2026 18:47:59`** (e ajustado em **`15/12/2026 09:21:18`**) em atendimento a solicitação expressa prévia do proprietário (com imagem de referência enviada antes da investigação `GER-SPEC05-DIV-01`) para substituir o ícone do botão `Nascimentos` em `AppShell.tsx`.
  - Durante a investigação `GER-SPEC05-DIV-01` (`15/12/2026` à tarde), **efetivamente não houve qualquer alteração de código, banco ou UI**: a bateria de compilação (`pnpm build`) e as capturas visuais de `15/12/2026` apenas validaram em produção o componente `CalfIcon.tsx` que já existia previamente no workspace antes da abertura da ocorrência.

---

## 6. Consolidação Técnica das Etapas e Evidências

1. **Implantação original da SPEC-05 (`14/12/2026` — [`GER_SPEC_05_RELATORIO_TESTES.md`](./GER_SPEC_05_RELATORIO_TESTES.md)):**
   - **26 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN** (`SEC-05-01`..`05`, `T05.01`..`08`, `VAL-05-01`..`02`, `UI-05-01`, `UI-05-02`, `UI-05-04`, `AUD-05-01`, `VIS-05-01`, `REG-05-01`..`06`).
   - `33` evidências visuais em [`docs/evidencias-spec05/`](./docs/evidencias-spec05/), `10/10` migrations sincronizadas, `pnpm typecheck`/`lint`/`build` aprovados, `0` novos alertas de segurança.
2. **Investigação `GER-SPEC05-DIV-01` (`15/12/2026` — [`GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md`](./GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md)):**
   - **15 PASS · 0 FAIL · 1 BLOCKED · 0 NOT RUN**, sendo `7/7` testes específicos de contagem histórica (`CT-HIST-01`..`07`), `9` capturas visuais nas 5 resoluções desktop em [`docs/evidencias-spec05-correcao/`](./docs/evidencias-spec05-correcao/), `pnpm typecheck`/`lint`/`build` aprovados, varredura de segredos aprovada e `0` novos alertas nos Advisors.

---

## 7. Linha de Base Oficial dos Dados Confirmada Antes da SPEC-06 (`15/12/2026`)

Snapshot confirmado diretamente no projeto `fkyfeattdaixdwizigbg` antes de qualquer intervenção da SPEC-06 (**100% a preservar**):

- **`auth.users` / `public.usuarios` (`3`):** `Paulo Tillmann` (`ATIVO`, Admin, `b9f45f53-a959-4f3e-ab61-46d7e4f53576`), `Rogerio` (`BLOQUEADO`, Admin, `b222eae2-d1e0-49bc-ab07-5fc22c126201`), `Kelly Tillmann` (`PENDENTE`, `897e492d-b9c6-4ad1-8042-3080a677049f`).
- **`public.perfis` (`1`):** `Administrador` (`05370437-e16b-4701-9b33-0b363bcdaa7f`, `is_admin = true`, `protegido = true`).
- **`public.pastos` (`1`):** `PASTO NELORES VACAS` / `FAZENDA BOA VISTA` (`9dc9f008-2782-4080-9667-be939a2623f0`, `ativo = true`).
- **`public.racas` (`2`):** `ANGUS` (`107b5d7d-130d-44db-aea3-143c87f7b3de`) e `NELORE` (`67d2fe01-70cb-4c1b-a7c4-4426cada8938`).
- **`public.vacinas` (`1`):** `FEBRE AFTOSE AMARELA` (`e3520e1e-0300-4cbd-8507-611e84f53cb9`).
- **`public.animais` (`6` registros oficiais):**
  1. `#94009FFE` (`94009ffe-3917-4add-993f-23c414965e33`, `M`, `SOLTEIRO`, `LEGADO`, `ANGUS`, `12/12`, `mae_id = null`)
  2. **`#46472CDF` — Matriz `966`** (`46472cdf-6cff-4fb5-893a-6fde3bfa00ee`, `F`, `MATRIZ`, `LEGADO`, `NELORE`, `29/02`, `numero_matriz = 966`, `12/2026`, `mae_id = null`)
  3. `#0A3391E0` (`0a3391e0-5e3f-4433-9b80-0908bc98e5a2`, `M`, `SOLTEIRO`, `LEGADO`, `NELORE`, `30/11`, `mae_id = #46472CDF`)
  4. **`#D0038D1E` — Matriz `965`** (`d0038d1e-afc5-4cb7-afc5-3f4d1090e3b4`, `F`, `MATRIZ`, `LEGADO`, `ANGUS`, `10/12`, `numero_matriz = 965`, `05/2000`, `mae_id = null`)
  5. `#7616C0E7` (`7616c0e7-bfc5-4398-9f7c-f8688a53f3e0`, `F`, `BEZERRO_AO_PE`, `NASCIMENTO`, `NELORE`, `14/12`, `mae_id = #46472CDF`)
  6. `#1AB4A02D` (`1ab4a02d-ef07-45ab-8982-ffe364f85cf4`, `F`, `BEZERRO_AO_PE`, `NASCIMENTO`, `ANGUS`, `15/12`, `mae_id = #D0038D1E`)
- **`public.partos` (`2`):** `#7992068A` (`7992068a-443d-4271-96d4-eb020c157518`, Matriz `966`, `2026-12-14`, `promoveu_mae = true`, `966`) e `#073732D1` (`073732d1-9f17-482d-857a-7e9916114b9f`, Matriz `965`, `2026-12-15`, `promoveu_mae = false`).
- **`public.crias_parto` (`2`):** `(#7992068A, #7616C0E7)` e `(#073732D1, #1AB4A02D)`.
- **`public.contador_matriz` (`1`):** `chave = 'GLOBAL'`, `ultimo_numero = 966`, `updated_by = b9f45f53-...`, `updated_at = 2026-12-14 21:24:04.650976+00`.
- **`public.auditoria_acesso` (`24` UUIDs oficiais)**.

---

## 8. Pendências Mantidas (Pré-Produção — Não Bloqueantes para SPEC-06)

- **`PEND-00-04`:** alinhamento de `NEXT_PUBLIC_SITE_URL` e `Site URL` ao domínio definitivo de produção.
- **Endpoint nativo `/auth/v1/recover`:** mitigável no plano Free por *Send Email Auth Hook* mediante autorização para alteração global do Supabase Auth.
- **`auth_leaked_password_protection`:** recurso nativo exclusivo Pro+; medidas compensatórias registradas em [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md).
- **`public.rls_auto_enable()`:** mantida inalterada por pertencer à plataforma Supabase (`2` alertas `WARN`).
- **`PEND-01-01`:** mantida **RESOLVIDA**.

---

## 9. Gate de Liberação da SPEC-06 (`10/10 PASS`)

| # | Critério do Gate | Verificação Executada (`15/12/2026`) | Status |
|---|---|---|---|
| **1** | SPECs `00–04` preservadas | Contas (`3`), perfil `Administrador`, catálogos, triggers, RLS e histórico intactos | **PASS** |
| **2** | SPEC-05 formalmente encerrada | Este documento formaliza encerramento com evidências completas | **PASS** |
| **3** | Homologação manual documentada | Itens `3.1`–`3.9` e limites da homologação manual registrados | **PASS** |
| **4** | Ocorrência `GER-SPEC05-DIV-01` encerrada | Causa raiz comprovada (`#0A3391E0` + `#7616C0E7`), revalidada manualmente e encerrada sem defeito | **PASS** |
| **5** | Dados oficiais e contador global preservados | `6` animais, `2` partos, `2` crias_parto e `contador_matriz = 966` (`2026-12-14 21:24:04.650976+00`) confirmados via SQL | **PASS** |
| **6** | Migrations sincronizadas | `10/10` migrations locais idênticas às remotas (`list_migrations`) | **PASS** |
| **7** | Ausência de regressões críticas | Bateria `26/26 PASS` (`14/12`) + `15 PASS` / `0 FAIL` (`15/12`); `REG-S05-CONC-REEXEC` documentado como `BLOCKED` sem perda da evidência histórica `T05.08` | **PASS** |
| **8** | Ausência de novos bloqueios de segurança | `get_advisors` (`0` novos alertas GER); `private.alocar_proximo_numero_matriz` e `private.promover_femea_para_matriz` com `anon_exec=false`, `auth_exec=false` | **PASS** |
| **9** | Auditoria íntegra e documentação atualizada | `24/24` registros oficiais de auditoria preservados e documentação oficial sincronizada | **PASS** |
| **10** | Dependências da SPEC-06 satisfeitas | Tabelas `animais`, `partos`, `crias_parto`, `telas.DESMAMES`, trigger `prepare_animal` e fluxos base prontos | **PASS** |

**Resultado Consolidado do Gate:** **10/10 PASS — LIBERADO PARA EXECUÇÃO DA SPEC-06.**

---

## 10. Parecer Conclusivo

A **SPEC-05 — Nascimento e Bezerro ao Pé** encontra-se **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA**, com a ocorrência `GER-SPEC05-DIV-01` encerrada sem defeito de sistema, reconciliação documental completa, proteção integral dos dados oficiais e aprovação unânime (**10/10 PASS**) no gate de liberação da **SPEC-06 — Desmame e Gado Solteiro**.
