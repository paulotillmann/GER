# GER — SPEC-09 — Homologação Final e Encerramento

**Data:** 18/12/2026  
**Versão Candidata:** `1.0.0-rc.1`  
**Escopo:** **SPEC-09 — Consultas e Rastreabilidade** (`CONSULTAS` → `/consultas`)  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PG `17.12.0.002`)  
**Status da SPEC-09:** **IMPLEMENTADA, CORRIGIDA, TESTADA E FUNCIONALMENTE CONCLUÍDA** *(homologação manual de `18/12/2026` registrada + correção definitiva da ordenação temporal validada por testes unitários, E2E e evidências visuais; conferência visual rápida da correção pelo proprietário/Rogério recomendada na entrega)*

---

## 1. Resumo da Homologação Manual do Proprietário (`18/12/2026`)

Itens confirmados manualmente pelo proprietário como satisfatórios em `18/12/2026`:

- Indicadores consolidados do rebanho (**PASS**).
- Contagens por fazenda, pasto e categoria (**PASS**).
- Filtros individuais e combinados (**PASS**).
- Consultas sem resultados (**PASS**).
- Limpeza dos filtros (**PASS**).
- Pesquisa parcial por identificador (**PASS**).
- Pesquisa por número da matriz (**PASS**).
- Pesquisa por referência materna (**PASS**).
- Ordenações disponíveis (**PASS**).
- Paginação nos dois sentidos, incluindo retorno à primeira página confirmado verbalmente pelo proprietário (**PASS**).
- Rastreabilidade das matrizes `965` e `966` e das crias (**PASS**).
- Navegação entre mãe e cria (**PASS**).
- Histórico de partos e desmames (**PASS**).
- Histórico de movimentações (**PASS**).
- Histórico de vacinações e exibição/ocultação de vacinações retificadas (**PASS**).

**Única inconsistência reportada:** ordenação cronológica da aba **Linha do tempo** no drawer de rastreabilidade:
1. **Matriz `965`:** evento de identificação como matriz (`05/2000`) aparecia antes de eventos de dezembro/2026.
2. **Matriz `966`:** registro inicial legado `29/02 (sem ano)` aparecia entre eventos com datas completas de dezembro/2026.

---

## 2. Causa Raiz e Correção Definitiva Implementada (`1.0.0-rc.1`)

### Causa Raiz Confirmada
Na função local `buildTimeline` em `src/app/consultas/ConsultasClient.tsx`:
1. Para matrizes pré-existentes (`!promoParto`), utilizava-se `sortTs: animal.updated_at` (que avançou para `2026-12-15T22:12:19Z` após a movimentação da Matriz `965`), posicionando a competência `05/2000` acima de dezembro/2026.
2. Para cadastros iniciais legados sem ano, utilizava-se `sortTs: animal.created_at` (`2026-12-14T18:59:26Z`), inserindo `29/02 (sem ano)` entre o desmame (`15/12/2026`) e o parto (`14/12/2026`).

### Solução Implementada (sem alterar dados históricos nem schema do banco)
- **Criado [`src/lib/consultas/timeline.ts`](./src/lib/consultas/timeline.ts):** módulo puro, tipado e testável em unidade, exportando `buildAnimalTimeline(detalhe)` com separação explícita em:
  - **`cronologicos`**: eventos com data `COMPLETA` (`DD/MM/AAAA`) ou competência `MES_ANO` (`MM/AAAA`, sem inventar dia), ordenados do **mais recente para o mais antigo**, respeitando `COMPLETA` antes de `MES_ANO` no mesmo mês/ano, sequência causal na mesma data (`Vacinação 50 → Movimentação 40 → Desmame cria 32 → Desmame próprio 30 → Promoção Matriz 25 → Parto 20 → Matriz legado 15 → Nascimento 10`) e desempate determinístico por `recordedAt` decrescente e `key`.
  - **`legadosSemAno`**: registros iniciais `PARCIAL_SEM_ANO` (ex.: `29/02 (sem ano)`, `10/12 (sem ano)`) e `SEM_DATA`, exibidos separadamente com aviso explícito de que nenhuma data, ano ou idade é inferida.
- **Atualizado [`src/app/consultas/ConsultasClient.tsx`](./src/app/consultas/ConsultasClient.tsx):** consome `buildAnimalTimeline`, renderiza as duas seções distintas preservando integralmente o Brasa Design System e Desktop Only, exibe `Substituída por #XXXXXXXX` em vacinas retificadas e rótulo amigável para origem `LEGADO`/`NASCIMENTO` no bloco de nascimento próprio.
- **Criado [`scripts/test-consultas-timeline.mjs`](./scripts/test-consultas-timeline.mjs):** script permanente `pnpm run test:timeline` (`10/10 PASS`).

---

## 3. Evidências Atualizadas da Correção (`18/12/2026`)

> **Distinção explícita:** os itens abaixo foram validados por **automação** (unitários, SQL rollback, HTTP/RBAC e Chrome CDP). Recomenda-se rápida conferência visual humana da linha do tempo corrigida junto ao proprietário/Rogério na sessão de entrega — sem declarar falsa revalidação manual prévia.

| Verificação | Resultado | Evidência Factual |
|---|---|---|
| `pnpm run test:timeline` (`10` cenários) | **PASS (`10/10`)** | Matrizes `965`/`966`, `#1AB4A02D`, `#7616C0E7`, legado sem eventos, sem data, matriz sem competência, `MES_ANO` vs `COMPLETA`, desempate e multi-ano |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | **PASS** | `exit 0`, `0` warnings, `ƒ /consultas` compilada |
| `SQL-SPEC09-SUITE` (`T09.08` em `BEGIN ... ROLLBACK`) | **PASS** | `SQL_SPEC09_PASS: pA=1, pB=1, movCria=2, criasMae=1, alloc=967` (`contador_matriz = 966` intacto após rollback) |
| `TIMELINE-MATRIZ-965` (Chrome CDP `1366×768`) | **PASS** | `cron = 16/12/2026 → 15/12/2026 → 15/12/2026 → 05/2000 (MES_ANO)`; `legado = 10/12 (sem ano)` · [`consultas-timeline-matriz-965-1366x768.png`](./docs/evidencias-spec09/consultas-timeline-matriz-965-1366x768.png) |
| `TIMELINE-MATRIZ-966` (Chrome CDP `1366×768`) | **PASS** | `cron = 15/12/2026 → 14/12/2026 (Promoção) → 14/12/2026 (Parto)`; `legado = 29/02 (sem ano)` · [`consultas-timeline-matriz-966-1366x768.png`](./docs/evidencias-spec09/consultas-timeline-matriz-966-1366x768.png) |
| `TIMELINE-CRIA-1AB4A02D` (Chrome CDP `1366×768`) | **PASS** | `Vacinação 16/12 → Vacinação 15/12 → Transferência #83F18199 15/12 → Nascimento 15/12`; `legado = 0` · [`consultas-timeline-cria-1ab4a02d-1366x768.png`](./docs/evidencias-spec09/consultas-timeline-cria-1ab4a02d-1366x768.png) |
| `T09.01`..`T09.04`, `SEC-09-01`..`04`, `REG-09-00` | **PASS** | Todos revalidados com usuários temporários isolados (`0` resíduos após limpeza cirúrgica) |
| Auditoria visual `5` resoluções Desktop Only | **PASS** | `1280×720` a `2560×1440` sem overflow horizontal (`consultas-lista-*.png` atualizados) |

---

## 4. Critérios de Aceite da SPEC-09

- `T09.01` (Busca por número materno retorna animais distintos): **PASS**
- `T09.02` (Contagens conferem com banco sem duplicação): **PASS**
- `T09.03` (Histórico completo após promoção e ordenação temporal correta): **PASS**
- `T09.04` (Filtros e paginação corretos no servidor): **PASS**
- `T09.05` (Consulta não permite escrita): **PASS**
- `T09.06` (Usuário sem tela não acessa API): **PASS**
- `T09.07` (Regressão de todas as SPECs): **PASS**
- `T09.08` (Jornada completa validada): **PASS**

## 5. Parecer Conclusivo da SPEC-09

Todos os `8/8` critérios oficiais da SPEC-09 encontram-se atendidos, com a inconsistência temporal corrigida na raiz e comprovada por testes automatizados e evidências visuais. A SPEC-09 é declarada **funcionalmente concluída e encerrada no escopo de desenvolvimento (`1.0.0-rc.1`)**, mantendo a recomendação de conferência visual rápida da linha do tempo corrigida durante a sessão de entrega ao Rogério.
