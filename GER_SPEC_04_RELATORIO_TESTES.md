# GER — SPEC-04 — Relatório de Testes e Evidências

**Data:** 14/12/2026  
**Escopo:** **SPEC-04 — Matrizes e Numeração Sequencial**  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Status Final da SPEC-04:** **IMPLEMENTADA E TESTADA — AGUARDANDO HOMOLOGAÇÃO MANUAL DO PROPRIETÁRIO** *(não declarada homologada antes da validação manual)*

---

## 1. Resumo Executivo

A etapa contemplou, em sequência rigorosamente controlada:

1. **Encerramento formal da SPEC-03:** homologação manual de `14/12/2026` documentada em [`GER_SPEC_03_HOMOLOGACAO_FINAL.md`](./GER_SPEC_03_HOMOLOGACAO_FINAL.md) (incluindo limites de escopo e nova linha de base oficial com os cadastros do proprietário).
2. **Gate de liberação da SPEC-04:** todos os **10 critérios aprovados (`10/10 PASS`)** antes de qualquer intervenção técnica.
3. **Implementação completa da SPEC-04:** criação da tabela `public.contador_matriz`, extensão das validações e regras em `public.animais`, ativação da tela `MATRIZES` (`/matrizes`), seletores mínimos, rotinas transacionais internas exclusivas para a SPEC-05, interface Desktop Only no padrão Brasa Design System e integração de auditoria.
4. **Validação real ponta-a-ponta:** `pnpm typecheck`, `pnpm lint` (`0` warnings) e `pnpm build` aprovados (`exit 0`); bateria automatizada `verify_spec04.mjs` concluída com **25 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN** + verificação SQL direta isolada para alocação interna (`850 -> 851`), bloqueio paralelo real `FOR UPDATE` (`852` e `853`) e rollback atômico (`T04.06`); `27` capturas visuais em [`docs/evidencias-spec04/`](./docs/evidencias-spec04/); `0` novos alertas de segurança nos Advisors; preservação **100%** dos dados oficiais após limpeza cirúrgica.

---

## 2. Resultado do Encerramento da SPEC-03 e Gate de Liberação

- **Encerramento da SPEC-03:** formalizado em [`GER_SPEC_03_HOMOLOGACAO_FINAL.md`](./GER_SPEC_03_HOMOLOGACAO_FINAL.md) registrando os itens `3.1` a `3.8` confirmados pelo proprietário (`PASS`), os limites da homologação manual (`3.9`), `8/8` migrations sincronizadas e ausência de contornos residuais nas limpezas anteriores.
- **Gate da SPEC-04 (`10/10 PASS`):** SPECs 00–02 preservadas (`PASS`), SPEC-03 encerrada (`PASS`), homologação documentada (`PASS`), migrations sincronizadas (`PASS`), ausência de regressões (`PASS`) e de bloqueios de segurança (`PASS`), linha de base oficial preservada (`PASS`), auditoria íntegra (`PASS`), documentação atualizada (`PASS`) e dependências satisfeitas (`PASS`).

---

## 3. Escopo Oficial, Requisitos Atendidos e Regras de Negócio Implementadas

Todos os requisitos e critérios `T04.01`..`T04.08` de [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) foram atendidos sem antecipação da SPEC-05+:

- **Cadastro inicial manual de matrizes existentes (`/matrizes`):**
  - Número próprio inteiro positivo obrigatório e único (`numero_matriz > 0`, `idx_animais_numero_matriz_unique`), sexo fixo `F`, categoria fixa `MATRIZ`, origem fixa `LEGADO`, raça ativa (`raca_id`) e pasto atual ativo (`pasto_id`).
  - Campos legados opcionais (`dia_nascimento`/`mes_nascimento` com `29/02` aceito sem ano; `mes_matriz`/`ano_matriz` completos e não futuros; `mae_id` opcional), sem exigir partos passados e sem fabricar datas desconhecidas (`RN02`, `RN03`, `RN05`).
  - Cadastro fora de ordem permitido (`T04.03`) sem reduzir o contador; cadastro manual acima do contador eleva-o atomicamente na mesma transação (`T04.02`).
- **Contador global monotônico (`public.contador_matriz`):**
  - Chave única `'GLOBAL'`, nunca configurável abaixo de `greatest(ultimo_numero_atual, max(numero_matriz))` (`RN03`).
  - Protegido contra `INSERT`/`UPDATE`/`DELETE` diretos pela API; configuração exclusiva por administrador ativo via `ger_configurar_contador_matriz` com auditoria (`CONFIGURACAO_CONTADOR_MATRIZ`).
- **Rotinas internas transacionais preparadas para a SPEC-05 (não expostas à UI/API):**
  - `private.alocar_proximo_numero_matriz()` com lock `FOR UPDATE` em `public.contador_matriz` + verificação defensiva + constraint `UNIQUE` (sem `max + 1` desprotegido).
  - `private.promover_femea_para_matriz()` com contrato exclusivo `SPEC05_PRIMEIRO_PARTO`, validação de sexo `F` (`T04.07`), preservação integral de `id`, `mae_id`, `raca_id`, `pasto_id` e histórico, idempotência e atomicidade em rollback (`T04.06`).
  - **Ausência de botão de promoção manual** na interface e bloqueio integral de promoção direta via API (`T04.08`, `RN04`).

---

## 4. Arquivos Criados e Modificados

### Criados
- [`GER_SPEC_03_HOMOLOGACAO_FINAL.md`](./GER_SPEC_03_HOMOLOGACAO_FINAL.md) *(encerramento formal da SPEC-03 e gate)*
- [`GER_SPEC_04_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_04_PLANO_IMPLEMENTACAO.md)
- [`GER_SPEC_04_RELATORIO_TESTES.md`](./GER_SPEC_04_RELATORIO_TESTES.md) *(este documento)*
- [`supabase/migrations/20261214191416_spec04_matrizes_numeracao.sql`](./supabase/migrations/20261214191416_spec04_matrizes_numeracao.sql)
- [`src/lib/matrizes/validation.ts`](./src/lib/matrizes/validation.ts)
- [`src/app/matrizes/page.tsx`](./src/app/matrizes/page.tsx)
- [`src/app/matrizes/MatrizesClient.tsx`](./src/app/matrizes/MatrizesClient.tsx)
- [`docs/evidencias-spec04/`](./docs/evidencias-spec04/) (`27` capturas PNG Desktop Only)

### Modificados
- [`src/types/database.types.ts`](./src/types/database.types.ts) (regenerado a partir do PostgreSQL após migration da SPEC-04)
- [`src/lib/auth/permissions.ts`](./src/lib/auth/permissions.ts) (tela `MATRIZES` → `/matrizes` em `IMPLEMENTED_SCREENS`)
- [`src/lib/auth/validation.ts`](./src/lib/auth/validation.ts) (`/matrizes` em `ALLOWED_INTERNAL_PATHS`)
- [`src/components/shell/AppShell.tsx`](./src/components/shell/AppShell.tsx) (ícone `Award` para `MATRIZES`, preservando `CowIcon` e `logo-GER.png`)
- [`src/app/page.tsx`](./src/app/page.tsx) (fase `SPEC-04`, atalho/contagem dinâmica `Matrizes e Numeração` e `break-all` em e-mail)
- [`src/app/animais/AnimaisClient.tsx`](./src/app/animais/AnimaisClient.tsx) (legendas atualizadas para refletir SPEC-04 ativa e promoção em SPEC-05)
- [`src/app/usuarios/UsuariosClient.tsx`](./src/app/usuarios/UsuariosClient.tsx) (formatação de `numero_matriz` e `CONTADOR_MATRIZ` na auditoria)
- [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md), [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md), [`docs/GER_ARQUITETURA_E_MODELO_DADOS.md`](./docs/GER_ARQUITETURA_E_MODELO_DADOS.md), [`README.md`](./README.md)

### Preservados
- [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md), `.env.local` e todas as migrations históricas (`spec00` a `spec03`).

---

## 5. Migrations, Modelo de Dados, RPCs e Matriz de Permissões

### Migrations Sincronizadas (`9/9`)
Confirmadas idênticas entre [`supabase/migrations/`](./supabase/migrations/) e o projeto remoto `fkyfeattdaixdwizigbg`:
1. `20261211205229_spec00_fundacao_autenticacao.sql`
2. `20261211214006_spec01_usuarios_perfis_permissoes.sql`
3. `20261211214204_spec01_rls_performance_refinement.sql`
4. `20261213200020_spec01_rev_auth_sem_email_reset_admin.sql`
5. `20261213203214_spec01_rev_sessao_imediata.sql`
6. `20261214021726_spec02_cadastros_basicos.sql`
7. `20261214023837_spec02_normalize_whitespace_fix.sql`
8. `20261214154357_spec03_cadastro_animais.sql`
9. `20261214191416_spec04_matrizes_numeracao.sql` *(nova — SPEC-04)*

### Estruturas, Triggers, Funções e RPCs da SPEC-04
- **Tabela `public.contador_matriz`:** `chave` (`'GLOBAL'`), `ultimo_numero` (`integer >= 0`), `updated_by` (FK `usuarios`, índice `idx_contador_matriz_updated_by`), `created_at`, `updated_at`; RLS `SELECT` para tela `MATRIZES`, zero `INSERT`/`UPDATE`/`DELETE` para API.
- **`public.animais`:** adicionada `animais_matriz_numero_obrigatorio_check`; atualizada policy única `animais_select_authorized` para incluir `(usuario_tem_tela('MATRIZES') AND categoria = 'MATRIZ')` sem vazar `SOLTEIRO`/`BEZERRO_AO_PE`.
- **Auditoria & Catálogo:** tela `MATRIZES` ativada (`implementada = true`, `somente_admin = false`); eventos `CRIACAO_MATRIZ`, `PROMOCAO_MATRIZ` e `CONFIGURACAO_CONTADOR_MATRIZ` habilitados em `auditoria_acesso`.
- **Triggers atualizados:** `private.prepare_animal()` (`SECURITY INVOKER`, valida número positivo de matriz e par `mes_matriz`/`ano_matriz` não futuro) e `private.audit_animal()` (`SECURITY DEFINER`, diferencia `CRIACAO_MATRIZ` e `PROMOCAO_MATRIZ`).
- **Funções internas exclusivas SPEC-05 (ZERO grant a `public`/`anon`/`authenticated`):** `private.alocar_proximo_numero_matriz()` e `private.promover_femea_para_matriz(uuid, smallint, smallint, text)`.
- **Lógicas privilegiadas em `private.*` + Wrappers `SECURITY INVOKER` em `public` (`SET search_path = ''`):**
  - `ger_configurar_contador_matriz(integer)` *(somente Admin ativo)*
  - `ger_cadastrar_matriz_existente(integer, uuid, uuid, smallint, smallint, smallint, smallint, uuid)` *(tela `MATRIZES`)*
  - `ger_atualizar_dados_basicos_matriz(uuid, uuid, smallint, smallint)` *(tela `MATRIZES`)*
  - `ger_listar_racas_seletor_matrizes()` e `ger_listar_pastos_seletor_matrizes()` *(tela `MATRIZES`)*

### Matriz de Permissões Verificada
| Perfil / Estado | `/matrizes` | `contador_matriz` (`SELECT`) | `animais` (`SELECT`) | Cadastrar / Editar Matriz | `ger_configurar_contador_matriz` | Promoção Interna |
|---|---|---|---|---|---|---|
| Anônimo / Pendente / Bloqueado / Troca Obrigatória | Bloqueado (`307`) | Negado (`42501` / `0`) | `0` | Negado (`42501`) | Negado (`42501`) | Inacessível (`404` / `42501`) |
| Operador sem `MATRIZES` (incl. só `ANIMAIS`) | `/acesso-negado` (`307`) | `0` linhas | Conforme tela | Negado (`42501`) | Negado (`42501`) | Inacessível (`404`) |
| Operador com `MATRIZES` (não admin) | Permitido (`200`) | Permitido (`GLOBAL`) | Apenas `MATRIZ` | Permitido | Negado (`42501`) | Inacessível (`404`) |
| Administrador Ativo | Permitido (`200`) | Permitido (`GLOBAL`) | Integral | Permitido | Permitido (`ADMIN_UI`) | Reservada à SPEC-05 |

---

## 6. Matriz Completa de Testes Executados (`26/26 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)

Composta pelos **25 testes reais automatizados** (`verify_spec04.mjs`, `task-706`, contra `next start` + Supabase `fkyfeattdaixdwizigbg` + Chrome headless CDP) mais o **teste SQL transacional controlado de rollback atômico (`T04.06`)** e bloqueio paralelo `FOR UPDATE` (`T04.05`) executados diretamente no PostgreSQL:

| ID | Categoria | Descrição | Resultado | Evidência Real Observada |
|---|---|---|---|---|
| `SEC-04-01` | Segurança | Anônimo (`anon`) bloqueado em `contador_matriz`, RPCs e seletores | **PASS** | `SELECT`, `ger_cadastrar_matriz_existente`, `ger_configurar_contador_matriz` e seletores retornaram `SQLSTATE 42501`. |
| `SEC-04-02` | Segurança | Rota `/matrizes` sem sessão redireciona para `/login` | **PASS** | `GET /matrizes` sem cookies retornou `307 -> /login?next=%2Fmatrizes`. |
| `SEC-04-03` | Segurança | `PENDENTE`, `BLOQUEADO` e `trocar_senha_obrigatorio` bloqueados | **PASS** | `GET /matrizes` retornou `307` para `/pendente`, `/bloqueado` e `/redefinir-senha`; `contador_matriz = 0` e RPC `= 42501`. |
| `SEC-04-04` | Segurança | Operadores sem `MATRIZES` (`PASTOS` e `ANIMAIS`) bloqueados | **PASS** | `GET /matrizes` retornou `307 /acesso-negado`; `contador_matriz = 0`; RPC e seletores `= 42501`. |
| `SEC-04-05` | Segurança | Operador apenas `MATRIZES` isolado em matrizes e seletores mínimos | **PASS** | `/matrizes = 200`; `/animais` e `/pastos = 307`; `SELECT` direto `pastos/racas = 0`; zero `SOLTEIRO` vazado em `animais`; `ger_configurar_contador_matriz = 42501`. |
| `T04.01` | Funcional | Contador `850` gera `851` em rotina isolada + piso monotônico | **PASS** | Contador ajustado para `850`, redução `849` rejeitada (`23514`), e `private.promover_femea_para_matriz` alocou `numero_matriz = 851` e elevou contador para `851` em teste SQL isolado. |
| `T04.02` | Funcional | Cadastro manual `900` eleva contador atomicamente | **PASS** | `ger_cadastrar_matriz_existente(900)` gravou matriz `79364089` e elevou `contador_matriz.ultimo_numero` de `850` para `900`. |
| `T04.03` | Funcional | Cadastro fora de ordem `125` não reduz contador | **PASS** | Matriz `125` gravada com datas desconhecidas preservadas `NULL` e contador mantido em `900`. |
| `T04.04` | Integridade | Duplicidade de número de matriz rejeitada | **PASS** | Segunda inclusão com `numero_matriz = 900` rejeitada com `SQLSTATE 23505`. |
| `T04.05` | Concorrência | Operações simultâneas geram alocações distintas sem colisão | **PASS** | Lock SQL paralelo `FOR UPDATE` em duas sessões gerou `852` (após `pg_sleep(1.5)`) e `853`; HTTP simultâneo (`905×2` -> 1 sucesso / 1 `23505`; `908+912` -> contador final `912`). |
| `T04.06` | Atomicidade | Rollback não deixa promoção parcial nem número vazado | **PASS** | Em subtransação SQL com erro forçado após `private.promover_femea_para_matriz`, fêmea permaneceu `SOLTEIRO` com `numero_matriz IS NULL`, contador permaneceu `851` e nenhuma auditoria `PROMOCAO_MATRIZ` persistiu. |
| `T04.07` | Integridade | Macho não pode ser matriz (criação, edição ou promoção) | **PASS** | Tentativa de alterar `sexo = 'M'` na matriz `900` e promoção SQL de macho rejeitadas (`SQLSTATE 23514`). |
| `T04.08` | Segurança | Promoção direta e mutações genéricas bloqueadas | **PASS** | `INSERT`/`UPDATE`/`DELETE` diretos em `animais` e `contador_matriz` retornaram `42501`; `promover_femea_para_matriz` retornou `PGRST202` na API (`404`), `false` em `has_function_privilege` e `42501` fora do contrato SPEC-05. |
| `VAL-04-01` | Validação | Rejeição de `<= 0`, `30/02`, data matriz parcial/futura e FK inativa | **PASS** | `numero_matriz = 0` (`22023`), `30/02` (`23514`), mês matriz sem ano (`23514`), `01/2027` futuro (`23514`) e raça/pasto inativos (`22023`) rejeitados. |
| `UI-04-01` | E2E UI | Login no navegador e Dashboard `SPEC-04` | **PASS** | Login real exibiu fase `SPEC-04` e cards `Cadastro de Animais` e `Matrizes e Numeração`. |
| `UI-04-02` | E2E UI | Contador, cadastro `950` (`29/02`), Ficha, edição básica e reload | **PASS** | Contador rejeitou `< piso`, salvou `920`; cadastro rejeitou `900` duplicado; gravou `950` (`29/02`, `05/2020`, sem botão promover/excluir), editou raça/`14/08` e persistiu pós-reload. |
| `UI-04-03` | E2E UI | Paginação, filtros e busca por nº de matriz | **PASS** | Paginação `Página 1 de 2 ↔ 2 de 2`, filtros por Raça/Pasto e busca `950` validados. |
| `UI-04-04` | Permissões UI | Menu, Dashboard e `/matrizes` de operador restrito | **PASS** | Menu exibiu `["Início", "Matrizes"]`, `/` ocultou `Cadastro de Animais` e `/matrizes` ocultou `Configurar contador`. |
| `AUD-04-01` | Auditoria | Auditoria gravada, exibida em `/usuarios` e imutável | **PASS** | `CRIACAO_MATRIZ`, `EDICAO_ANIMAL` e `CONFIGURACAO_CONTADOR_MATRIZ` exibidos formatados; `UPDATE`/`DELETE` `= 42501`. |
| `VIS-04-01` | Desktop Only | Homologação visual nas 5 resoluções desktop | **PASS** | `27` PNGs gerados em `docs/evidencias-spec04/`, `scrollWidth <= clientWidth`, 6 pills sem quebra em `1280×720` e `0` erros JS/console. |
| `REG-04-01` | Regressão 00 | Login inválido e invalidação imediata de sessão em `/matrizes` | **PASS** | Senha inválida rejeitada no Auth; após revogação, `ger_sessao_atual_valida = false` e `GET /matrizes = 307 -> /login`. |
| `REG-04-02` | Regressão 01 | Proteção de `Administrador` e perfil em uso | **PASS** | `ger_excluir_perfil` bloqueou `PROTECTED_PROFILE` e `PROFILE_IN_USE`; `/perfis` listou `Matrizes` e ocultou SPECs `05–09`. |
| `REG-04-03` | Regressão 02 | Pastos homônimos, duplicidade `23505` e vacinas | **PASS** | Pastos homônimos em fazendas distintas aceitos, duplicidade `23505` e vacina salva. |
| `REG-04-04` | Regressão 03 | Solteiros M/F, `29/02`, edição básica e trava estrutural | **PASS** | Solteiros criados e editados mantendo `29/02`; tentativa direta de promover solteira retornou `42501`. |
| `REG-04-05` | Preservação | Contas oficiais, catálogos e 3 animais do proprietário | **PASS** | `Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`, `ANGUS`, `NELORE`, `PASTO NELORES VACAS`, `FEBRE AFTOSE AMARELA` e os 3 animais oficiais preservados. |
| `REG-04-06` | Regressão 00 | Logout CSRF-safe (`Origin`) | **PASS** | `POST /auth/logout` retornou `403` para `Origin` externa e `303` para origem válida. |

---

## 7. Compilação, Varredura de Segredos e Advisors

- **`pnpm typecheck` (`tsc --noEmit`):** **PASS** (exit `0` após última edição).
- **`pnpm lint` (`eslint`):** **PASS** (exit `0`, `0` warnings).
- **`pnpm build` (`next build`):** **PASS** (exit `0`; `/matrizes` compilada como rota dinâmica `ƒ /matrizes`).
- **Varredura de segredos em `src/` e `.next/static/`:** **PASS** (nenhuma chave secreta exposta no bundle cliente; uso restrito a `src/lib/supabase/admin.ts` server-only).
- **Security Advisors (`get_advisors` pós-SPEC-04 e pós-limpeza):** exatamente os `3` `WARN` pré-existentes da plataforma (`public.rls_auto_enable()` ×2 + `auth_leaked_password_protection` exclusivo Pro+); **`0` novos alertas nos objetos do GER**.
- **Performance Advisors (`get_advisors` pós-limpeza):** **`0` `multiple_permissive_policies`**, **`0` `unindexed_foreign_keys`**, **`0` `auth_rls_initplan`**; apenas `2` `INFO unused_index` (`idx_pastos_ativo_fazenda_nome`, `idx_animais_categoria_sexo_pasto`).

---

## 8. Evidências Visuais Desktop Only (`docs/evidencias-spec04/`)

`27` capturas PNG geradas em Chrome headless (`next start`) nas 5 resoluções desktop oficiais (`1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440`) e inspecionadas:
- `inicio-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `matrizes-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `animais-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `perfis-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `matrizes-modal-contador-1366x768.png`, `matrizes-modal-nova-1366x768.png`, `matrizes-ficha-1366x768.png`, `matrizes-modal-editar-1366x768.png`
- `matrizes-operador-1366x768.png`, `perfis-modal-spec04-1366x768.png`, `usuarios-auditoria-spec04-1366x768.png`

---

## 9. Preservação dos Dados Oficiais (Pré × Pós-Execução)

Limpeza cirúrgica executada exclusivamente pelos UUIDs do manifesto `cleanup_manifest_spec04.json` e usuários de Auth temporários, restaurando `contador_matriz.ultimo_numero = 0` (`updated_by = NULL`) sem `TRUNCATE` ou reset:

| Entidade | Pré-Execução (14/12/2026) | Pós-Execução (14/12/2026) | Preservação |
|---|---|---|---|
| `auth.users` / `public.usuarios` | `3` (`Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`) | `3` (mesmos IDs e status) | **100%** |
| `public.perfis` | `1` (`Administrador` protegido) | `1` (`Administrador` protegido) | **100%** |
| `public.pastos` | `1` (`PASTO NELORES VACAS` / `FAZENDA BOA VISTA`) | `1` (mesmo UUID e dados) | **100%** |
| `public.racas` | `2` (`ANGUS`, `NELORE`) | `2` (mesmos UUIDs e dados) | **100%** |
| `public.vacinas` | `1` (`FEBRE AFTOSE AMARELA`) | `1` (mesmo UUID e dados) | **100%** |
| `public.animais` | `3` (`#94009FFE`, `#46472CDF`, `#0A3391E0`) | `3` (mesmos UUIDs e dados) | **100%** |
| `public.contador_matriz` | *(criada na SPEC-04 = `0`)* | `1` (`GLOBAL`, `ultimo_numero = 0`) | **100%** |
| `public.auditoria_acesso` | `17` eventos oficiais | `17` (exatamente os mesmos 17 UUIDs) | **100%** |

---

## 10. Pendências, Riscos e Limitações

- **Pendências pré-produção mantidas:** `PEND-00-04` (`NEXT_PUBLIC_SITE_URL` / `Site URL`), mitigação recomendada em `/auth/v1/recover` (*Send Email Auth Hook* no plano Free) e `auth_leaked_password_protection` (exclusivo Pro+, mitigável por política compensatória antes da produção). `PEND-01-01` mantida **RESOLVIDA**.
- **Limitações intencionais até a SPEC-05:** a alocação automática (`private.alocar_proximo_numero_matriz`) e a promoção no primeiro parto (`private.promover_femea_para_matriz`) estão implementadas, testadas no banco e devidamente isoladas; o registro de partos e bezerros ao pé pertence exclusivamente à **SPEC-05** (não iniciada).
- **Atenção operacional para homologação manual:** caso o proprietário deseje cadastrar matrizes com número definido durante a homologação manual, lembrar que o contador global é **monotônico** (ao configurar ou elevar o contador para um número de teste alto e depois manter essa matriz, o próximo número sequencial seguirá a partir desse patamar).

---

## 11. Checklist para Homologação Manual pelo Proprietário

- [ ] Acessar `/login` com a conta oficial `Paulo Tillmann` e conferir no Dashboard (`/`) a fase `SPEC-04` e os cards **Cadastro de Animais** e **Matrizes e Numeração**.
- [ ] Acessar `/matrizes` pelo menu superior ou dock lateral.
- [ ] Clicar em **Configurar contador**, tentar informar um valor abaixo do piso atual (confirmar bloqueio monotônico) e opcionalmente ajustar para um número inicial desejado (ou cadastrar diretamente as matrizes reais do rebanho).
- [ ] Clicar em **Nova matriz**, cadastrar uma matriz existente com número próprio positivo, raça (ex.: `ANGUS` ou `NELORE`), pasto (`PASTO NELORES VACAS`), dia/mês de nascimento opcional (ex.: `29/02` ou em branco) e mês/ano que virou matriz opcional; confirmar persistência após recarregar a página.
- [ ] Tentar cadastrar outra matriz com o **mesmo número** e confirmar a rejeição por duplicidade.
- [ ] Confirmar que o cadastro de uma matriz **acima** do contador eleva o indicador **Contador Global** e que o cadastro **abaixo** (fora de ordem) mantém o contador intacto.
- [ ] Abrir a **Ficha da Matriz** lateral, confirmar UUID permanente, número próprio, ausência de botão de exclusão física e ausência de botão de promoção manual.
- [ ] Testar **Editar dados básicos**, confirmando que apenas **Raça** e **Dia/Mês de nascimento** são editáveis (enquanto número de matriz, sexo, categoria, pasto e mês/ano de matriz permanecem protegidos).
- [ ] Testar os filtros por origem, raça, pasto e pesquisa textual, bem como ordenação na tabela.
- [ ] Em `/usuarios` → `Auditoria de Acesso`, confirmar os registros `CRIACAO_MATRIZ`, `CONFIGURACAO_CONTADOR_MATRIZ` e `EDICAO_ANIMAL`.
- [ ] Confirmar a homologação manual da **SPEC-04** e autorizar expressamente o avanço para a **SPEC-05 — Nascimento e Bezerro ao Pé**.
