# GER — SPEC-07 (Evolução v1.1) — Movimentação Visual entre Pastos (Drag and Drop)
## Relatório Consolidado de Implementação, Conformidade Visual, Testes, Desempenho e Segurança

**Data:** 18/12/2026  
**Sistema:** GER — Gestão de Rebanho  
**Workspace:** `C:\GER`  
**Projeto Supabase (Desenvolvimento):** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12`)  
**Stack:** Next.js `16.5.1` (App Router / Turbopack) · React `19.3.1` · TypeScript `5.9.3` · Tailwind CSS `4.3.5` · Supabase (`@supabase/ssr` + `@supabase/supabase-js`)  
**Skill de Design Oficial Utilizada:** **`brasa-design-system`** ([`.agents/skills/brasa-design-system/SKILL.md`](./.agents/skills/brasa-design-system/SKILL.md))  
**Status da Evolução:** **IMPLEMENTADA, AUDITADA E TESTADA EM DESENVOLVIMENTO — DISPONÍVEL PARA HOMOLOGAÇÃO MANUAL DO PROPRIETÁRIO** *(sem publicação em produção)*

---

## 1. Resumo Executivo

Foi implementada a evolução funcional e visual da **SPEC-07 — Movimentação entre Pastos** no módulo `/movimentacoes`, introduzindo a aba **Movimentação visual entre pastos** com arquitetura de duas colunas lado a lado estilo Kanban e funcionalidade **Drag and Drop** bidirecional, preservando integralmente:
- o formulário tradicional (**Nova movimentação**), a listagem **Animais e localização atual** e o **Histórico de movimentações** já homologados;
- todas as regras de negócio, permissões, políticas RLS, trilha de auditoria e a RPC atômica `public.ger_registrar_movimentacao` existentes (zero alterações estruturais no banco de dados e zero duplicação de regras);
- rigorosa aderência à skill oficial **Brasa Design System** (paleta 60/30/10 Areia Fina / Verde Pinho / Abóbora Viva, tipografia Politicômetro de 4 papéis com `tabular-nums`, geometria Tendra e alta densidade visual nos cartões compactos de `47px`).

Principais marcos validados com evidências reais:
- **Qualidade de código e compilação:** `pnpm typecheck` (`exit 0`), `pnpm lint` (`exit 0`, `0` warnings), `pnpm build` (`exit 0`, compilado em `1,23s`), `pnpm test:timeline` (`10/10 PASS`) e `pnpm test:movimentacao-visual` (todos os cenários + benchmarks até `5.000` animais `PASS`).
- **Suíte obrigatória `T01`–`T32`:** **`32 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`** (combinando testes reais na interface autenticada sem escrita, subtransação SQL `ROLLBACK`-only na RPC real do PostgreSQL, testes unitários/benchmark isolados e testes E2E interceptados em memória no Chrome para cenários de escrita e `5.000` animais — garantindo **zero contaminação** da base operacional).
- **Desempenho em grande volume (`5.000` animais por pasto):** virtualização customizada compatível com Drag and Drop carregou e renderizou `5.000` animais (`3.500` cartões com `1.500` crias agrupadas) no Chrome real em **`110 ms`**, mantendo apenas **`18` a `27` cartões montados no DOM** (mesmo após rolagem até `90.000 px`).
- **Preservação integral da base operacional:** conferência `READ-ONLY` pré e pós-execução confirmou `100%` de preservação (`2` usuários, `3` pastos, `9` animais, `4` movimentações, `contador_matriz = 803`, `29` eventos de auditoria e `0` sessões residuais).

---

## 2. Relação de Arquivos Criados e Modificados

### Arquivos Criados
| Arquivo | Finalidade |
|---|---|
| [`src/lib/movimentacoes/visual.ts`](./src/lib/movimentacoes/visual.ts) | Lógica pura de domínio: agrupamento de matrizes e crias ao pé, contagem total de animais, ordenação determinística, formatação operacional curta, pesquisa multi-termo (incluindo crias agrupadas e número da mãe) e validação de destino. |
| [`src/lib/movimentacoes/pastureLoader.ts`](./src/lib/movimentacoes/pastureLoader.ts) | Carregamento eficiente escopado por pasto (`idx_animais_pasto_id`) com paginação incremental acima de `1.000` registros, resolução em lote de referências maternas (zero N+1), wrapper com timeout para `ger_registrar_movimentacao` e reconciliação segura por `chave_idempotencia`. |
| [`src/components/movimentacoes/SearchablePastureCombobox.tsx`](./src/components/movimentacoes/SearchablePastureCombobox.tsx) | Combobox pesquisável acessível (`ARIA combobox/listbox`, teclado e mouse) com exibição `FAZENDA — PASTO` por ID interno e indicação visual do pasto selecionado na coluna oposta. |
| [`src/components/movimentacoes/CompactAnimalCard.tsx`](./src/components/movimentacoes/CompactAnimalCard.tsx) | Cartão compacto de alta densidade visual (`47px` de altura em 2 linhas), alça discreta de arraste, faixa lateral + badges textuais por categoria, expansão discreta de crias ao pé com bloqueio educativo (`T08`) e botão acessível `→ / ←` alternativo ao Drag and Drop. |
| [`src/components/movimentacoes/VirtualizedAnimalList.tsx`](./src/components/movimentacoes/VirtualizedAnimalList.tsx) | Lista virtualizada em `O(log N)` compatível com Drag and Drop nativo, suporte a alturas dinâmicas (expansão de crias) e preservação do cartão arrastado durante rolagem. |
| [`src/components/movimentacoes/ConfirmTransferModal.tsx`](./src/components/movimentacoes/ConfirmTransferModal.tsx) | Modal compacto de confirmação no padrão Brasa exibindo animal, trajeto origem → destino, data atual, total de animais envolvidos em `--f-numeros`, crias acompanhantes e fluxo de verificação pós-timeout. |
| [`src/components/movimentacoes/MovimentacaoVisualBoard.tsx`](./src/components/movimentacoes/MovimentacaoVisualBoard.tsx) | Quadro Kanban de duas colunas lado a lado com arraste bidirecional, rolagem independente com auto-scroll nas bordas, pesquisa independente com debounce (`150ms`), inversão rápida de pastos e sincronização automática após transferência. |
| [`scripts/test-movimentacao-visual.mjs`](./scripts/test-movimentacao-visual.mjs) | Suíte automatizada de testes unitários de domínio e benchmark isolado de desempenho (`100`, `500`, `1.000` e `5.000` animais por pasto). |
| [`docs/evidencias-spec07-visual/`](./docs/evidencias-spec07-visual/) | `17` capturas PNG da auditoria visual, resoluções desktop, cenários operacionais e regressão. |
| [`GER_SPEC07_MOVIMENTACAO_VISUAL_REPORT.md`](./GER_SPEC07_MOVIMENTACAO_VISUAL_REPORT.md) | Este relatório consolidado. |

### Arquivos Modificados
| Arquivo | Alteração Realizada |
|---|---|
| [`src/app/movimentacoes/MovimentacoesClient.tsx`](./src/app/movimentacoes/MovimentacoesClient.tsx) | Adicionada a aba **Movimentação visual entre pastos** (em linha única junto às abas preservadas **Animais e localização atual** e **Histórico de movimentações**), sincronização de estado após transferência visual e ajuste compacto do cabeçalho. |
| [`package.json`](./package.json) | Adicionado script `test:movimentacao-visual` (sem inclusão de novas dependências visuais ou pacotes externos). |
| [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) | Atualizada a seção SPEC-07 registrando a evolução v1.1 preservando integralmente a especificação v1.0. |
| [`GER_SPEC_07_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_07_PLANO_IMPLEMENTACAO.md) | Adicionada Seção 7 documentando a arquitetura da evolução v1.1. |
| [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md) | Atualizada a linha da SPEC-07 para registrar a evolução v1.1 pronta para homologação manual (mantendo produção `NO-GO`). |

---

## 3. Decisões Técnicas e Arquiteturais

1. **Zero alterações estruturais no banco de dados:**
   - A análise prévia da migration [`20261215203624_spec07_movimentacao_pastos.sql`](./supabase/migrations/20261215203624_spec07_movimentacao_pastos.sql) e dos índices ativos no PostgreSQL confirmou que `public.animais` já possui `idx_animais_pasto_id` e `idx_animais_mae_id`, e `public.movimentacoes` já implementa atomicidade, locks `FOR UPDATE` em ordem canônica (`mãe → crias ORDER BY id ASC`), `chave_idempotencia` única, `p_pasto_origem_esperado_id` (concorrência otimista), bloqueio de cria ao pé isolada (`23514`), validação de pasto ativo/distinto, RLS e auditoria `REGISTRO_MOVIMENTACAO`.
   - Portanto, nenhuma migration DDL foi necessária, eliminando risco estrutural e preservando `100%` das regras homologadas.
2. **Zero novas dependências externas:**
   - Tanto o **Drag and Drop** bidirecional quanto a **virtualização dinâmica** (`VirtualizedAnimalList`) e o **Searchable Combobox** foram implementados nativamente em React 19 + TypeScript + `lucide-react`, respeitando estritamente a diretriz *"Não introduzir bibliotecas visuais desnecessárias"*.
3. **Carregamento escopado por pasto com paginação incremental (anti-N+1):**
   - Cada coluna consulta exclusivamente `animais` filtrados por `.eq('pasto_id', pastoId)` em páginas de `1.000` registros (respeitando o teto padrão do PostgREST) com `count: 'exact'` e até `3` lotes paralelos acima de `1.000` animais.
   - Controle monotônico de sequência (`leftReqSeqRef` / `rightReqSeqRef`) descarta respostas obsoletas quando o operador alterna pastos rapidamente.
   - Referências maternas externas de animais solteiros desmamados (cuja mãe esteja em outro pasto) são resolvidas em lotes de `200` IDs via `.in('id', chunk)` e cacheadas em memória, garantindo **zero consultas N+1**.
4. **Recuperação segura pós-timeout e falhas de comunicação (`T13`, `T32`):**
   - Cada abertura do modal gera uma `chave_idempotencia` UUID v4 preservada durante todo o ciclo de tentativa/reconciliação daquela confirmação.
   - Diante de erro de rede ou timeout (`15s`), o frontend executa automaticamente `verifyMovementByIdempotencyKey` consultando `public.movimentacoes` por `chave_idempotencia` e o `pasto_id` atual em `public.animais`:
     - Se **efetivada no servidor (`COMMITTED`)**: reconcilia a interface como sucesso e atualiza ambas as colunas sem reenviar;
     - Se **movida por outro operador (`MOVED_BY_OTHER`)**: alerta o operador e recarrega as colunas;
     - Se **confirmadamente não gravada (`NOT_COMMITTED`)**: informa o operador e permite nova tentativa segura usando a **mesma** chave idempotente;
     - Se **servidor inacessível (`UNREACHABLE`)**: bloqueia reenvio cego e apresenta o botão **Verificar estado real no servidor**.
5. **Acessibilidade e alternativa ao Drag and Drop:**
   - Todos os cartões elegíveis oferecem o botão discreto `→` / `←` acessível por teclado (`Tab` / `Enter` / `Espaço`) e toque, abrindo o mesmo modal de confirmação da operação de arraste.
   - A diferenciação visual entre `Matriz`, `Solteiro` e `Cria ao pé` combina faixa lateral, badges textuais e ícones — nunca utilizando cor como único indicador.

---

## 4. Identificação da Skill de Design e Relatório de Conformidade Visual

### Skill Utilizada
- **Nome:** `brasa-design-system`
- **Localização:** [`.agents/skills/brasa-design-system/SKILL.md`](./.agents/skills/brasa-design-system/SKILL.md) (com referências [`color-palette-brasa.md`](./.agents/skills/brasa-design-system/references/color-palette-brasa.md), [`components-buttons-boxes.md`](./.agents/skills/brasa-design-system/references/components-buttons-boxes.md), [`layouts-and-navigation.md`](./.agents/skills/brasa-design-system/references/layouts-and-navigation.md), [`typography-politicometro.md`](./.agents/skills/brasa-design-system/references/typography-politicometro.md) e [`tokens.css`](./.agents/skills/brasa-design-system/resources/tokens.css)).

### Auditoria de Conformidade Visual (Medições Reais no DOM via Chrome CDP)
| Critério da Skill Brasa | Requisito | Medição / Evidência Real | Status |
|---|---|---|---|
| **Paleta 60/30/10** | Canvas `#EFE8DC`, texto/estrutura `#1E4A3D`, destaque `#F07A2E` ≤10% | `body.bg = rgb(239, 232, 220)`, `body.color = rgb(30, 74, 61)`, tokens `--brasa-areia-fina: #efe8dc`, `--brasa-verde-pinho: #1e4a3d`, `--brasa-abobora-viva: #f07a2e` preservados; `#F07A2E` restrito a CTAs, borda de dropzone ativa, foco e indicadores | **PASS** |
| **Tipografia Politicômetro (4 papéis)** | `--f-display` (Jakarta), `--f-body` (Inter), `--f-numeros` (Barlow Condensed + `tabular-nums`), `--f-mono` (IBM Plex Mono) | Confirmado via `getComputedStyle`: `bodyFont = Inter`, `numFont = Barlow Condensed`, `fontVariantNumeric = tabular-nums` nos contadores das colunas e KPIs; IDs operacionais em `--f-mono` | **PASS** |
| **Arquitetura Tendra Desktop** | Header flutuante em linha única, dock vertical `#1E4A3D`, cards bento `24px`, botões pill `9999px`, sem `<footer>` | `navCount = 11`, `navSingleLine = true`, `subTabsSingleLine = true`, colunas `sideBySide = true` nas 5 resoluções (`1280×720` a `2560×1440`), `overflowX = false` em todas | **PASS** |
| **Alta densidade visual dos cartões** | 1–2 linhas compactas, sem fotos/avatares/UUID completo | Altura real medida no DOM: **`47px`** (`card800Height = 47`, `card802Height = 47`, `cardSolteiroHeight = 47`); exibe apenas alça, ID operacional, raça, categoria, sexo, badge de crias e seta acessível | **PASS** |
| **Divergências detectadas e corrigidas durante a auditoria** | Corrigir eventuais desvios antes da entrega | Na 1ª rodada de capturas em `1366×768`, foram identificadas e corrigidas imediatamente: (1) quebra da 3ª sub-aba em 2 linhas → ajustada para linha única (`subTabsSingleLine = true`); (2) espaçamento vertical do cabeçalho e altura estimada do virtualizador (`60px` → `48px` para casar com `47px` reais); (3) rolagem interna do modal quando exibindo erro + gêmeos em `768px` de altura → espaçamento compactado deixando 100% do modal e botões visíveis sem rolagem | **PASS** |

---

## 5. Evidências Visuais da Nova Interface ([`docs/evidencias-spec07-visual/`](./docs/evidencias-spec07-visual/))

Todas as **`17` capturas PNG** foram geradas sobre o build de produção compilado (`next start`) em Chrome real (`0` erros de console e `0` exceções de página):

| Cenário Exigido (Seção 16) / Resolução | Arquivo PNG | Evidência Observada |
|---|---|---|
| **Pastos com poucos animais + Visão padrão (`1366×768`)** | [`01-visual-padrao-1366x768.png`](./docs/evidencias-spec07-visual/01-visual-padrao-1366x768.png) | `FAZENDA BOA VISTA — PASTO 01` (`6 animais`: 800, 802, 803) e `PASTO 02` (`3 animais`: 801, `#33C270C5`) visíveis acima da dobra, 3 sub-abas em 1 linha. |
| **Multi-resolução Desktop Only (`1280×720` a `2560×1440`)** | [`02-resolucao-1280x720.png`](./docs/evidencias-spec07-visual/02-resolucao-1280x720.png), [`03-resolucao-1440x900.png`](./docs/evidencias-spec07-visual/03-resolucao-1440x900.png), [`04-resolucao-1920x1080.png`](./docs/evidencias-spec07-visual/04-resolucao-1920x1080.png), [`05-resolucao-2560x1440.png`](./docs/evidencias-spec07-visual/05-resolucao-2560x1440.png) | Colunas equilibradas (`547px`/`554px`/`549px` iguais por lado), `navSingleLine = true`, `overflowX = false` em todas. |
| **Pasto sem animais + Pastos homônimos entre fazendas (`T24`)** | [`06-pasto-vazio-e-homonimo-1366x768.png`](./docs/evidencias-spec07-visual/06-pasto-vazio-e-homonimo-1366x768.png) | `FAZENDA BOA VISTA — PASTO 01` (`6 animais`) × `FAZENDA ESPERANÇA — PASTO 01` (`0 animais`, estado vazio tracejado pronto para soltura). |
| **Matriz com 1 cria + Matriz com gêmeos + Animal solteiro** | [`07-matrizes-expandidas-cria-e-gemeos-1366x768.png`](./docs/evidencias-spec07-visual/07-matrizes-expandidas-cria-e-gemeos-1366x768.png) | Matriz `800` expandida (`#1AFC8835`), Matriz `802` expandida (`#A9D2FF6D` M e `#D2694BAF` F), Matriz `803` (`Sem cria`) e Solteiro `#33C270C5` (`Mãe 803`). |
| **Pesquisa de cria agrupada + Bloqueio cria ao pé (`T03`, `T08`, `T25`)** | [`08-pesquisa-cria-agrupada-e-mae-1366x768.png`](./docs/evidencias-spec07-visual/08-pesquisa-cria-agrupada-e-mae-1366x768.png) | Busca `1AFC8835` localiza e auto-expande Matriz `800` (`Cria encontrada`); busca `803` localiza Solteiro `#33C270C5`; aviso de bloqueio de cria ao pé exibido no topo. |
| **Bloqueio de origem = destino (`T12`)** | [`09-bloqueio-cria-ao-pe-e-mesmo-pasto-1366x768.png`](./docs/evidencias-spec07-visual/09-bloqueio-cria-ao-pe-e-mesmo-pasto-1366x768.png) | Alerta visual impedindo transferências quando ambas as colunas apontam para `FAZENDA BOA VISTA — PASTO 01` (`draggable="false"`). |
| **Operação de arraste (Drag and Drop ativo)** | [`10-operacao-arraste-dragover-1366x768.png`](./docs/evidencias-spec07-visual/10-operacao-arraste-dragover-1366x768.png) | Cartão `802` destacado em anel Abóbora Viva e coluna destino exibindo dropzone tracejada `"Solte aqui para mover Matriz 802 (+2 crias) para PASTO 02"`. |
| **Modal de confirmação (gêmeos — `3 animais`)** | [`11-modal-confirmacao-gemeos-1366x768.png`](./docs/evidencias-spec07-visual/11-modal-confirmacao-gemeos-1366x768.png) | Modal Brasa com Matriz `802`, `3 animais` envolvidos, trajeto `PASTO 01 → PASTO 02`, ambas as crias listadas, data `18/12/2026`, `Cancelar` e `Confirmar movimentação`. |
| **Movimentação concluída (`T14`)** | [`12-movimentacao-concluida-1366x768.png`](./docs/evidencias-spec07-visual/12-movimentacao-concluida-1366x768.png) | Banner verde Brasa de sucesso e atualização automática dos contadores (`6 → 3 animais` na origem e `3 → 6 animais` no destino). |
| **Mensagem de erro e recuperação pós-falha (`T13`, `T32`)** | [`13-erro-comunicacao-e-recuperacao-1366x768.png`](./docs/evidencias-spec07-visual/13-erro-comunicacao-e-recuperacao-1366x768.png) | Alerta de falha de comunicação após reconciliação no servidor confirmando não efetivação e liberando tentativa segura sem duplicidade. |
| **Pasto com grande volume (`5.000 animais` — `T19`)** | [`14-grande-volume-5000-animais-1366x768.png`](./docs/evidencias-spec07-visual/14-grande-volume-5000-animais-1366x768.png) | Coluna esquerda exibindo `5000 animais` (`3500 cartões · 1500 crias ao pé agrupadas`) rolada até os cartões `2667–2672` com apenas `27` cartões no DOM. |
| **Regressão das telas e abas existentes (`T21`, `T31`)** | [`15-regressao-aba-animais-1366x768.png`](./docs/evidencias-spec07-visual/15-regressao-aba-animais-1366x768.png), [`16-regressao-aba-historico-e-modal-1366x768.png`](./docs/evidencias-spec07-visual/16-regressao-aba-historico-e-modal-1366x768.png), [`17-regressao-outras-telas-inicio-1366x768.png`](./docs/evidencias-spec07-visual/17-regressao-outras-telas-inicio-1366x768.png) | Abas `Animais e localização atual (9)`, `Histórico de movimentações (4)`, modal tradicional `Nova movimentação` e Dashboard `/` 100% íntegros. |

---

## 6. Relatório de Testes Obrigatórios de Homologação (`T01`–`T32`)

**Totalização:** **`32 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`**

> **Transparência metodológica (proteção da base operacional):** em estrita observância à Seção 18 (*"Não inserir dados de teste na base operacional"* e *"Não excluir registros existentes"*), os testes de leitura/visualização na UI rodaram diretamente sobre a base real; os testes de escrita na RPC real do PostgreSQL rodaram em **subtransação SQL com `ROLLBACK` garantido (`SQLSTATE P0099`)**; e os testes de escrita/erro/5.000 animais no navegador Chrome utilizaram **interceptação CDP em memória** sem gravar qualquer registro no banco operacional.

| ID | Cenário Obrigatório | Origem da Evidência | Classificação | Evidência Factual Observada |
|---|---|---|---|---|
| **T01** | Seleção independente dos pastos | Chrome CDP (UI real) | **PASS** | Combobox esquerdo e direito alternados independentemente (`PASTO 01`, `PASTO 02`, `FAZENDA ESPERANÇA — PASTO 01`) atualizando apenas a coluna selecionada (`01`, `06`). |
| **T02** | Carregamento correto dos animais | Chrome CDP (UI real) | **PASS** | `FAZENDA BOA VISTA — PASTO 01` carregou `6 animais` (`3` cartões: `800`, `802`, `803`); `PASTO 02` carregou `3 animais` (`2` cartões: `801`, `#33C270C5`); `FAZENDA ESPERANÇA — PASTO 01` carregou `0 animais`. |
| **T03** | Pesquisa independente nas colunas | Chrome CDP + `test-movimentacao-visual.mjs` | **PASS** | Busca simultânea `1AFC8835` na esquerda (`2 animais / 1 cartão`) e `803` na direita (`1 animal / 1 cartão`, `#33C270C5`) sem interferência entre colunas (`08`). |
| **T04** | Movimentação de animal solteiro | Subtransação SQL `ROLLBACK` (`ger_registrar_movimentacao`) | **PASS** | `#33C270C5` transferido `BV2 → ESP1` (`quantidade_animais = 1`); mãe `803` permaneceu intacta em `BV1`; `mae_id` e histórico individual preservados. |
| **T05** | Movimentação de matriz sem cria | Subtransação SQL `ROLLBACK` (`ger_registrar_movimentacao`) | **PASS** | Matriz `803` transferida `BV1 → BV2` individualmente (`quantidade_animais = 1`). |
| **T06** | Movimentação de matriz com uma cria | Subtransação SQL `ROLLBACK` (`ger_registrar_movimentacao`) | **PASS** | Matriz `800` transferida `BV1 → ESP1` levando automaticamente cria `#1AFC8835` (`quantidade_animais = 2`, mesmo `operacao_id`). |
| **T07** | Movimentação de matriz com gêmeos | Subtransação SQL `ROLLBACK` + Chrome CDP (`11`, `12`) | **PASS** | Matriz `802` + gêmeos (`#A9D2FF6D`, `#D2694BAF`): modal exibiu `3 animais` envolvidos e lista das 2 crias; RPC gravou `3` históricos individuais atômicos. |
| **T08** | Bloqueio de movimentação individual de cria ao pé | Chrome CDP (UI real `08`) + Subtransação SQL `ROLLBACK` | **PASS** | UI bloqueou tentativa na cria `#1AFC8835` com orientação clara para movimentar a Matriz `800`; backend rejeitou chamada direta com `SQLSTATE 23514`. |
| **T09** | Movimentação entre fazendas diferentes | Subtransação SQL `ROLLBACK` + UI combobox (`06`) | **PASS** | Matriz `802` + gêmeos e `#33C270C5` transferidos de `FAZENDA BOA VISTA` para `FAZENDA ESPERANÇA` respeitando permissões. |
| **T10** | Movimentação no sentido inverso | Subtransação SQL `ROLLBACK` + UI bidirecional (`01`) | **PASS** | Matriz `802` + gêmeos retornados de `FAZENDA ESPERANÇA — PASTO 01` para `FAZENDA BOA VISTA — PASTO 01` (`3 animais`); cartões da coluna direita possuem drag e botão `←` habilitados. |
| **T11** | Cancelamento da confirmação | Chrome CDP (UI real `11`) | **PASS** | Clique em `Cancelar` fechou o modal sem chamada RPC e manteve Matriz `802` na coluna esquerda (`modalClosed: true`, `card802StillLeft: true`). |
| **T12** | Bloqueio de origem e destino iguais | Chrome CDP (UI real `09`) + Subtransação SQL `ROLLBACK` + Unit | **PASS** | UI exibiu alerta `same-pasture-warning` e desabilitou arraste (`draggable="false"`); backend rejeitou com `SQLSTATE 23514`. |
| **T13** | Tratamento de falha de comunicação | Chrome CDP Fetch fail (`13`) + Unit `isUncertainTransportError` | **PASS** | Falha de rede na RPC disparou verificação automática no servidor, exibiu mensagem clara de erro no modal e manteve integridade visual. |
| **T14** | Atualização automática dos contadores | Chrome CDP E2E (`12`) | **PASS** | Após transferência da Matriz `802` (+2 crias), contadores atualizaram automaticamente sem reload (`6 → 3 animais` na esquerda; `3 → 6 animais` na direita). |
| **T15** | Preservação do histórico individual | Subtransação SQL `ROLLBACK` + Aba histórico (`16`) | **PASS** | `10` novos registros individuais acumulados nas operações de teste (`1 + 1 + 2 + 3 + 3`) sem apagar ou sobrescrever os `4` históricos oficiais. |
| **T16** | Validação de permissões | Subtransação SQL `ROLLBACK` (usuário `BLOQUEADO` e sessão ausente) | **PASS** | Chamada à RPC sem sessão ativa e com usuário `BLOQUEADO` (`b222eae2-...`) rejeitadas com `SQLSTATE 42501`. |
| **T17** | Prevenção de movimentação duplicada | Subtransação SQL `ROLLBACK` + `submittingRef` guard | **PASS** | Reenvio com mesma `chave_idempotencia` retornou `idempotente: true` sem duplicar linhas; reuso conflitante lançou `SQLSTATE 23505`; duplo clique bloqueado por ref/state. |
| **T18** | Operações concorrentes | Subtransação SQL `ROLLBACK` (`p_pasto_origem_esperado_id`) | **PASS** | Tentativa com pasto de origem obsoleto rejeitada com `SQLSTATE 23514` (*"O pasto atual do animal foi alterado por outra operação"*); UI recarrega automaticamente as colunas ao receber conflito. |
| **T19** | Desempenho com grandes volumes | `test-movimentacao-visual.mjs` + Chrome CDP (`14`) | **PASS** | Benchmarks `100` (`0,64ms`), `500` (`2,19ms`), `1.000` (`4,87ms`) e `5.000` (`21,24ms` em memória; `110ms` no Chrome real com `18–27` cartões no DOM para `3.500` cartões). |
| **T20** | Responsividade e acessibilidade | Chrome CDP (`02`–`05`) + inspeção ARIA | **PASS** | Layout fluido sem overflow nas 5 resoluções desktop (`1280×720` a `2560×1440`), `grid-cols-1 lg:grid-cols-2` para telas menores, ARIA combobox/listbox/dialog, botões `→ / ←` por teclado e diferenciação não dependente apenas de cor. |
| **T21** | Regressão das funcionalidades existentes da SPEC-07 | Chrome CDP (`15`, `16`) + `pnpm test:timeline` | **PASS** | Aba `Animais e localização atual` (`9` linhas), `Histórico de movimentações` (`4` linhas) e modal `Nova movimentação` totalmente preservados; `test:timeline 10/10 PASS`. |
| **T22** | Preservação da quantidade total de animais | Subtransação SQL `ROLLBACK` + Chrome CDP (`12`) | **PASS** | Quantidade total de animais do rebanho manteve-se invariante (`9` antes e `9` depois na SQL suite; `3 + 6 = 9` pós-transferência no Chrome). |
| **T23** | Atomicidade da movimentação de matrizes com crias | Subtransação SQL `ROLLBACK` (falha simulada `P0098`) | **PASS** | Falha parcial após transferência da Matriz `802` + gêmeos reverteu integralmente todos os `3` animais para o pasto original. |
| **T24** | Diferenciação de pastos com nomes iguais em fazendas diferentes | Chrome CDP (`06`) + Unit + SQL `ROLLBACK` | **PASS** | `FAZENDA BOA VISTA — PASTO 01` (`d8436a30-...`) e `FAZENDA ESPERANÇA — PASTO 01` (`d8b507e4-...`) diferenciados visualmente e operados exclusivamente por UUID interno. |
| **T25** | Pesquisa de crias agrupadas com suas matrizes | Chrome CDP (`08`) + Unit | **PASS** | Busca por `1AFC8835` localizou Matriz `800`, exibiu badge `Cria encontrada` e auto-expandiu destacando `#1AFC8835`; busca por `macho` localizou Matriz `802` via gêmeo macho. |
| **T26** | Validação da densidade visual dos cartões | Chrome CDP (`01`, `07`, `14`) | **PASS** | Cartões colapsados mediram exatamente `47px` de altura (2 linhas, zero fotos/avatares/botões supérfluos/UUID completo), exibindo múltiplos animais simultaneamente por coluna. |
| **T27** | Preservação dos dados existentes | Conferência SQL `READ-ONLY` pré × pós | **PASS** | Base oficial 100% idêntica antes e depois: `2` usuários, `3` pastos, `9` animais, `4` movimentações, `contador_matriz = 803`, `29` auditorias, `0` sessões residuais. |
| **T28** | Conformidade com a Skill de Design | Chrome CDP DOM + auditoria visual (`01`–`14`) | **PASS** | Paleta Brasa 60/30/10, 4 papéis tipográficos Politicômetro (`tabular-nums`), geometria Tendra e zero estilos conflitantes validados. |
| **T29** | Consistência visual com as demais telas do GER | Chrome CDP (`01`, `15`–`17`) | **PASS** | Mesma barra superior em pills, dock lateral Verde Pinho, KPI tiles pastel, `.bento-card`, `.btn-primary` e `.btn-outline` das demais telas. |
| **T30** | Reutilização dos componentes e Design Tokens existentes | Revisão de código + `globals.css` / `tokens.css` | **PASS** | 100% baseado nos tokens `--brasa-*`, `--surface-*`, `--ink-*`, `--tile-*`, `--accent-*`, `.bento-card`, `.btn-primary`, `.btn-outline`, `.eyebrow`, `.font-num`, `.font-mono-meta`. |
| **T31** | Ausência de regressões visuais nas demais telas | Chrome CDP (`17`) + `pnpm build` | **PASS** | Dashboard `/` (`Olá, Paulo Tillmann`, `overflowX = false`) e todas as rotas compiladas sem alteração fora do escopo. |
| **T32** | Recuperação segura após timeout ou resposta inconclusiva | Chrome CDP (`13` → `12`) + Unit `isUncertainTransportError` | **PASS** | Após erro de rede na 1ª tentativa, reconciliação consultou `chave_idempotencia` no backend, confirmou `NOT_COMMITTED` e permitiu concluir a 2ª tentativa com a mesma chave sem duplicidade. |

---

## 7. Relatório de Desempenho (`T19`)

### Metodologia
- **Dados sintéticos isolados em memória** (nenhum registro inserido no banco operacional), com distribuição realista de `45%` matrizes, `30%` crias ao pé vinculadas às matrizes (incluindo múltiplos bezerros) e `25%` animais solteiros.
- **Medição 1 (Node.js — `scripts/test-movimentacao-visual.mjs`):** tempo de agrupamento (`buildPastureCardGroups`) e filtragem (`filterPastureCardGroups`) para `100`, `500`, `1.000` e `5.000` animais por pasto.
- **Medição 2 (Chrome Real — CDP `Fetch` intercept paginado em blocos de `1.000`):** tempo total de carregamento paginado (5 lotes de `1.000` registros) + agrupamento + renderização virtualizada de `5.000` animais (`3.500` cartões) em viewport `1366×768`, além de rolagem até `scrollTop = 90.000 px`.

### Resultados Registrados
| Volume / Pasto | Cartões Agrupados | Crias Agrupadas | Agrupamento (ms) | Busca Exata (ms) | Busca Composta (ms) | Busca Ampla (ms) |
|---:|---:|---:|---:|---:|---:|---:|
| **100 animais** | 70 | 30 | `0,64 ms` | `0,05 ms` | `0,06 ms` | `0,03 ms` |
| **500 animais** | 350 | 150 | `2,19 ms` | `0,32 ms` | `0,21 ms` | `0,18 ms` |
| **1.000 animais** | 700 | 300 | `4,87 ms` | `0,81 ms` | `0,65 ms` | `0,34 ms` |
| **5.000 animais** | 3.500 | 1.500 | `21,24 ms` | `1,93 ms` | `1,98 ms` | `1,27 ms` |

### Medição Real de Renderização Virtualizada no Chrome (`5.000` animais)
- **Tempo ponta a ponta (5 páginas de `1.000` + agrupamento + 1ª pintura):** **`110 ms`**
- **Cartões montados no DOM inicialmente:** **`18`** *(de `3.500` cartões totais — redução de `99,5%` nos nós DOM)*
- **Cartões montados no DOM após rolagem a `90.000 px`:** **`27`** *(altura virtual total: `189.073 px`)*
- **Limitações conhecidas:** em conexões rurais de altíssima latência com mais de `5.000` animais em um único pasto, o tempo dominante será o tráfego de rede dos lotes de `1.000` registros via PostgREST (mitigado por barra de progresso incremental e concorrência controlada de `3` requisições simultâneas).

---

## 8. Relatório de Segurança e Integridade

- **Autorização e RLS:** nenhuma escrita direta em `public.animais` ou `public.movimentacoes`; toda transferência aciona exclusivamente `public.ger_registrar_movimentacao` (`SECURITY INVOKER` → `private.registrar_movimentacao`), exigindo sessão válida (`private.sessao_atual_valida()`) e permissão explícita na tela `MOVIMENTACOES`.
- **Concorrência, Idempotência e Atomicidade:** preservados locks `FOR UPDATE` em ordem canônica (`mãe → crias ORDER BY id ASC`), `p_pasto_origem_esperado_id` para detecção de estado obsoleto e `chave_idempotencia` única com reconciliação pré-reenvio.
- **Varredura de segredos e código inseguro:** `0` ocorrências de `SUPABASE_SECRET_KEY`, `service_role` ou `dangerouslySetInnerHTML` nos arquivos criados/modificados.
- **Integridade da base operacional (`fkyfeattdaixdwizigbg`, conferência `READ-ONLY`):**

| Entidade | Pré-execução | Pós-execução | Preservação |
|---|---:|---:|---|
| `public.usuarios` | 2 | **2** | 100% |
| `public.pastos` | 3 | **3** | 100% |
| `public.animais` | 9 | **9** | 100% |
| `public.movimentacoes` | 4 | **4** | 100% |
| `public.contador_matriz` | 803 | **803** | 100% |
| `public.auditoria_acesso` | 29 | **29** | 100% |
| `auth.sessions` | 0 | **0** | 100% |

---

## 9. Relatório de Regressão

- `pnpm typecheck` (`tsc --noEmit`): **PASS** (`exit 0`)
- `pnpm lint` (`eslint`): **PASS** (`exit 0`, `0` warnings)
- `pnpm build` (`next build`): **PASS** (`exit 0`, todas as 22 rotas geradas normalmente)
- `pnpm test:timeline`: **PASS** (`10/10` cenários da SPEC-09)
- `pnpm test:movimentacao-visual`: **PASS** (100% regras + benchmarks)
- Regressão visual/funcional em `/movimentacoes` (abas `Animais e localização atual`, `Histórico de movimentações` e modal `Nova movimentação`) e Dashboard `/`: **PASS** (`0` erros JS, `0` overflow).

---

## 10. Riscos e Pendências Identificados

1. **Aba legada `Animais e localização atual` vs. rebanhos muito grandes:** a aba tabular herdada da v1.0 ainda carrega a tabela completa no SSR de `page.tsx` (enquanto a nova aba **Movimentação visual entre pastos** já carrega sob demanda estritamente por pasto selecionado). Caso o rebanho ultrapasse `1.000` animais no total, recomenda-se evoluir em demanda futura a paginação server-side da aba tabular v1.0.
2. **Drag and Drop nativo em telas touch puras:** embora o HTML5 Drag and Drop seja otimizado para desktops/notebooks (escopo oficial *Desktop Only* do GER), incluiu-se o botão direto `→ / ←` em cada cartão para garantir operação imediata por toque ou teclado.
3. **Homologação manual pendente e bloqueio de produção:** esta evolução encontra-se exclusivamente no ambiente de desenvolvimento local (`C:\GER`), aguardando homologação manual do proprietário; nenhuma publicação em produção foi realizada.

---

## 11. Roteiro Detalhado de Homologação Manual

Para homologar a nova funcionalidade no ambiente de desenvolvimento (`pnpm dev` → `http://localhost:3000/movimentacoes`):

1. [ ] **Acesso e identidade visual:** acessar `/movimentacoes` autenticado com conta ativa e confirmar que a aba **Movimentação visual entre pastos** abre em conformidade com o padrão visual Brasa do GER, mantendo as 3 sub-abas em linha única e preservando o botão **Nova movimentação**.
2. [ ] **Seleção independente e desambiguação de pastos homônimos:** na coluna esquerda manter `FAZENDA BOA VISTA — PASTO 01` (`6 animais`) e na coluna direita selecionar `FAZENDA ESPERANÇA — PASTO 01` (`0 animais`); confirmar que os nomes das fazendas eliminam qualquer ambiguidade e que o pasto vazio exibe a área tracejada de soltura.
3. [ ] **Expansão de crias ao pé e bloqueio individual:** expandir a `Matriz 800` (`1 cria`) e a `Matriz 802` (`2 crias` — gêmeos); clicar em **`Com a mãe`** (ou tentar arrastar uma cria) e confirmar a exibição do aviso orientando realizar a movimentação pela matriz.
4. [ ] **Pesquisa independente (incluindo cria agrupada e mãe):** pesquisar `1AFC8835` na coluna esquerda (confirmando que a `Matriz 800` é localizada e expandida destacando a cria) e pesquisar `803` na coluna direita com `PASTO 02` selecionado (confirmando que o solteiro `#33C270C5` é localizado pelo número da mãe).
5. [ ] **Bloqueio de origem = destino:** selecionar `FAZENDA BOA VISTA — PASTO 01` em ambas as colunas e confirmar o alerta de bloqueio impedindo arraste e transferência.
6. [ ] **Drag and Drop + Cancelamento:** selecionar `PASTO 01` (esquerda) e `PASTO 02` (direita), arrastar a `Matriz 802` para a coluna direita, verificar no modal de confirmação `3 animais` envolvidos, ambas as crias acompanhantes e a data atual; clicar em **Cancelar** e confirmar que nada foi alterado.
7. [ ] **Confirmação real e sentido inverso *(opcional sobre dados reais ou animal de homologação)*:** caso deseje efetivar uma transferência real, arrastar um animal elegível, clicar em **Confirmar movimentação**, confirmar a atualização automática dos contadores, das duas colunas, dos KPIs e da aba **Histórico de movimentações**, e testar o retorno no sentido inverso (direita → esquerda) utilizando o arraste ou o botão `←`.
8. [ ] **Regressão das abas preservadas:** alternar para **Animais e localização atual**, **Histórico de movimentações** e abrir o modal **Nova movimentação**, confirmando funcionamento integral sem regressões.
