# GER — SPEC-05 — Relatório de Investigação da Divergência na Contagem Histórica de Crias (`GER-SPEC05-DIV-01`)

**Data:** 15/12/2026  
**Identificador da Ocorrência:** `GER-SPEC05-DIV-01`  
**Módulo Avaliado:** **SPEC-05 — Nascimento e Bezerro ao Pé** (`/nascimentos`)  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Design System & Plataforma:** **Brasa Design System** · Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`)  
**Status da SPEC-05:** **INVESTIGAÇÃO E EVENTUAL CORREÇÃO CONCLUÍDAS — AGUARDANDO REVALIDAÇÃO MANUAL DO PROPRIETÁRIO**  
**Status da SPEC-06:** **NÃO AUTORIZADA**

---

## 1. Resumo Executivo

Durante a homologação manual da **SPEC-05 — Nascimento e Bezerro ao Pé** em `15/12/2026`, foi levantada a ocorrência `GER-SPEC05-DIV-01` pelo fato de a **Matriz nº `966`** (`#46472CDF`) apresentar `Crias ao pé atuais = 1` e `Total histórico = 2` na aba **Status das matrizes** de `/nascimentos`, embora houvesse apenas `1` parto registrado e `1` bezerro ao pé listado nas duas primeiras abas do módulo.

A investigação direta em modo somente leitura no banco PostgreSQL de produção/desenvolvimento (`fkyfeattdaixdwizigbg`), aliada à inspeção completa das RPCs, triggers e interface React, comprovou de forma objetiva e reproduzível:

1. **Não há defeito de banco de dados, JOIN, trigger, RPC nem interface.** Nenhuma alteração de código, UI ou migration corretiva foi necessária.
2. **A contagem `Total histórico = 2` da Matriz nº `966` está 100% correta** segundo os dados reais e a regra normativa (`RN02`). A Matriz nº `966` (`46472cdf-6cff-4fb5-893a-6fde3bfa00ee`) possui efetivamente **duas crias distintas, legítimas e oficiais** vinculadas via `mae_id`:
   - **Cria 1 (`#0A3391E0`):** macho, categoria **`SOLTEIRO`**, origem **`LEGADO`**, raça `NELORE`, nascimento `30/11`, cadastrado pelo próprio administrador (`Paulo Tillmann`) em `14/12/2026 16:01:53 BRT` (`2026-12-14 19:01:53.287896+00`) durante a homologação manual da **SPEC-03**, quando `#46472CDF` ainda era fêmea solteira. Por estar na categoria `SOLTEIRO` (não `BEZERRO_AO_PE`) e ser `LEGADO`, ela aparece em `/animais`, **não** aparece nas abas `Partos registrados` nem `Bezerros ao pé` de `/nascimentos`, mas compõe legitimamente `total_crias_count = 2`.
   - **Cria 2 (`#7616C0E7`):** fêmea, categoria **`BEZERRO_AO_PE`**, origem **`NASCIMENTO`**, raça `NELORE`, nascimento `14/12`, criada em `14/12/2026 18:24:04 BRT` (`2026-12-14 21:24:04.650976+00`) no parto `#7992068A` que promoveu `#46472CDF` para **Matriz nº `966`**.
3. **Todos os 13 testes SQL isolados em `BEGIN ... ROLLBACK` (contagem histórica `CT-HIST-01`..`07` e regressão `SPECs 00–05`), `pnpm typecheck`, `pnpm lint`, `pnpm build`, varredura de segredos e a validação E2E/visual nas 5 resoluções desktop oficiais (`docs/evidencias-spec05-correcao/`) passaram com 0 erros e 100% dos dados oficiais e do contador `966` preservados.**

---

## 2. Descrição da Divergência (`GER-SPEC05-DIV-01`)

Na tela `/nascimentos`, aba **Status das matrizes**, foram observados os valores abaixo:

| Informação | Matriz 965 (`#D0038D1E`) | Matriz 966 (`#46472CDF`) |
|---|---:|---:|
| Crias ao pé atuais | 1 | 1 |
| Total histórico | 1 | 2 |
| Partos exibidos | 1 | 1 |
| Crias exibidas na aba Bezerros ao pé | 1 | 1 |

O questionamento originou-se da aparente diferença entre `Total histórico = 2` na Matriz `966` e a presença de apenas `1` parto (`#7992068A`) e `1` bezerro ao pé (`#7616C0E7`) nas abas do módulo `/nascimentos`.

---

## 3. Resultados da Homologação Manual Registrados pelo Proprietário (14–15/12/2026)

| Seção / Item | Fluxo Validado pelo Proprietário | Classificação Oficial | Evidência / Observação |
|---|---|---|---|
| **3.1** | Acesso ao módulo `/nascimentos` e exibição das 3 abas (`Partos registrados`, `Bezerros ao pé`, `Status das matrizes`) | **PASS** | Carregamento correto confirmado no navegador. |
| **3.2** | Nascimento de cria da matriz existente `965` (`#D0038D1E`, parto `#073732D1` em `15/12/2026`, cria `#1AB4A02D` Fêmea ANGUS, `BEZERRO_AO_PE`, pasto herdado) | **PASS** | Matriz mantida e persistência confirmada pelo proprietário. |
| **3.3** | Promoção automática de fêmea solteira `#46472CDF` em `14/12/2026` às `18h24` para Matriz nº `966` (parto `#7992068A`, cria `#7616C0E7` Fêmea NELORE, pasto herdado, contador `966`) | **PASS** | UUID original `#46472CDF` preservado; contador `966` exibido. |
| **3.4** | Identificação das duas crias ao pé vinculadas às respectivas mães | **PASS** | Ambas exibidas em `Bezerros ao pé` com ID individual. |
| **3.5** | Ficha individual da cria `#7616C0E7` (UUID, referência materna, raça, data, pasto herdado, sem nº de matriz) | **PASS** | Verificada no painel lateral. |
| **3.6** | Status das matrizes (`965` e `966` como `COM BEZERRO AO PÉ`, `1` cria ao pé atual, divergência aparente em `TOTAL HISTÓRICO = 2`) | **PASS PARCIAL** | Submetido à investigação `GER-SPEC05-DIV-01`. |
| **3.7** | Bloqueio de nascimento duplicado na mesma data (`14/12/2026`) para a Matriz `966` | **PASS** | Mensagem clara exibida e operação impedida. |
| **3.8** | Bloqueio de seleção de datas futuras no calendário (`> 15/12/2026`) | **PASS NA INTERFACE** | Restrições de banco mantidas sob respaldo automatizado/SQL. |
| **3.9** | Auditoria (`REGISTRO_NASCIMENTO`, `PROMOCAO_MATRIZ`, `CRIACAO_ANIMAL` em `14/12` e `15/12`) | **PASS** | Preservação histórica completa de `#46472CDF` até promoção para `966`. |

---

## 4. Evidências Anteriores à Intervenção (Linha de Base Oficial — 15/12/2026)

Fotografia lógica capturada no projeto `fkyfeattdaixdwizigbg` antes de qualquer teste adicional:

- **`public.usuarios` (`3`):** `Paulo Tillmann` (`ATIVO`, Admin `b9f45f53-...`), `Rogerio` (`BLOQUEADO`, Admin `b222eae2-...`), `Kelly Tillmann` (`PENDENTE`, `897e492d-...`).
- **`public.perfis` (`1`):** `Administrador` (`05370437-...`, `is_admin = true`, `protegido = true`).
- **`public.pastos` (`1`):** `PASTO NELORES VACAS` / `FAZENDA BOA VISTA` (`9dc9f008-2782-4080-9667-be939a2623f0`, `ativo = true`).
- **`public.racas` (`2`):** `ANGUS` (`107b5d7d-...`) e `NELORE` (`67d2fe01-...`).
- **`public.vacinas` (`1`):** `FEBRE AFTOSE AMARELA` (`e3520e1e-...`).
- **`public.animais` (`6` registros oficiais):**
  1. `#94009FFE` (`94009ffe-3917-4add-993f-23c414965e33`, `M`, `SOLTEIRO`, `LEGADO`, `ANGUS`, `12/12`, `mae_id = NULL`, criado em `2026-12-14 18:57:28.784367+00`)
  2. **`#46472CDF` — Matriz `966`** (`46472cdf-6cff-4fb5-893a-6fde3bfa00ee`, `F`, `MATRIZ`, `LEGADO`, `NELORE`, `29/02`, `numero_matriz = 966`, `12/2026`, `mae_id = NULL`, criado em `2026-12-14 18:59:26.790314+00`, promovido em `2026-12-14 21:24:04.650976+00`)
  3. **`#0A3391E0`** (`0a3391e0-5e3f-4433-9b80-0908bc98e5a2`, `M`, `SOLTEIRO`, `LEGADO`, `NELORE`, `30/11`, **`mae_id = 46472cdf-6cff-4fb5-893a-6fde3bfa00ee`**, criado em `2026-12-14 19:01:53.287896+00`)
  4. **`#D0038D1E` — Matriz `965`** (`d0038d1e-afc5-4cb7-afc5-3f4d1090e3b4`, `F`, `MATRIZ`, `LEGADO`, `ANGUS`, `10/12`, `numero_matriz = 965`, `05/2000`, `mae_id = NULL`, criado em `2026-12-14 19:46:00.063621+00`)
  5. **`#7616C0E7`** (`7616c0e7-bfc5-4398-9f7c-f8688a53f3e0`, `F`, `BEZERRO_AO_PE`, `NASCIMENTO`, `NELORE`, `14/12`, **`mae_id = 46472cdf-6cff-4fb5-893a-6fde3bfa00ee`**, criado em `2026-12-14 21:24:04.650976+00`)
  6. **`#1AB4A02D`** (`1ab4a02d-ef07-45ab-8982-ffe364f85cf4`, `F`, `BEZERRO_AO_PE`, `NASCIMENTO`, `ANGUS`, `15/12`, **`mae_id = d0038d1e-afc5-4cb7-afc5-3f4d1090e3b4`**, criado em `2026-12-15 11:59:16.80797+00`)
- **`public.partos` (`2`):** `#7992068A` (Matriz `966`, `2026-12-14`, `promoveu_mae = true`, `numero_matriz_atribuido = 966`) e `#073732D1` (Matriz `965`, `2026-12-15`, `promoveu_mae = false`).
- **`public.crias_parto` (`2`):** `(#7992068A, #7616C0E7)` e `(#073732D1, #1AB4A02D)`.
- **`public.contador_matriz` (`1`):** `chave = 'GLOBAL'`, `ultimo_numero = 966`, `updated_by = b9f45f53-...`, `updated_at = 2026-12-14 21:24:04.650976+00`.
- **`public.auditoria_acesso` (`24` registros oficiais):** `19` pré-SPEC-05 + `3` da operação `14/12 21:24:04Z` (`PROMOCAO_MATRIZ`, `CRIACAO_ANIMAL` `#7616C0E7`, `REGISTRO_NASCIMENTO` `#7992068A`) + `2` da operação `15/12 11:59:16Z` (`CRIACAO_ANIMAL` `#1AB4A02D`, `REGISTRO_NASCIMENTO` `#073732D1`).

---

## 5. Consultas Utilizadas na Investigação (Somente Leitura)

1. **Inspeção integral de `public.animais`, raças, pastos e vínculos maternos:**
   ```sql
   SELECT a.id, '#' || upper(left(a.id::text, 8)) AS codigo_curto, a.sexo, a.categoria,
          a.origem_cadastro, r.nome AS raca_nome, p.nome AS pasto_nome,
          a.dia_nascimento, a.mes_nascimento, a.mae_id, a.numero_matriz,
          a.mes_matriz, a.ano_matriz, a.created_by, a.created_at, a.updated_at
   FROM public.animais a
   LEFT JOIN public.racas r ON r.id = a.raca_id
   LEFT JOIN public.pastos p ON p.id = a.pasto_id
   ORDER BY a.created_at ASC, a.id ASC;
   ```
2. **Reconciliação entre `public.partos`, `public.crias_parto`, `public.contador_matriz` e lógica da RPC `private.listar_status_ao_pe_matrizes()`:**
   ```sql
   SELECT
     m.id AS matriz_id,
     m.numero_matriz,
     '#' || upper(left(m.id::text, 8)) AS codigo_curto,
     count(c.id) FILTER (WHERE c.categoria = 'BEZERRO_AO_PE')::integer AS crias_ao_pe_count,
     (count(c.id) FILTER (WHERE c.categoria = 'BEZERRO_AO_PE') > 0) AS com_bezerro_ao_pe,
     count(c.id)::integer AS total_crias_count,
     (SELECT count(*)::integer FROM public.partos pt WHERE pt.mae_id = m.id) AS total_partos_count,
     (SELECT count(*)::integer FROM public.crias_parto cp JOIN public.partos pt ON pt.id = cp.parto_id WHERE pt.mae_id = m.id) AS total_crias_parto_count
   FROM public.animais m
   LEFT JOIN public.animais c ON c.mae_id = m.id
   WHERE m.categoria = 'MATRIZ'
   GROUP BY m.id, m.numero_matriz;
   ```
3. **Inspeção integral da trilha `public.auditoria_acesso`:**
   ```sql
   SELECT a.id, a.created_at, a.evento, a.ator_id, u.nome AS ator_nome,
          a.ator_origem, a.alvo_usuario_id, a.detalhes
   FROM public.auditoria_acesso a
   LEFT JOIN public.usuarios u ON u.id = a.ator_id
   ORDER BY a.created_at ASC, a.id ASC;
   ```
4. **Inspeção das definições reais das rotinas e objetos no código e no catálogo `pg_proc`:**
   - [`supabase/migrations/20261214200147_spec05_nascimento_bezerro_ao_pe.sql`](./supabase/migrations/20261214200147_spec05_nascimento_bezerro_ao_pe.sql) (`private.listar_maes_seletor_nascimentos`, `private.listar_status_ao_pe_matrizes`, `private.registrar_nascimento`, `private.prepare_animal`, `private.audit_animal`)
   - [`supabase/migrations/20261214191416_spec04_matrizes_numeracao.sql`](./supabase/migrations/20261214191416_spec04_matrizes_numeracao.sql) (`private.promover_femea_para_matriz`, `private.alocar_proximo_numero_matriz`)
   - [`src/app/nascimentos/NascimentosClient.tsx`](./src/app/nascimentos/NascimentosClient.tsx), [`src/app/nascimentos/page.tsx`](./src/app/nascimentos/page.tsx), [`src/app/matrizes/MatrizesClient.tsx`](./src/app/matrizes/MatrizesClient.tsx)

---

## 6. Causa Raiz Comprovada (Avaliação das 12 Hipóteses da Seção 5)

| # | Hipótese Investigada | Resultado | Prova Objetiva |
|---|---|---|---|
| **1** | Quantidade real de animais vinculados à Matriz `966` (`mae_id`) | **Confirmada = 2** | `public.animais` possui `#0A3391E0` e `#7616C0E7` com `mae_id = 46472cdf-6cff-4fb5-893a-6fde3bfa00ee`. |
| **2** | Quantidade de partos registrados para a Matriz `966` | **Confirmada = 1** | `public.partos` possui apenas `#7992068A` (`2026-12-14`) para `mae_id = 46472cdf-...`. |
| **3** | Quantidade de crias associadas aos partos registrados | **Confirmada = 1** | `public.crias_parto` possui apenas `(#7992068A, #7616C0E7)`. |
| **4** | Existência de cria histórica/legada legítima | **CAUSA RAIZ COMPROVADA** | `#0A3391E0` (macho `SOLTEIRO`, origem `LEGADO`, nasc. `30/11`) cadastrado pelo proprietário em `14/12/2026 16:01:53 BRT` na homologação da **SPEC-03** (Auditoria `f02e1dd1-359c-460e-aee3-35e15c46e40c`), antes de `#46472CDF` ser promovida a Matriz `966`. |
| **5** | Registros temporários residuais de testes automatizados | **Descartada** | Todas as linhas em `animais`, `partos`, `crias_parto` e `auditoria_acesso` pertencem exclusivamente a `Paulo Tillmann` (`b9f45f53-...`). Zero resíduo de teste. |
| **6** | Multiplicação de registros por `JOIN`s SQL | **Descartada** | `private.listar_maes_seletor_nascimentos()` agrega apenas `public.animais c WHERE c.mae_id IS NOT NULL GROUP BY c.mae_id` e faz `LEFT JOIN` com chave única `m.id`; não há junção com `partos` ou `crias_parto`. |
| **7** | Dupla contagem entre `animais` e `crias_parto` | **Descartada** | `crias_parto` sequer é consultada pela CTE `contagens` de `listar_maes_seletor_nascimentos()` nem por `listar_status_ao_pe_matrizes()`. |
| **8** | Contagem indevida do evento `PROMOCAO_MATRIZ` como cria | **Descartada** | `auditoria_acesso` não entra em nenhuma query de contagem; `Matriz 966` (`#46472CDF`) tem `mae_id = NULL` e não conta para si. |
| **9** | Erro na agregação da RPC de status | **Descartada** | `count(*) filter (where c.categoria = 'BEZERRO_AO_PE')` = `1` e `count(*)` = `2` refletem fielmente as 2 linhas de `public.animais`. |
| **10** | Inconsistência entre resultado da RPC e valor na UI | **Descartada** | [`NascimentosClient.tsx#L1430-L1435`](./src/app/nascimentos/NascimentosClient.tsx#L1430-L1435) renderiza diretamente `{m.crias_ao_pe_count}` (`1`) e `{m.total_crias_count}` (`2`). |
| **11** | Interferência de cache ou estado desatualizado | **Descartada** | `export const dynamic = 'force-dynamic'` e recarregamento real no navegador (`next start`) exibiram exatamente `1` e `2`. |
| **12** | Conformidade da definição de `TOTAL HISTÓRICO` com a SPEC | **Conforme** | Pelas regras `RN02` / `GER_MODELO_DE_DADOS.md` (*"Mãe 1:N crias; vínculo materno preservado durante toda a vida"*), tanto uma cria legada já `SOLTEIRO` (`#0A3391E0`) quanto uma cria nova `BEZERRO_AO_PE` (`#7616C0E7`) integram o total histórico de crias vinculadas à mãe. |

---

## 7. Quantidade Real de Crias por Matriz

| Matriz | UUID / Código Curto | Crias ao Pé Atuais (`BEZERRO_AO_PE`) | Demais Crias Históricas (`SOLTEIRO`) | Total Histórico (`total_crias_count`) | Detalhamento das Crias Reais no Banco |
|---|---|---:|---:|---:|---|
| **Matriz nº `965`** | `#D0038D1E` (`d0038d1e-...`) | **1** | **0** | **1** | 1. `#1AB4A02D` — Fêmea · `BEZERRO_AO_PE` · `NASCIMENTO` · `ANGUS` · `15/12` (Parto `#073732D1`) |
| **Matriz nº `966`** | `#46472CDF` (`46472cdf-...`) | **1** | **1** | **2** | 1. `#0A3391E0` — Macho · `SOLTEIRO` · `LEGADO` · `NELORE` · `30/11` *(cadastrado em 14/12/2026 16:01:53 BRT na SPEC-03)*<br>2. `#7616C0E7` — Fêmea · `BEZERRO_AO_PE` · `NASCIMENTO` · `NELORE` · `14/12` (Parto `#7992068A`) |

---

## 8. Correção Implementada, Arquivos Modificados e Migrations

- **Correção no código, SQL ou interface:** **NENHUMA (não necessária e expressamente vedada pela Seção 6)**, pois a causa raiz comprovou que a contagem `Total histórico = 2` corresponde exatamente às 2 crias oficiais reais vinculadas à Matriz `966` (`#0A3391E0` e `#7616C0E7`) e à regra `RN02`. Nenhuma exclusão ou edição foi aplicada sobre `#0A3391E0` ou qualquer registro oficial.
- **Migrations aplicadas nesta etapa:** **Nenhuma nova migration criada**; mantidas **`10/10` migrations sincronizadas** entre [`supabase/migrations/`](./supabase/migrations/) e o projeto remoto `fkyfeattdaixdwizigbg`.
- **Nota de rastreabilidade pós-entrega SPEC-05 (ícone visual solicitado anteriormente pelo proprietário):** O componente [`src/components/icons/CalfIcon.tsx`](./src/components/icons/CalfIcon.tsx) e sua integração em [`AppShell.tsx`](./src/components/shell/AppShell.tsx), [`src/app/page.tsx`](./src/app/page.tsx) e [`NascimentosClient.tsx`](./src/app/nascimentos/NascimentosClient.tsx) foram agora integralmente compilados e verificados também em `pnpm build` e nas 5 resoluções no navegador durante esta revalidação.
- **Arquivos criados/atualizados nesta investigação (exclusivamente documentação e evidências visuais):**
  - Criado: [`GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md`](./GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md) *(este documento)*
  - Criada pasta de evidências: [`docs/evidencias-spec05-correcao/`](./docs/evidencias-spec05-correcao/) (`9` capturas PNG)
  - Atualizados: [`GER_SPEC_05_RELATORIO_TESTES.md`](./GER_SPEC_05_RELATORIO_TESTES.md), [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md), [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md), [`docs/GER_ARQUITETURA_E_MODELO_DADOS.md`](./docs/GER_ARQUITETURA_E_MODELO_DADOS.md), [`README.md`](./README.md)
  - **Preservado intacto:** [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md).

---

## 9. Matriz Completa de Testes Executados (`15/12/2026`) e Comparação Histórica

Os testes abaixo foram executados **efetivamente em `15/12/2026`** usando subtransações PostgreSQL com **`ROLLBACK` integral automático** (sem alterar dados oficiais nem avançar o contador `966` fora da subtransação), compilação Next.js e navegador real em modo somente leitura:

| ID | Origem | Cenário Verificado (Seção 8) | Resultado (`15/12/2026`) | Evidência Direta Observada |
|---|---|---|---|---|
| `CT-HIST-01` | SQL Rollback | Matriz sem crias (nº `50` temp) | **PASS** | `crias_ao_pe = 0`, `total_historico = 0`, `seletor_total = 0` em ambas as RPCs. |
| `CT-HIST-02` | SQL Rollback | Matriz com `1` cria via parto | **PASS** | `crias_ao_pe = 1`, `total_historico = 1`, `seletor_total = 1`; nº `50` mantido. |
| `CT-HIST-03` | SQL Rollback | Matriz com `2` crias legítimas (`1` parto + `1` cria legada ao pé) | **PASS** | `crias_ao_pe = 2`, `total_historico = 2`, `seletor_total = 2`, sem parto extra. |
| `CT-HIST-04` | SQL Rollback | Ausência de dupla contagem (`animais` × `crias_parto`) e solteiro legado | **PASS** | Matriz `50` mantida em `2`; fêmea `S1` com solteiro legado `L1` obteve `crias_ao_pe = 0`, `total_historico = 1`. |
| `CT-HIST-05` | SQL Rollback | Promoção no 1º parto sem cria prévia (`PROMOCAO_MATRIZ` não conta) | **PASS** | `S2` promovida para `967`; `crias_ao_pe = 1`, `total_historico = 1`. |
| `CT-HIST-06` | SQL Rollback | Parto gemelar no 1º parto (`2` crias no mesmo parto) | **PASS** | `S3` promovida uma única vez para `968`; `1` `PROMOCAO_MATRIZ`, `crias_ao_pe = 2`, `total_historico = 2`. |
| `CT-HIST-07` | SQL Rollback | Reprodução do caso Matriz `966` (`1` `SOLTEIRO LEGADO` + `1º parto`) | **PASS** | `S1` promovida para `969`; `crias_ao_pe = 1`, `total_historico = 2`. |
| `VAL-DADOS-965-966` | SQL Read + Browser | Consistência entre banco, RPCs e UI para Matrizes `965` e `966` | **PASS** | `965` (`1/1`) e `966` (`1/2`) idênticos em `animais`, `partos`, `crias_parto`, RPCs e tabela DOM. |
| `REG-S05-PASTO+S02` | SQL Rollback | Herança de pasto inativo + regressão SPEC-02 (pastos homônimos / duplicidade) | **PASS** | Cria herdou pasto inativo `v_pasto_tmp1`; duplicidade normalizada de pasto bloqueada (`23505`). |
| `REG-S05-IDEM+DUP` | SQL Rollback | Idempotência, reuso indevido e parto duplicado na mesma data | **PASS** | Reenvio retornou `idempotente = true`; reuso e duplicidade mesma data retornaram `23505`. |
| `REG-S05-NEG` | SQL Rollback | Data futura, mãe macho, mãe `BEZERRO_AO_PE`, mãe inexistente, raça inativa | **PASS** | Bloqueios `23514`, `P0002` e `22023` confirmados. |
| `REG-S05-ATOM` | SQL Rollback | Falha na 2ª cria reverte parto, 1ª cria, promoção e contador | **PASS** | Erro `23503` preservou `SOLTEIRO` (`numero_matriz IS NULL`), `0` partos e contador `966`. |
| `REG-S03+S04+AUDIT` | SQL Rollback | Data `31/02`, duplicidade de matriz, contador `< 966`, CRUD direto e auditoria | **PASS** | Bloqueios `23514`, `23505` e `42501` em `animais` e `auditoria_acesso` confirmados. |
| `REG-RLS-ROLES` | SQL Rollback + HTTP | `PENDENTE` (`Kelly Tillmann`), `BLOQUEADO` (`Rogerio`), `anon` e `/nascimentos` sem sessão | **PASS** | Zero linhas retornadas no Postgres, RPC `anon` = `42501`, `GET /nascimentos` = `307 -> /login`. |
| `VIS-05-DIV01` | Chrome CDP | Validação visual `Status das matrizes` (5 resoluções), `/animais`, `/matrizes`, `0` console/JS errors | **PASS** | `9` PNGs em `docs/evidencias-spec05-correcao/`, `0` overflow, `7` pills em 1 linha a `1280×720`. |
| `REG-S05-CONC-REEXEC` | Concorrência Real | Reexecução multi-conexão real com promoção simultânea | **BLOCKED** *(por política da Seção 7)* | Proibição expressa de alterar/reduzir `contador_matriz = 966` ou criar registros definitivos não revertíveis (`BLOCKED` na reexecução de `15/12/2026`; respaldado pelo **`PASS` histórico `T05.08` de `14/12/2026`**, já que nenhuma rotina SQL de lock foi alterada). |

**Totalização efetiva desta bateria (`15/12/2026`):** **`15 PASS · 0 FAIL · 1 BLOCKED (restrição de isolamento do contador oficial da Seção 7) · 0 NOT RUN`**.

*(Resultados históricos completos da SPEC-05 permanecem integralmente documentados em [`GER_SPEC_05_RELATORIO_TESTES.md`](./GER_SPEC_05_RELATORIO_TESTES.md): `26/26 PASS` em `14/12/2026`.)*

---

## 10. Compilação, Varredura de Segredos e Advisors (`15/12/2026`)

- **`pnpm typecheck` (`tsc --noEmit`):** **PASS** (`exit 0`).
- **`pnpm lint` (`eslint`):** **PASS** (`exit 0`, `0` warnings).
- **`pnpm build` (`next build`):** **PASS** (`exit 0`, todas as rotas incluindo `ƒ /nascimentos` e `CalfIcon.tsx` compiladas).
- **Varredura de segredos (`src/` e `.next/static/`):** **PASS** (`SUPABASE_SECRET_KEY` confinada a `src/lib/supabase/admin.ts`; única ocorrência de `sb_secret_` em bundle estático corresponde ao helper `a.startsWith("sb_secret_")` do SDK `@supabase/supabase-js`).
- **Migrations (`list_migrations` vs `supabase/migrations/`):** **`10/10` sincronizadas**.
- **Security Advisors (`get_advisors` `security`):** exatamente os mesmos `3` `WARN` pré-existentes da plataforma/plano (`public.rls_auto_enable()` ×2 + `auth_leaked_password_protection`); **`0` alertas nos objetos do GER**.
- **Performance Advisors (`get_advisors` `performance`):** `0` `multiple_permissive_policies`, `0` `unindexed_foreign_keys`, `0` `auth_rls_initplan`; mesmos `2` `INFO unused_index` pré-existentes.

---

## 11. Evidências Visuais (`docs/evidencias-spec05-correcao/`)

`9` capturas PNG geradas em `15/12/2026` via Chrome headless (`next start`, zero erros JS/console, zero overflow horizontal):

- `Status das matrizes` nas **5 resoluções desktop oficiais**:
  - `nascimentos-status-matrizes-1280x720.png` *(7 pills alinhadas em 1 linha com `CalfIcon`; `965` = `1 / 1`; `966` = `1 / 2`)*
  - `nascimentos-status-matrizes-1366x768.png`
  - `nascimentos-status-matrizes-1440x900.png`
  - `nascimentos-status-matrizes-1920x1080.png`
  - `nascimentos-status-matrizes-2560x1440.png`
- Telas complementares (`1366×768`) comprovando a origem real dos números:
  - `nascimentos-partos-1366x768.png` (`2` partos: `#073732D1` da Matriz `965` e `#7992068A` da Matriz `966`)
  - `nascimentos-bezerros-1366x768.png` (`2` bezerros ao pé: `#1AB4A02D` e `#7616C0E7`)
  - **`animais-vinculo-matriz966-1366x768.png`** *(prova visual direta em `/animais` filtrada por `966`: exibe juntos `#7616C0E7` `BEZERRO AO PÉ`, **`#0A3391E0` `SOLTEIRO` com `Ref. materna: Matriz nº 966 · #46472CDF`**, e a própria `Matriz nº 966 (#46472CDF)`)*
  - `matrizes-status-1366x768.png` (contador global exibindo **`966`** e ambas matrizes com badge `Com bezerro ao pé (1)`)

---

## 12. Preservação dos Dados Oficiais e Estado do Contador Global (`15/12/2026`)

| Entidade / Registro | Antes da Investigação | Depois da Investigação | Preservação |
|---|---|---|---|
| `auth.users` / `public.usuarios` | `3` (`Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`) | `3` (mesmos IDs e status) | **100%** |
| `public.perfis` | `1` (`Administrador` protegido) | `1` (`Administrador` protegido) | **100%** |
| `public.pastos` / `racas` / `vacinas` | `1` / `2` (`ANGUS`, `NELORE`) / `1` | `1` / `2` / `1` (mesmos UUIDs) | **100%** |
| `public.animais` | `6` (`#94009FFE`, `#46472CDF`, `#0A3391E0`, `#D0038D1E`, `#7616C0E7`, `#1AB4A02D`) | `6` (mesmos 6 UUIDs, categorias e vínculos) | **100%** |
| `public.partos` / `crias_parto` | `2` (`#7992068A`, `#073732D1`) / `2` | `2` / `2` (mesmos UUIDs) | **100%** |
| **`public.contador_matriz`** | **`GLOBAL`, `ultimo_numero = 966`** (`Paulo Tillmann`, `2026-12-14T21:24:04.650976Z`) | **`GLOBAL`, `ultimo_numero = 966`** (`2026-12-14T21:24:04.650976Z`) | **100%** |
| `public.auditoria_acesso` | `24` eventos oficiais | `24` (exatamente os mesmos 24 UUIDs) | **100%** |

---

## 13. Pendências, Limitações e Observação de Experiência de Uso

- **Pendências pré-produção mantidas:** `PEND-00-04`, mitigação `/auth/v1/recover`, `auth_leaked_password_protection` (Pro+), `public.rls_auto_enable()`. `PEND-01-01` mantida **RESOLVIDA**.
- **Limitação de escopo preservada:** nenhuma funcionalidade da SPEC-06 (`desmames`) foi antecipada.
- **Observação de clareza operacional (informativa, fora de alterações nesta etapa):** a dúvida ocorreu porque `#0A3391E0` é um macho `SOLTEIRO LEGADO` vinculado manualmente à mãe `#46472CDF` na SPEC-03 e, portanto, é visível em `/animais`, enquanto `/nascimentos` exibe em suas abas operacionais apenas `partos` e `BEZERRO_AO_PE`. Futuramente (ex.: na **SPEC-09 — Consultas e Rastreabilidade** ou em melhoria visual expressamente autorizada), um painel/drawer detalhando todas as crias vinculadas por categoria na linha da matriz tornará essa composição imediatamente visível sem sair da aba.

---

## 14. Checklist para Nova Validação Manual pelo Proprietário

- [ ] Acessar `/animais`, pesquisar **`966`** no campo de busca e confirmar os **3 registros oficiais**: `Matriz nº 966 (#46472CDF)`, `#0A3391E0` (`Macho · SOLTEIRO · Ref. materna: Matriz nº 966`) e `#7616C0E7` (`Fêmea · BEZERRO AO PÉ · Ref. materna: Matriz nº 966`).
- [ ] Confirmar que o macho `#0A3391E0` foi cadastrado em `14/12/2026` durante a homologação manual da **SPEC-03** e deve permanecer vinculado à mãe `#46472CDF`, justificando legitimamente `Total histórico = 2` enquanto `Crias ao pé atuais = 1`.
- [ ] Acessar `/nascimentos` → **Status das matrizes** e validar os valores consolidados: Matriz `965` (`1 ao pé` / `1 histórico`) e Matriz `966` (`1 ao pé` / `2 histórico`), bem como o novo ícone de bezerro na aba/botão **Nascimentos**.
- [ ] *(Opcional, se ainda não testado manualmente em `15/12/2026`)* Validar o cadastro de **Cria legada ao pé** caso deseje homologar esse fluxo antes de encerrar a SPEC-05.
- [ ] Confirmar a homologação final da **SPEC-05** e autorizar expressamente o encerramento da **SPEC-05** e o início da **SPEC-06 — Desmame e Gado Solteiro**.
