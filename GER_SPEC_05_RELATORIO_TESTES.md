# GER — SPEC-05 — Relatório de Testes e Evidências

**Data:** 14/12/2026 *(atualizado em 15/12/2026 após investigação `GER-SPEC05-DIV-01`)*  
**Escopo:** **SPEC-05 — Nascimento e Bezerro ao Pé**  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Status Final da SPEC-05:** **INVESTIGAÇÃO E EVENTUAL CORREÇÃO CONCLUÍDAS — AGUARDANDO REVALIDAÇÃO MANUAL DO PROPRIETÁRIO** *(não declarada homologada antes da revalidação manual)*

---

## 1. Resumo Executivo

A execução contemplou, na ordem estrita autorizada:

1. **Encerramento formal da SPEC-04:** homologação manual de `14/12/2026`, reconciliação factual do contador global (`965`), limites da homologação e nova linha de base oficial consolidados em [`GER_SPEC_04_HOMOLOGACAO_FINAL.md`](./GER_SPEC_04_HOMOLOGACAO_FINAL.md).
2. **Gate de liberação da SPEC-05:** todos os **10 critérios aprovados (`10/10 PASS`)** antes do início da SPEC-05.
3. **Implementação completa da SPEC-05:** criação das tabelas `public.partos` e `public.crias_parto`, extensão controlada de `public.animais` (`chave_idempotencia` e mãe obrigatória em `BEZERRO_AO_PE`), ativação da tela `NASCIMENTOS` (`/nascimentos`), reutilização transacional de `private.promover_femea_para_matriz` / `private.alocar_proximo_numero_matriz` no 1º parto, suporte a gêmeos e idempotência, cadastro inicial de cria legada ao pé sem fabricação de parto/data, derivação em tempo real do status `Com/Sem bezerro ao pé` e interface Desktop Only Brasa Design System.
4. **Validação técnica e real ponta-a-ponta:** `pnpm typecheck`, `pnpm lint` (`0` warnings) e `pnpm build` aprovados (`exit 0`, rota dinâmica `ƒ /nascimentos`); **26 testes executados (`26 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)**, sendo **23** via bateria real `verify_spec05.mjs` (`next start` + Supabase + Chrome headless CDP) e **3** via subtransação SQL isolada com `ROLLBACK` (`T05.01`, `T05.03`, `T05.04` + checagem de privilégios `private.*`); `33` evidências visuais em [`docs/evidencias-spec05/`](./docs/evidencias-spec05/); `0` novos alertas nos Advisors; **100%** dos dados oficiais e do contador `965` preservados após limpeza cirúrgica.

---

## 2. Resultado do Encerramento da SPEC-04 e Gate de Liberação

- **Encerramento formal da SPEC-04 ([`GER_SPEC_04_HOMOLOGACAO_FINAL.md`](./GER_SPEC_04_HOMOLOGACAO_FINAL.md)):** itens `3.1`–`3.6` confirmados manualmente pelo proprietário (`PASS`); reconciliação `3.7` comprovando que `950` decorreu de estado em aba de navegador anterior enquanto o banco passou legitimamente `0 -> 960` em `19:45:03.386268Z` e `960 -> 965` com a Matriz `965` em `19:46:00.063621Z`; `9/9` migrations sincronizadas e zero contornos residuais.
- **Gate da SPEC-05 (`10/10 PASS`):** SPECs `00–03` preservadas, SPEC-04 encerrada, homologação documentada, contador consistente (`965 == max 965`), Matriz `965` e demais dados oficiais preservados, migrations sincronizadas, zero regressões, zero bloqueios nos Advisors, auditoria íntegra (`19/19`) e dependências satisfeitas.

---

## 3. Fluxograma Funcional Simplificado (Nascimento e 1º Parto)

```mermaid
flowchart TD
  A["Usuário autorizado acessa /nascimentos"] --> B["Clica em Registrar nascimento e escolhe Mãe, Data completa e Cria(s)"]
  B --> C{"Chave de idempotência já processada?"}
  C -- "Sim" --> D["Retorna parto existente sem duplicar cria ou contador"]
  C -- "Não" --> E["Banco trava mãe (FOR UPDATE) e valida sexo='F', categoria e histórico"]
  E --> F{"Mãe é fêmea SOLTEIRO (1º parto)?"}
  F -- "Sim" --> G["Trava contador_matriz (FOR UPDATE) -> Aloca próximo número (ex.: 965 -> 966)"]
  G --> H["Promove mãe para MATRIZ (preserva UUID/pasto e grava mês/ano do parto)"]
  F -- "Não (já é MATRIZ)" --> I["Preserva o nº próprio atual da matriz sem mexer no contador"]
  H --> J["Cria 1 registro em partos (data completa)"]
  I --> J
  J --> K["Cria 1..N bezerros em animais (BEZERRO_AO_PE, NASCIMENTO, pasto da mãe, dia/mês) + crias_parto"]
  K --> L{"Falha em alguma cria?"}
  L -- "Sim" --> M["ROLLBACK total: nada é gravado e contador não avança"]
  L -- "Não" --> N["COMMIT: audita REGISTRO_NASCIMENTO (+ PROMOCAO_MATRIZ) e deriva status Com bezerro ao pé"]
```

---

## 4. Escopo Oficial, Requisitos Atendidos e Regras de Negócio

Todos os critérios `T05.01`..`T05.07` e regras `RN01`, `RN02`, `RN04`, `RN05`, `RN06`, `RN10` de [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) foram implementados sem antecipação da SPEC-06+:

- **Parto / Nascimento com data completa (`ger_registrar_nascimento`):**
  - Cria UUID próprio e imutável para cada cria em `public.animais` (`categoria = 'BEZERRO_AO_PE'`, `origem_cadastro = 'NASCIMENTO'`), vincula à mãe (`mae_id`), deriva `dia_nascimento` e `mes_nascimento` da `data_parto`, **herda obrigatoriamente `pasto_id = mae.pasto_id` no PostgreSQL** (inclusive se o pasto tiver sido inativado após o cadastro da mãe) e não atribui numeração de matriz a machos nem a crias recém-nascidas (`RN01`).
  - **1º parto de fêmea solteira (`T05.01`):** chama `private.promover_femea_para_matriz(..., 'SPEC05_PRIMEIRO_PARTO')` na mesma transação, promovendo uma única vez mesmo em gêmeos (`T05.03`).
  - **Parto posterior (`T05.02`):** preserva o `numero_matriz` original da matriz.
  - **Atomicidade (`T05.04`):** erro em qualquer cria reverte parto, crias anteriores, promoção da mãe, `contador_matriz` e auditoria.
  - **Idempotência (`T05.05`):** proteção dupla via `pg_advisory_xact_lock` + índice único `idx_partos_chave_idempotencia_unique` e `chaveIdempotencia` no modal.
- **Cria legada já ao pé (`ger_cadastrar_cria_legada_ao_pe` — `T05.06`):**
  - Exige matriz existente (`MATRIZ`), herda `pasto_id`, aceita `dia_nascimento`/`mes_nascimento` nulos sem fabricar data nem gerar registro sintético em `public.partos`.
- **Status derivado (`T05.07`):**
  - Derivado dinamicamente de `animais` (`categoria = 'BEZERRO_AO_PE' AND mae_id = matriz.id`) e exibido em `/nascimentos`, `/matrizes` e `/animais`.
- **Fora de escopo respeitado:** nenhum desmame (`SPEC-06`), transferência (`SPEC-07`), vacinação (`SPEC-08`) ou controle de prenhez foi implementado.

---

## 5. Arquivos Criados e Modificados

### Criados
- [`GER_SPEC_04_HOMOLOGACAO_FINAL.md`](./GER_SPEC_04_HOMOLOGACAO_FINAL.md) *(encerramento formal da SPEC-04 e gate `10/10`)*
- [`GER_SPEC_05_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_05_PLANO_IMPLEMENTACAO.md)
- [`GER_SPEC_05_RELATORIO_TESTES.md`](./GER_SPEC_05_RELATORIO_TESTES.md) *(este documento)*
- [`supabase/migrations/20261214200147_spec05_nascimento_bezerro_ao_pe.sql`](./supabase/migrations/20261214200147_spec05_nascimento_bezerro_ao_pe.sql)
- [`src/lib/nascimentos/validation.ts`](./src/lib/nascimentos/validation.ts)
- [`src/app/nascimentos/page.tsx`](./src/app/nascimentos/page.tsx)
- [`src/app/nascimentos/NascimentosClient.tsx`](./src/app/nascimentos/NascimentosClient.tsx)
- [`docs/evidencias-spec05/`](./docs/evidencias-spec05/) (`33` capturas PNG Desktop Only)

### Modificados
- [`src/types/database.types.ts`](./src/types/database.types.ts) (regenerado após migration da SPEC-05)
- [`src/lib/auth/permissions.ts`](./src/lib/auth/permissions.ts) (`NASCIMENTOS` → `/nascimentos`)
- [`src/lib/auth/validation.ts`](./src/lib/auth/validation.ts) (`/nascimentos` em `ALLOWED_INTERNAL_PATHS`)
- [`src/components/shell/AppShell.tsx`](./src/components/shell/AppShell.tsx) e [`src/components/icons/CalfIcon.tsx`](./src/components/icons/CalfIcon.tsx) (ícone vetorial dedicado de bezerro na aba/botão Nascimentos, layout de 7 pills ajustado em `1280×720`, `CowIcon` e `logo-GER.png` preservados)
- [`src/app/page.tsx`](./src/app/page.tsx) (fase `SPEC-05` e 3º card `Nascimentos e Crias ao Pé`)
- [`src/app/matrizes/page.tsx`](./src/app/matrizes/page.tsx) e [`src/app/matrizes/MatrizesClient.tsx`](./src/app/matrizes/MatrizesClient.tsx) (badge derivado `Com/Sem bezerro ao pé`)
- [`src/app/animais/AnimaisClient.tsx`](./src/app/animais/AnimaisClient.tsx) (legenda SPEC-05 e remoção de import `Lock` não utilizado)
- [`src/app/usuarios/UsuariosClient.tsx`](./src/app/usuarios/UsuariosClient.tsx) (formatação de auditoria para `REGISTRO_NASCIMENTO` e `CRIACAO_CRIA_LEGADA`)
- [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md), [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md), [`docs/GER_ARQUITETURA_E_MODELO_DADOS.md`](./docs/GER_ARQUITETURA_E_MODELO_DADOS.md), [`README.md`](./README.md)

### Preservados Intactos
- [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md), `.env.local`, `src/components/icons/CowIcon.tsx`, `img/logo-GER.png` e todas as migrations históricas (`spec00`–`spec04`).

---

## 6. Migrations, Modelo de Dados, RPCs e Matriz de Permissões

### Migrations Sincronizadas (`10/10`)
Confirmadas idênticas entre [`supabase/migrations/`](./supabase/migrations/) e o projeto remoto `fkyfeattdaixdwizigbg` (`list_migrations`):
1. `20261211205229_spec00_fundacao_autenticacao.sql`
2. `20261211214006_spec01_usuarios_perfis_permissoes.sql`
3. `20261211214204_spec01_rls_performance_refinement.sql`
4. `20261213200020_spec01_rev_auth_sem_email_reset_admin.sql`
5. `20261213203214_spec01_rev_sessao_imediata.sql`
6. `20261214021726_spec02_cadastros_basicos.sql`
7. `20261214023837_spec02_normalize_whitespace_fix.sql`
8. `20261214154357_spec03_cadastro_animais.sql`
9. `20261214191416_spec04_matrizes_numeracao.sql`
10. `20261214200147_spec05_nascimento_bezerro_ao_pe.sql` *(nova — SPEC-05)*

### Estruturas, Triggers e RPCs da SPEC-05
- **`public.partos`:** `id`, `mae_id`, `data_parto`, `origem`, `promoveu_mae`, `numero_matriz_atribuido`, `chave_idempotencia` (única), `operador_id`, `created_at`; `UNIQUE (mae_id, data_parto)`; RLS `SELECT` via `usuario_tem_tela('NASCIMENTOS')`; zero `INSERT`/`UPDATE`/`DELETE` direto.
- **`public.crias_parto`:** PK `(parto_id, cria_id)`, `cria_id` `UNIQUE`; RLS `SELECT` via `usuario_tem_tela('NASCIMENTOS')`.
- **`public.animais`:** coluna `chave_idempotencia` (`idx_animais_chave_idempotencia_unique`), `animais_bezerro_mae_obrigatoria_check`, policy única `animais_select_authorized` contemplando `(usuario_tem_tela('NASCIMENTOS') AND categoria = 'BEZERRO_AO_PE')`.
- **Triggers e rotinas internas:** `private.prepare_animal()`, `private.audit_animal()`, `private.alocar_proximo_numero_matriz()` (`anon=false`, `authenticated=false`) e `private.promover_femea_para_matriz(...)` (`anon=false`, `authenticated=false`).
- **Lógicas `SECURITY DEFINER` em `private.*` + Wrappers `SECURITY INVOKER` em `public` (`SET search_path = ''`):**
  - `ger_listar_maes_seletor_nascimentos()`
  - `ger_listar_racas_seletor_nascimentos()`
  - `ger_listar_pastos_seletor_nascimentos()`
  - `ger_listar_status_ao_pe_matrizes()`
  - `ger_registrar_nascimento(uuid, date, jsonb, uuid)`
  - `ger_cadastrar_cria_legada_ao_pe(uuid, text, uuid, smallint, smallint, uuid)`

### Matriz de Permissões Verificada
| Perfil / Estado | `/nascimentos` | `partos` / `crias_parto` (`SELECT`) | `animais` (`SELECT`) | Registrar Nascimento / Legado | `alocar` / `promover` internos |
|---|---|---|---|---|---|
| Anônimo / Pendente / Bloqueado / Troca Obrigatória | Bloqueado (`307`) | `0` / `42501` | `0` | Negado (`42501`) | Inacessível (`false` / `404`) |
| Operador sem `NASCIMENTOS` (`PASTOS`, `ANIMAIS`, `MATRIZES`) | `/acesso-negado` (`307`) | `0` | Conforme tela | Negado (`42501`) | Inacessível (`false` / `404`) |
| Operador com `NASCIMENTOS` (não admin) | Permitido (`200`) | Permitido | Apenas `BEZERRO_AO_PE` + seletor mínimo | Permitido | Apenas indiretamente via 1º parto |
| Administrador Ativo | Permitido (`200`) | Integral | Integral | Permitido | Apenas via 1º parto (`ger_registrar_nascimento`) |

---

## 7. Matriz Completa de Testes Executados (`26/26 PASS · 0 FAIL · 0 BLOCKED · 0 NOT RUN`)

Composta pelos **23 testes reais da bateria `verify_spec05.mjs`** (`task-922`, contra `next start` + Supabase `fkyfeattdaixdwizigbg` + Chrome headless CDP) e pelos **3 testes SQL transacionais isolados com `ROLLBACK`** executados diretamente no PostgreSQL (`T05.01`, `T05.03`, `T05.04` + validação de privilégios):

| ID | Categoria | Descrição | Resultado | Evidência Real Observada |
|---|---|---|---|---|
| `SEC-05-01` | Segurança | `anon` bloqueado em `partos`, `crias_parto`, RPCs e seletores | **PASS** | Consultas e RPCs da SPEC-05 retornaram `SQLSTATE 42501`. |
| `SEC-05-02` | Segurança | Rota `/nascimentos` sem sessão redireciona para `/login` | **PASS** | `GET /nascimentos` sem cookies retornou `307 -> /login?next=%2Fnascimentos`. |
| `SEC-05-03` | Segurança | `PENDENTE`, `BLOQUEADO` e `trocar_senha_obrigatorio` bloqueados | **PASS** | `307` para `/pendente`, `/bloqueado` e `/redefinir-senha`; `partos = 0`, `crias_parto = 0`, RPCs `= 42501`. |
| `SEC-05-04` | Segurança | Operadores `PASTOS`, `ANIMAIS` e `MATRIZES` bloqueados em `/nascimentos` | **PASS** | `GET /nascimentos = 307 /acesso-negado`; `partos = 0`, RPCs `= 42501`; status matrizes negado para `ANIMAIS`. |
| `SEC-05-05` | Segurança | Operador apenas `NASCIMENTOS` isolado de cadastros não autorizados | **PASS** | `/nascimentos = 200`; `/animais` e `/matrizes = 307`; `SELECT animais` retornou apenas `BEZERRO_AO_PE`; `pastos = 0`, `contador_matriz = 0`. |
| `T05.01` | Funcional (SQL) | 1º parto promove solteira, aloca próximo nº (`966`), grava `mes/ano` e herda pasto | **PASS** | Subtransação SQL autenticada promoveu solteira para `MATRIZ nº 966` (`12/2026`), preservou UUID e criou `BEZERRO_AO_PE`; rollback limpo devolveu `965`. |
| `T05.02` | Funcional | Parto posterior de matriz existente mantém nº e cria bezerro no pasto da mãe | **PASS** | Parto `961c22d9` em Matriz `11` gravou cria M `fcd5cd46` (`10/12`, `Pasto Alpha`), manteve nº `11` e contador `965`. |
| `T05.03` | Funcional (SQL) | Gêmeos no 1º parto não duplicam promoção da mãe | **PASS** | Parto gemelar criou `2` crias vinculadas ao mesmo `parto_id`, promoveu para `967` e gravou exatamente `1` `PROMOCAO_MATRIZ`. |
| `T05.04` | Atomicidade (SQL) | Erro na 2ª cria reverte parto, 1ª cria, promoção da mãe e contador | **PASS** | Falha simulada na 2ª cria (`23503`) manteve fêmea `SOLTEIRO` (`numero_matriz IS NULL`), `0` partos e contador inalterado. |
| `T05.05` | Idempotência | Reenvio com mesma `chave_idempotencia` não duplica | **PASS** | Reenvio HTTP retornou `idempotente: true` com mesmo `parto_id`/`crias_ids`; reuso da chave em outro parto retornou `23505`. |
| `T05.06` | Funcional | Cria legada ao pé sem data fictícia nem linha em `partos` | **PASS** | Cria `c09dfd93` gravada com `LEGADO`, `dia/mês = NULL`, `0` linhas em `partos`/`crias_parto`; idempotência ok; solteira rejeitada (`23514`). |
| `T05.07` | Funcional | Status derivado `Com/Sem bezerro ao pé` | **PASS** | Matriz `11` e Matriz `12` (`Com bezerro ao pé = true, 1`), Matriz `965` (`Sem bezerro ao pé`, `0`). |
| `T05.08` | Concorrência | Promoções concorrentes geram nºs distintos e bloqueiam dupla promoção da mesma fêmea | **PASS** | Fêmeas distintas receberam `966` e `967` simultaneamente; mesma fêmea teve `1` sucesso (`968`) e `1` rejeição `23505`. |
| `VAL-05-01` | Validação | Negativas, histórico incompatível, CRUD direto e privilégios `private.*` | **PASS** | Mãe inexistente (`P0002`), macho/bezerro/futura/anterior `mes_matriz` (`23514`), duplicata data (`23505`), raça inativa (`22023`), CRUD direto (`42501`), RPC interna (`PGRST202` + `anon/auth_exec = false`). |
| `VAL-05-02` | Integridade | Cria herda pasto atual da mãe mesmo se o pasto foi inativado posteriormente | **PASS** | Parto em Matriz `12` com `Pasto Beta` inativo gravou `pasto_id = 805fdcb8` sem falha. |
| `UI-05-01` | E2E UI | Login no navegador e Dashboard refletindo `SPEC-05` | **PASS** | Fase `SPEC-05` e 3º card `Nascimentos e Crias ao Pé` exibidos corretamente. |
| `UI-05-02` | E2E UI | 1º parto gemelar com promoção (`nº 969`), crias, drawers, reload e cria legada pela UI | **PASS** | `solFE2E` promovida para Matriz `969` com `2` crias, drawers de parto/cria validados pós-reload, modal legado gravado e badge `Com bezerro ao pé` exibido em `/matrizes`. |
| `UI-05-04` | Permissões UI | Menu dinâmico e tela restrita de operador apenas com `NASCIMENTOS` | **PASS** | Menu exibiu apenas `["Início", "Nascimentos"]` e `/nascimentos` carregou sem erros JS. |
| `AUD-05-01` | Auditoria | `REGISTRO_NASCIMENTO`, `PROMOCAO_MATRIZ` e `CRIACAO_CRIA_LEGADA` em `/usuarios` | **PASS** | Eventos exibidos formatados em `/usuarios`; `UPDATE`/`DELETE` em `auditoria_acesso` retornaram `42501`. |
| `VIS-05-01` | Desktop Only | Homologação visual nas 5 resoluções e 7 pills em linha única a `1280×720` | **PASS** | `33` PNGs gerados; `scrollWidth <= clientWidth` em todas as telas/resoluções; 7 pills alinhadas no topo a `1280×720`; `0` erros JS/console. |
| `REG-05-01` | Regressão 00 | Senha inválida e invalidação imediata de sessão em `/nascimentos` | **PASS** | Login inválido rejeitado; sessão revogada retornou `ger_sessao_atual_valida = false` e `GET /nascimentos = 307 -> /login`. |
| `REG-05-02` | Regressão 01 | `Administrador` protegido, perfil em uso e catálogo dinâmico | **PASS** | Exclusões bloqueadas (`PROTECTED_PROFILE`/`PROFILE_IN_USE`); `NASCIMENTOS` ativo e SPECs `06–09` ocultos. |
| `REG-05-03` | Regressão 02 | Pastos homônimos, duplicidade e vacinas | **PASS** | Pastos homônimos em fazendas distintas aceitos, duplicidade `23505` e vacina gravada. |
| `REG-05-04` | Regressão 03/04 | Solteiro `29/02`, duplicidade de matriz e monotonicidade do contador | **PASS** | Edição `29/02` preservada, duplicidade nº `11` (`23505`) e contador `< 965` (`23514`) rejeitados. |
| `REG-05-05` | Preservação | Contas oficiais, catálogos, 3 animais e Matriz `965` intactos | **PASS** | `Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`, `PASTO NELORES VACAS`, `ANGUS`, `NELORE`, `FEBRE AFTOSE AMARELA` e os `4` animais oficiais preservados. |
| `REG-05-06` | Regressão 00 | Logout CSRF-safe (`Origin`) | **PASS** | `POST /auth/logout` retornou `403` para `Origin` externa e `303` para origem válida. |

---

## 8. Compilação, Varredura de Segredos e Advisors

- **`pnpm typecheck` (`tsc --noEmit`):** **PASS** (exit `0` após última edição).
- **`pnpm lint` (`eslint`):** **PASS** (exit `0`, `0` warnings).
- **`pnpm build` (`next build`):** **PASS** (exit `0`, `/nascimentos` compilada como rota dinâmica `ƒ /nascimentos`).
- **Varredura de segredos (`src/` e `.next/static/`):** **PASS** (`SUPABASE_SECRET_KEY` restrita a `src/lib/supabase/admin.ts` server-only; único literal `sb_secret_` em chunk estático confirmado como helper de detecção de tipo de chave do SDK `@supabase/supabase-js`).
- **Security Advisors (`get_advisors` pós-limpeza):** exatamente os `3` `WARN` pré-existentes da plataforma/plano (`public.rls_auto_enable()` ×2 + `auth_leaked_password_protection` Pro+); **`0` novos alertas nos objetos do GER**.
- **Performance Advisors (`get_advisors` pós-limpeza):** **`0` `multiple_permissive_policies`**, **`0` `unindexed_foreign_keys`**, **`0` `auth_rls_initplan`**; `2` `INFO unused_index` pré-existentes (`idx_pastos_ativo_fazenda_nome`, `idx_animais_categoria_sexo_pasto`).

---

## 9. Evidências Visuais Desktop Only (`docs/evidencias-spec05/`)

`33` capturas PNG geradas em Chrome headless (`next start`) nas 5 resoluções desktop oficiais (`1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440`):
- `inicio-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `nascimentos-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `matrizes-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `animais-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `perfis-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `nascimentos-modal-parto-gemeos-1366x768.png`, `nascimentos-drawer-parto-1366x768.png`, `nascimentos-drawer-bezerro-1366x768.png`, `nascimentos-status-matrizes-1366x768.png`, `nascimentos-modal-legado-1366x768.png`, `matrizes-com-cria-1366x768.png`, `nascimentos-operador-1366x768.png`, `usuarios-auditoria-spec05-1366x768.png`.

---

## 10. Comparação Pré × Pós-Execução dos Dados Oficiais e do Contador Global

Limpeza cirúrgica executada exclusivamente pelos UUIDs do manifesto `cleanup_manifest_spec05.json` na ordem de integridade referencial, restaurando `public.contador_matriz` sem `TRUNCATE` ou reset:

| Entidade | Pré-Execução (14/12/2026) | Pós-Execução (14/12/2026) | Preservação |
|---|---|---|---|
| `auth.users` / `public.usuarios` | `3` (`Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`) | `3` (mesmos IDs e status) | **100%** |
| `public.perfis` | `1` (`Administrador` protegido) | `1` (`Administrador` protegido) | **100%** |
| `public.pastos` | `1` (`PASTO NELORES VACAS` / `FAZENDA BOA VISTA`) | `1` (mesmo UUID e dados) | **100%** |
| `public.racas` | `2` (`ANGUS`, `NELORE`) | `2` (mesmos UUIDs e dados) | **100%** |
| `public.vacinas` | `1` (`FEBRE AFTOSE AMARELA`) | `1` (mesmo UUID e dados) | **100%** |
| `public.animais` | `4` (`#94009FFE`, `#46472CDF`, `#0A3391E0`, **Matriz `965`** `#D0038D1E`) | `4` (exatamente os mesmos 4 UUIDs e campos) | **100%** |
| `public.contador_matriz` | `1` (`GLOBAL`, `ultimo_numero = 965`, `Paulo Tillmann`, `19:46:00Z`) | `1` (`GLOBAL`, `ultimo_numero = 965`, `Paulo Tillmann`, `19:46:00Z`) | **100%** |
| `public.partos` / `public.crias_parto` | `0` / `0` *(tabelas criadas na SPEC-05)* | `0` / `0` | **100%** |
| `public.auditoria_acesso` | `19` eventos oficiais | `19` (exatamente os mesmos 19 UUIDs) | **100%** |

---

## 11. Pendências, Riscos e Limitações

- **Pendências pré-produção mantidas:** `PEND-00-04` (`NEXT_PUBLIC_SITE_URL` / `Site URL`), mitigação em `/auth/v1/recover` (*Send Email Auth Hook* no plano Free) e `auth_leaked_password_protection` (exclusivo Pro+). `PEND-01-01` mantida **RESOLVIDA**.
- **Limitações intencionais até a SPEC-06+:** os bezerros ao pé permanecem nessa categoria até o módulo de **Desmame e Gado Solteiro (SPEC-06)** (não iniciado); partos registrados são append-only até definição/homologação de protocolo específico de correção retroativa; o estado oficial atual no banco conta apenas `1` matriz (`965`) e `1` fêmea solteira (`#46472CDF`), portanto lembre-se de que **qualquer parto real lançado no navegador durante a homologação manual** alterará dados reais e (no caso de 1º parto da fêmea `#46472CDF`) avançará monotonicamente o contador `965 -> 966`.

---

## 12. Checklist para Homologação Manual pelo Proprietário

> **Atenção operacional:** antes de testar no navegador, utilize registros identificados de homologação (ou ciente de que a promoção de uma fêmea solteira avançará realmente o contador global a partir de `965`).

- [ ] Acessar `/login` com a conta oficial `Paulo Tillmann` e conferir no Dashboard (`/`) a fase `SPEC-05` e os 3 módulos de rebanho (`Cadastro de Animais`, `Matrizes e Numeração`, `Nascimentos e Crias ao Pé`), verificando alinhamento em linha única no menu superior.
- [ ] Acessar `/nascimentos` e conferir os 4 KPIs e as abas **Partos registrados**, **Bezerros ao pé** e **Status das matrizes** (`Matriz nº 965` exibindo `Sem bezerro ao pé`).
- [ ] Testar **Registrar nascimento** selecionando a Matriz `965` (ou outra matriz de teste), data completa, e cria Macho/Fêmea; confirmar que a cria herda o pasto da matriz, o nº `965` permanece inalterado, o contador global permanece `965` e a Matriz passa a exibir **Com bezerro ao pé** tanto em `/nascimentos` quanto em `/matrizes`.
- [ ] Testar **Registrar nascimento** selecionando uma **fêmea solteira** (ex.: criando antes uma solteira de teste em `/animais`, se desejar preservar `#46472CDF`), observando o aviso de **1º parto detectado**; opcionalmente clicar em **Adicionar cria (gêmeos)** e confirmar que ela é promovida **uma única vez** ao próximo número sequencial (ex.: `966`) preservando seu UUID e vinculando todas as crias.
- [ ] Testar **Cria legada ao pé**, cadastrando um bezerro legado de uma matriz deixando dia e mês em branco (`Desconhecido (sem data)`), confirmando que **não** é criado registro fictício em **Partos registrados**.
- [ ] Tentar registrar um parto duplicado para a mesma mãe na mesma data ou com data futura, confirmando bloqueio e mensagem clara de validação.
- [ ] Inspecionar os painéis laterais **Detalhes do Parto** e **Ficha do Bezerro ao Pé**, confirmando UUID individual distinto da referência materna e ausência de ações de exclusão/desmame/movimentação.
- [ ] Em `/usuarios` → **Auditoria de Acesso**, confirmar o registro dos eventos `REGISTRO_NASCIMENTO`, `PROMOCAO_MATRIZ` (quando houver 1º parto) e `CRIACAO_CRIA_LEGADA`.
## 13. Investigação e Revalidação de `15/12/2026` (`GER-SPEC05-DIV-01`)

Em `15/12/2026`, foi executada investigação formal da ocorrência `GER-SPEC05-DIV-01` (aparente divergência em `Total histórico = 2` na Matriz `966`), detalhada integralmente em [`GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md`](./GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md):

- **Causa raiz comprovada (sem defeito no sistema):** a Matriz nº `966` (`#46472CDF`) possui legitimamente **2 crias oficiais** em `public.animais` — o macho `#0A3391E0` (`SOLTEIRO · LEGADO`, nasc. `30/11`, cadastrado pelo administrador em `14/12/2026 16:01:53 BRT` na homologação da **SPEC-03**) e a fêmea `#7616C0E7` (`BEZERRO_AO_PE · NASCIMENTO`, nasc. `14/12`, parto `#7992068A`). Nenhuma alteração de banco ou código foi necessária.
- **Revalidação executada em `15/12/2026`:** **`15 PASS · 0 FAIL · 1 BLOCKED`** (concorrência multi-conexão em promoções classificada como `BLOCKED` pela vedação da Seção 7 ao avanço/redução do contador `966`, respaldada pelo `PASS` histórico `T05.08` de `14/12/2026`), `pnpm typecheck`, `pnpm lint`, `pnpm build`, varredura de segredos, Security/Performance Advisors e `9` novas capturas em [`docs/evidencias-spec05-correcao/`](./docs/evidencias-spec05-correcao/) aprovados com `100%` dos `6` animais, `2` partos, `24` eventos de auditoria e contador global `966` preservados.
