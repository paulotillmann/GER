# GER — SPEC-07 — Plano de Implementação

**Data:** 15/12/2026  
**Módulo:** **SPEC-07 — Movimentação entre Pastos**  
**Fonte Normativa Oficial:** [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) (`GER_SPEC_07_Movimentacao_Pastos.md`, `GER_MODELO_DE_DADOS.md`, `RN01`, `RN06`, `RN07`, `RN10`)  
**Workspace / Ambiente:** `C:\GER` · Supabase `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Pré-condição:** **Gate da SPEC-07 aprovado (`10/10 PASS`)** em [`GER_SPEC_06_HOMOLOGACAO_FINAL.md`](./GER_SPEC_06_HOMOLOGACAO_FINAL.md).

---

## 1. Objetivo, Escopo Autorizado e Critérios Oficiais

Implementar o módulo operacional **Movimentação entre Pastos (`/movimentacoes`, tela `MOVIMENTACOES`)**, mantendo histórico completo de transferências e rastreabilidade por operação com garantia transacional, atendendo integralmente `T07.01`..`T07.07` e regras `RN01`, `RN06`, `RN07`, `RN10`:

### Requisitos Funcionais e Regras de Negócio
1. **Histórico rastreável por evento e por operação:**
   - Tabela `public.movimentacoes` registrando `id`, `operacao_id` (identificador comum aos animais movidos juntos na mesma transferência), `animal_id`, `pasto_origem_id`, `pasto_destino_id`, `data_movimentacao` (DATE completa), `acompanhando_mae_id` (opcional, preenchido quando cria ao pé acompanha a matriz), `chave_idempotencia`, `operador_id`, `created_at`.
2. **Transferência individual a partir da seleção de 1 animal + pasto de destino:**
   - A interface seleciona **um animal** (`MATRIZ` ou `SOLTEIRO`) e **um pasto de destino** ativo, exibindo explicitamente antes da confirmação o **pasto de origem atual** e as **crias ao pé acompanhantes** (quando o animal selecionado for `MATRIZ` com `BEZERRO_AO_PE` vinculado).
   - **Proibição de movimentação em lote:** não disponibilizar seleção múltipla nem lote arbitrário; apenas transferência unitária (ou acompanhamento automático obrigatório das crias ao pé da matriz movida).
3. **Acompanhamento automático de crias ao pé (`T07.01`, `RN06`):**
   - Ao transferir uma `MATRIZ` que possua crias na categoria `BEZERRO_AO_PE`, **todas** as crias ao pé vinculadas acompanham a mãe automaticamente **na mesma transação**, recebendo `pasto_id = pasto_destino_id` e gerando **registro individual em `public.movimentacoes` para a mãe e para cada cria acompanhante** com o mesmo `operacao_id`.
4. **Movimentação independente após desmame (`T07.02`, `T07.03`):**
   - `MATRIZ` sem cria ao pé e qualquer `SOLTEIRO` (inicial ou desmamado) movem-se **individualmente**, sem alterar o pasto da mãe ou de irmãs.
5. **Bloqueio de transferência isolada de bezerro ao pé (`T07.04`):**
   - Qualquer tentativa (interface ou RPC direta) de movimentar isoladamente um animal na categoria `BEZERRO_AO_PE` deve ser rejeitada (`SQLSTATE 23514`), orientando mover a matriz correspondente ou realizar o desmame (SPEC-06) antes.
6. **Validação de pastos e origem real no servidor (`T07.05`):**
   - Validar `pasto_destino_id <> pasto_origem_id` atual do animal no servidor, existência do pasto e `ativo = true` para o destino (permitindo saída de um pasto inativado posteriormente para um pasto ativo).
   - Rejeitar edição direta de `animais.pasto_id` via CRUD genérico (`prepare_animal()` já bloqueia para `authenticated`/`anon`).
7. **Data da movimentação (proposta técnica aprovada na SPEC-07):**
   - Registrar transferências **exclusivamente na data atual** (`America/Sao_Paulo`), rejeitando datas retroativas ou futuras no banco (`SQLSTATE 23514`), pois lançamentos retroativos exigem regra própria de reconciliação homologada e não devem reescrever histórico silenciosamente.
8. **Preservação de identidade e contadores:**
   - Preservar `animais.id` (UUID imutável), `categoria`, `mae_id`, `partos`, `desmames`, `numero_matriz` e `contador_matriz`.

### Requisitos Não Funcionais e Limites Explícitos
- **Fora de escopo (NÃO implementar):** vacinação (`SPEC-08`), consultas consolidadas (`SPEC-09`), movimentação em lote ou movimentação retroativa.
- **Desktop Only + Brasa Design System:** validação nas 5 resoluções (`1280×720` a `2560×1440`), sem overflow horizontal ou recorte de tabela.

---

## 2. Fluxograma Funcional (Ciclo Transacional SPEC-07)

```mermaid
flowchart LR
  A["Operador seleciona 1 animal e pasto destino ativo (preview exibe origem + crias ao pé)"] --> B{"Categoria do animal travado FOR UPDATE"}
  B -- "BEZERRO_AO_PE" --> ERR1["Rejeita (23514): T07.04 — cria ao pé não move isolada"]
  B -- "MATRIZ ou SOLTEIRO" --> C{"Destino != Origem e ativo?"}
  C -- "Não / Origem=Destino" --> ERR2["Rejeita (23514 / 22023): T07.05"]
  C -- "Sim" --> D{"Idempotência por chave?"}
  D -- "Já processada igual" --> IDEM["Retorna operacao_id existente (idempotente: true)"]
  D -- "Nova operação" --> E["Trava crias BEZERRO_AO_PE da mãe (ORDER BY id ASC FOR UPDATE)"]
  E --> F["Gera operacao_id e grava linha principal + 1 linha por cria em public.movimentacoes"]
  F --> G["Atualiza animais.pasto_id da mãe e de cada cria (sem EDICAO_ANIMAL redundante)"]
  G --> H["Grava 1 auditoria imutável REGISTRO_MOVIMENTACAO e retorna resumo"]
```

---

## 3. Dependências Satisfeitas e Modelo de Dados

- **Dependências atendidas (SPECs 00–06):** `public.pastos`, `public.racas`, `public.animais`, `public.desmames`, `public.usuarios`, `public.telas` (`MOVIMENTACOES`), `public.auditoria_acesso`, `private.usuario_tem_tela`, `private.audit_animal` e `private.prepare_animal`.
- **Migration incremental aplicada e sincronizada (`12/12`):** [`supabase/migrations/20261215203624_spec07_movimentacao_pastos.sql`](./supabase/migrations/20261215203624_spec07_movimentacao_pastos.sql) (forward-only; `11` migrations anteriores 100% intocadas).
- **Tabela `public.movimentacoes`:**
  - `id uuid primary key default gen_random_uuid()`
  - `operacao_id uuid not null`
  - `animal_id uuid not null references public.animais(id) on delete restrict`
  - `pasto_origem_id uuid not null references public.pastos(id) on delete restrict`
  - `pasto_destino_id uuid not null references public.pastos(id) on delete restrict`
  - `data_movimentacao date not null` (`>= '1900-01-01'`)
  - `acompanhando_mae_id uuid null references public.animais(id) on delete restrict`
  - `chave_idempotencia uuid not null`
  - `operador_id uuid not null references public.usuarios(id) on delete restrict`
  - `created_at timestamptz not null default now()`
  - Constraints: `pasto_origem_id <> pasto_destino_id`; `acompanhando_mae_id is null or acompanhando_mae_id <> animal_id`.
  - Índices únicos e de FK: `idx_movimentacoes_chave_idempotencia_principal_unique`, `idx_movimentacoes_operacao_principal_unique`, `idx_movimentacoes_operacao_animal_unique`, e índices em todas as FKs (`animal_id`, `pasto_origem_id`, `pasto_destino_id`, `acompanhando_mae_id`, `operador_id`, `data_movimentacao`).

---

## 4. Concorrência, Ordem Global de Locks, RLS e Auditoria

1. **Ordem global anti-deadlock (`parto` / `desmame` / `movimentacao`):**
   - Todas as transações operacionais travam sempre **primeiro a linha da mãe** (ou animal selecionado se `SOLTEIRO`) e **depois as crias em `ORDER BY id ASC`**.
   - Por isso, a migration atualizará pontualmente `private.registrar_desmame` para fazer lookup prévio do `mae_id` e adquirir o lock `FOR UPDATE` na mãe **antes** de adquirir o lock `FOR UPDATE` na cria, eliminando deadlock AB-BA entre `ger_registrar_desmame` e `ger_registrar_movimentacao`.
2. **Idempotência e Locks:**
   - `pg_advisory_xact_lock(hashtext('ger_mov_idem:' || p_chave_idempotencia::text))` + `idx_movimentacoes_chave_idempotencia_principal_unique`.
   - Reuso com parâmetros iguais retorna `idempotente: true` sem duplicar linhas nem auditoria; reuso com parâmetros distintos lança `SQLSTATE 23505`.
   - Parâmetro opcional `p_pasto_origem_esperado_id` garante detecção otimista de estado obsoleto na UI caso outra sessão mova o animal antes da confirmação.
3. **RLS e Matriz de Permissões:**
   - `public.movimentacoes`: `REVOKE ALL` de `public, anon, authenticated`; `GRANT SELECT` para `authenticated`; política única `movimentacoes_select_authorized` exigindo `(select private.usuario_tem_tela('MOVIMENTACOES'))`.
   - `public.animais`: atualizar política única `animais_select_authorized` adicionando `or (select private.usuario_tem_tela('MOVIMENTACOES'))` (zero `multiple_permissive_policies`).
   - Wrappers `public.ger_*` (`SECURITY INVOKER`, `SET search_path = ''`, `anon` revogado) delegando a `private.*` (`SECURITY DEFINER`, `SET search_path = ''`):
     - `ger_listar_pastos_seletor_movimentacoes()`
     - `ger_listar_racas_seletor_movimentacoes()`
     - `ger_listar_operadores_seletor_movimentacoes()` *(expõe apenas IDs presentes em `movimentacoes.operador_id`, sem vazar `usuarios`)*
     - `ger_registrar_movimentacao(uuid, uuid, uuid, date, uuid)`
4. **Auditoria:**
   - Inclusão de `'REGISTRO_MOVIMENTACAO'` em `auditoria_acesso_evento_check`.
   - Uso de `set_config('ger.skip_animal_update_audit', 'on', true)` apenas dentro de `private.registrar_movimentacao` para emitir exatamente 1 evento rico `REGISTRO_MOVIMENTACAO` por operação sem gerar `EDICAO_ANIMAL` redundante para cada animal movido.

---

## 5. Arquitetura Frontend (Brasa Design System · Desktop Only)

- **Navegação (`AppShell.tsx`):** adicionar `Movimentações` (`/movimentacoes`, ícone `ArrowLeftRight`) em `permissions.ts` e `validation.ts`, ajustando a largura compacta dos **9 pills** em `1280×720` para manter **linha única sem quebra ou sobreposição** e preservando o dock vertical em `720px` de altura.
- **Dashboard (`src/app/page.tsx`):** atualizar fase para `SPEC-07` e incluir o 5º card `Movimentação entre Pastos` (`/movimentacoes`).
- **Auditoria (`src/app/usuarios/UsuariosClient.tsx`):** formatar `entidade === 'MOVIMENTACAO'` na aba `Auditoria de Acesso`.
- **Página `/movimentacoes` (`src/app/movimentacoes/page.tsx` + `MovimentacoesClient.tsx`):**
  - 4 KPI tiles (`Animais elegíveis`, `Crias acompanhantes`, `Operações registradas`, `Históricos individuais`).
  - Aba **Animais e localização atual**: filtros por pasto, categoria, sexo e busca; botão `Transferir` em `MATRIZ`/`SOLTEIRO`; badge explicativo bloqueado em `BEZERRO_AO_PE` (`Move com a mãe`); drawer `Ficha` com timeline de transferências do animal.
  - Aba **Histórico de movimentações**: filtros por pasto origem, pasto destino, vínculo (`Principal` vs `Acompanhando mãe`) e busca por ID/matriz/operador; ordenação e paginação; drawer com detalhes da operação (`operacao_id`, mãe e todas as crias acompanhantes).
  - Modal **Registrar Movimentação** (individual, nunca em lote): exibe pasto atual, lista explícita de crias ao pé acompanhantes (com alerta visual laranja Brasa), seletor de pasto destino ativo distinto da origem (ou aviso informativo caso haja apenas 1 pasto ativo cadastrado no momento) e confirmação transacional com chave idempotente.

---

## 6. Estratégia de Testes, Preservação e Rollback

1. **Testes SQL em subtransação (`ROLLBACK` automático via `P0099`):** `T07.01`..`T07.07`, validação de pastos ativos/inativos, bloqueio de retroativo/futuro, CRUD direto bloqueado (`42501`), rollback parcial e regressão `965`/`966`/`967`.
2. **Testes multi-conexão reais (`verify_spec07.mjs`):** `SEC-07-01`..`05` (anon, pendente, bloqueado, troca obrigatória, sem permissão, operador só `MOVIMENTACOES` isolado de telas administrativas), `CONC-07-01` (2 transferências simultâneas na mesma matriz), `CONC-07-02` (idempotência concorrente), `CONC-07-03` (concorrência real simultânea entre **desmame** e **movimentação** sem deadlock!), `UI-07-01` e `AUD-07-01` no Chrome CDP utilizando exclusivamente **massa temporária com manifesto prévio de UUIDs**, solicitando aprovação do proprietário antes da limpeza cirúrgica.
3. **Validação Desktop Only pós-limpeza (`verify_spec07_visual.mjs` + `REG-07-00`):** 5 resoluções (`1280×720` a `2560×1440`), `navCount = 9` em linha única, `tableOverflow = false`, logout CSRF + revogação de sessão e comparação pré × pós dos dados oficiais (`3` usuários, `6` animais, `2` partos, `1` desmame `09ff44db-...`, `0` movimentações oficiais, `contador_matriz = 966`, `25` auditorias).
4. **Estratégia de rollback seguro e recuperação de limpeza cirúrgica:** caso a migration apresente erro na aplicação, o PostgreSQL reverte atomicamente a transação DDL; no código Next.js, nenhuma migration histórica é alterada. Para remoção de massa temporária de testes, utiliza-se manifesto explícito de UUIDs em bloco `DO $$ ... END $$` atômico com verificação de `GET DIAGNOSTICS ROW_COUNT` por entidade (se qualquer contagem divergir do manifesto, `RAISE EXCEPTION` aborta integralmente a transação sem deixar estado parcial no banco) e exclusão sequencial em `auth.users` somente após o commit relacional.

---

## 7. Evolução v1.1 (18/12/2026) — Movimentação Visual entre Pastos (Drag and Drop)

### 7.1. Arquitetura e Reutilização (Zero Alteração Estrutural no Banco)
- **Zero alterações de DDL / migrations:** a tabela `public.animais` já possui `idx_animais_pasto_id` e `idx_animais_mae_id`, e `public.movimentacoes` já possui RLS, `chave_idempotencia` única e a RPC atômica `public.ger_registrar_movimentacao(p_animal_id, p_pasto_destino_id, p_chave_idempotencia, p_data_movimentacao, p_pasto_origem_esperado_id)`. Nenhuma tabela, policy ou regra paralela foi criada.
- **Carregamento eficiente por pasto (`src/lib/movimentacoes/pastureLoader.ts`):** ao selecionar qualquer pasto em uma coluna, `fetchAnimalsByPasture` consulta exclusivamente `.eq('pasto_id', pastoId)` em blocos de `1.000` registros (`count: 'exact'`, concorrência limitada a `3` lotes paralelos para pastos acima de `1.000` animais), com controle de sequência monotônica anti-race-condition e resolução em lote (`.in('id', chunk)`) dos números maternos de animais solteiros (zero N+1).
- **Reconciliação segura pós-timeout / falha de comunicação:** `executeVisualMovementRpc` (timeout de `15s`) + `verifyMovementByIdempotencyKey` consultam `public.movimentacoes` pela mesma `chave_idempotencia` e a localização atual em `public.animais` antes de liberar nova tentativa, evitando duplicidade em cenários inconclusivos (`T13`, `T32`).

### 7.2. Componentes Frontend (Brasa Design System)
- [`src/lib/movimentacoes/visual.ts`](./src/lib/movimentacoes/visual.ts): agrupamento de matrizes com suas crias ao pé, contagem total exata (incluindo crias agrupadas), ordenação determinística, pesquisa multi-termo com suporte a crias agrupadas e validações de destino.
- [`src/components/movimentacoes/SearchablePastureCombobox.tsx`](./src/components/movimentacoes/SearchablePastureCombobox.tsx): combobox pesquisável acessível (`ARIA combobox/listbox`, teclado e mouse) exibindo `FAZENDA — PASTO` via ID interno para eliminar ambiguidades.
- [`src/components/movimentacoes/CompactAnimalCard.tsx`](./src/components/movimentacoes/CompactAnimalCard.tsx): cartão compacto de alta densidade (`47px` colapsado, `2` linhas), sem fotos/avatares/UUIDs completos, com badge expansível de crias ao pé, interceptação educativa ao tentar mover cria isoladamente (`T08`) e botão acessível `→ / ←` como alternativa por teclado/toque ao arraste.
- [`src/components/movimentacoes/VirtualizedAnimalList.tsx`](./src/components/movimentacoes/VirtualizedAnimalList.tsx): lista virtualizada em `O(log N)` compatível com Drag and Drop nativo, altura dinâmica para cartões expandidos, preservação do nó arrastado durante rolagem e suporte a `5.000+` animais com apenas `18–27` nós DOM ativos.
- [`src/components/movimentacoes/ConfirmTransferModal.tsx`](./src/components/movimentacoes/ConfirmTransferModal.tsx): modal compacto de confirmação no padrão Brasa exibindo animal, origem, destino, data atual, total envolvido em `--f-numeros` (`tabular-nums`), crias acompanhantes e fluxo de reconciliação de erro.
- [`src/components/movimentacoes/MovimentacaoVisualBoard.tsx`](./src/components/movimentacoes/MovimentacaoVisualBoard.tsx) integrado em [`src/app/movimentacoes/MovimentacoesClient.tsx`](./src/app/movimentacoes/MovimentacoesClient.tsx) como nova aba **Movimentação visual entre pastos**, mantendo 100% intactas as abas **Animais e localização atual**, **Histórico de movimentações** e o modal **Nova movimentação**.
- **Relatório Consolidado e Evidências:** [`GER_SPEC07_MOVIMENTACAO_VISUAL_REPORT.md`](./GER_SPEC07_MOVIMENTACAO_VISUAL_REPORT.md) e [`docs/evidencias-spec07-visual/`](./docs/evidencias-spec07-visual/).
