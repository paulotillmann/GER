# GER — SPEC-08 — Plano de Implementação

**Data:** 15/12/2026  
**Módulo:** **SPEC-08 — Histórico de Vacinação** (`VACINACOES` · `/vacinacoes`)  
**Fonte Normativa Oficial:** [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) (`GER_SPEC_08_Historico_Vacinacao.md`, `GER_MODELO_DE_DADOS.md`, `RN01`, `RN02`, `RN05`, `RN08`, `RN10`)  
**Workspace / Ambiente:** `C:\GER` · Supabase `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**  
**Pré-condição:** **SPEC-07 formalmente encerrada** e **Gate da SPEC-08 aprovado (`10/10 PASS`)** em [`GER_SPEC_07_HOMOLOGACAO_FINAL.md`](./GER_SPEC_07_HOMOLOGACAO_FINAL.md).

---

## 1. Objetivo, Escopo Autorizado e Critérios Oficiais

Implementar o módulo operacional **Histórico de Vacinação** (`/vacinacoes`, catálogo existente `telas.codigo = 'VACINACOES'`), permitindo o registro individual de aplicações de vacinas por animal e a consulta cronológica rastreável do histórico sanitário, atendendo integralmente **`T08.01`..`T08.06`** e **`RN08`**:

### Requisitos Funcionais e Regras de Negócio
1. **Entidade física `public.aplicacoes_vacina`:**
   - Registrar `id` (UUID PK), `animal_id`, `vacina_id`, `data_aplicacao` (`DATE` completa), `operador_id`, `created_at` (`timestamptz` de registro), `chave_idempotencia`, `confirmou_duplicidade_mesmo_dia` e estrutura imutável de **retificação rastreável** (`status`: `'ATIVA' | 'RETIFICADA'`, `corrigido_em`, `corrigido_por`, `motivo_correcao`, `substituida_por_id`, `chave_idempotencia_correcao`).
2. **Seleção inequívoca de qualquer animal (`T08.01`, `RN01`, `RN02`):**
   - Permitir selecionar qualquer animal cadastrado — `MATRIZ`, `SOLTEIRO` (macho ou fêmea) e `BEZERRO_AO_PE` — exibindo **ID permanente** (`#XXXXXXXX`), categoria, sexo, raça, pasto atual, **número próprio de matriz** (quando `MATRIZ`) e **referência materna** (`Mãe: Matriz nº X` / `#XXXXXXXX`), sem nunca confundir mãe e cria que compartilham a referência materna.
3. **Preservação histórica integral após ciclo de vida do animal e inativação de vacina (`T08.02`, `T08.06`):**
   - Aplicações permanecem integralmente vinculadas ao `animal_id` permanente após desmame (`SPEC-06`), promoção à matriz (`SPEC-05`) e transferências entre pastos (`SPEC-07`).
   - Vacina referenciada mantém seu vínculo e identificação legível mesmo se inativada posteriormente em `/vacinas` (`ON DELETE RESTRICT` + bloqueio de novas aplicações com vacina inativa).
4. **Validação de data (`RN05`, `T08.03`):**
   - Data completa obrigatória (`>= 1900-01-01` e `<= data atual` no fuso `America/Sao_Paulo` no servidor).
   - Quando o animal possuir data de nascimento completa conhecida em `public.partos`/`public.crias_parto`, rejeitar `data_aplicacao < parto.data_parto` (`SQLSTATE 23514`).
   - Para animais de cadastro inicial (`LEGADO`, sem ano de nascimento no modelo), não inventar data completa nem bloquear retroatividade válida (`>= 1900-01-01`).
   - Permitir múltiplas aplicações legítimas da mesma vacina em datas distintas sem restrição.
5. **Proteção contra reenvio acidental vs doses legítimas no mesmo dia (`T08.04`):**
   - Idempotência estrita por `chave_idempotencia` (`pg_advisory_xact_lock` + `UNIQUE`): reenvio acidental com a mesma chave e mesmos parâmetros retorna o registro existente (`idempotente: true`) sem duplicar linha nem auditoria; reuso da chave com dados diferentes falha (`SQLSTATE 23505`).
   - Quando já existir aplicação **`ATIVA`** da mesma vacina no mesmo animal e na mesma data, a RPC exige confirmação explícita (`p_confirmar_duplicidade_mesmo_dia = true`): sem confirmação, rejeita (`SQLSTATE 23514`, prefixo `DUPLICIDADE_MESMO_DIA:`) e a interface solicita confirmação consciente do operador antes de registrar a dose adicional.
6. **Correção rastreável sem exclusão silenciosa (`append-only` / estorno + retificação):**
   - Nunca permitir `DELETE` físico nem `UPDATE` genérico em `aplicacoes_vacina`.
   - Correções ocorrem exclusivamente por RPC transacional (`ger_corrigir_aplicacao_vacina`) exigindo motivo obrigatório (`5..300` caracteres), alternando entre **retificação com substituição** (marca original como `RETIFICADA` com `substituida_por_id` e cria novo registro `ATIVA`) ou **invalidar registro (estorno rastreável)** (`RETIFICADA` sem substituto), gravando evento imutável `CORRECAO_VACINACAO`.

### Escopo Expressamente Excluído (NÃO Implementar)
- Alertas sanitários, agenda de reforço, previsão automática de próximas doses, lote/aplicação em massa sem seleção individual, baixa/mortalidade ou tela de consultas consolidadas (`SPEC-09`).

---

## 2. Fluxograma Transacional da SPEC-08

```mermaid
flowchart LR
  A["Operador seleciona animal (ID + ref. materna), vacina ativa e data completa"] --> B{"Permissão VACINACOES e data válida (<= hoje e >= parto conhecido)?"}
  B -- "Não" --> ERR1["Rejeita (42501 / 23514)"]
  B -- "Sim" --> C{"Idempotência (ger_vacina_idem)?"}
  C -- "Chave já processada igual" --> IDEM["Retorna aplicacao existente (idempotente: true)"]
  C -- "Chave inédita" --> D["Valida vacina ativa e trava animal FOR UPDATE"]
  D --> E{"Existe aplicação ATIVA mesma vacina+data?"}
  E -- "Sim e confirmação = false" --> ERR2["Rejeita (23514 DUPLICIDADE_MESMO_DIA) -> UI exige confirmação explícita"]
  E -- "Não ou confirmação = true" --> F["Insere public.aplicacoes_vacina + evento REGISTRO_VACINACAO"]
```

---

## 3. Dependências Satisfeitas e Modelo Físico (`20261215..._spec08_historico_vacinacao.sql`)

- **Dependências atendidas:** `public.animais` (SPECs `03–07`), `public.vacinas` (`SPEC-02`, atualmente `1` ativa `FEBRE AFTOSE AMARELA`), `public.partos`/`crias_parto` (`SPEC-05`), `public.usuarios` (`SPEC-00/01`), `public.telas` (código pré-semeado `VACINACOES` → `/vacinacoes`, `ordem = 120`, `somente_admin = false`), `public.auditoria_acesso` e `private.usuario_tem_tela`.
- **Migration forward única:** preservar integralmente todas as `12` migrations anteriores; ativar `public.telas` (`VACINACOES`), criar `public.aplicacoes_vacina`, expandir `auditoria_acesso_evento_check` (mantendo todos os eventos existentes, restaurando `'REATIVACAO_RACA'` e adicionando `'REGISTRO_VACINACAO'` e `'CORRECAO_VACINACAO'`), atualizar `animais_select_authorized` (política permissiva única em `animais` incluindo `private.usuario_tem_tela('VACINACOES')`).
- **Índices obrigatórios:** PK + únicos parciais/totais em `chave_idempotencia` e `chave_idempotencia_correcao` + índices em **todas as FKs** (`animal_id`, `vacina_id`, `operador_id`, `corrigido_por`, `substituida_por_id`) e data (`data_aplicacao desc, created_at desc`).

---

## 4. Segurança, RLS, Concorrência e Matriz de Permissões

- **RLS `public.aplicacoes_vacina`:** `REVOKE ALL` de `public, anon, authenticated`; `GRANT SELECT` para `authenticated`; política única `aplicacoes_vacina_select_authorized` exigindo `(select private.usuario_tem_tela('VACINACOES'))`. Zero políticas diretas de `INSERT`/`UPDATE`/`DELETE`.
- **RPCs (`private.*` `SECURITY DEFINER`, `SET search_path = ''` + wrappers `public.ger_*` `SECURITY INVOKER`, `SET search_path = ''`, `anon` revogado):**
  - `ger_listar_vacinas_seletor_vacinacoes()` *(ativas e inativas para preservar histórico `T08.06`)*
  - `ger_listar_pastos_seletor_vacinacoes()`, `ger_listar_racas_seletor_vacinacoes()`
  - `ger_listar_operadores_seletor_vacinacoes()` *(apenas `usuarios` referenciados em `aplicacoes_vacina`)*
  - `ger_listar_origens_nascimento_vacinacoes()` *(apenas `(cria_id, parto_id, data_parto)` para validação contra nascimento conhecido sem conceder tela `NASCIMENTOS`)*
  - `ger_registrar_aplicacao_vacina(uuid, uuid, date, uuid, boolean)`
  - `ger_corrigir_aplicacao_vacina(uuid, text, uuid, boolean, uuid, date, boolean)`
- **Ordem canônica anti-deadlock:** toda rotina trava primeiro a chave de idempotência (`pg_advisory_xact_lock`), depois `public.animais FOR UPDATE`, depois (na correção) `public.aplicacoes_vacina FOR UPDATE` — evitando inversão de locks com `registrar_movimentacao` / `registrar_desmame` / `registrar_nascimento`.

| Perfil / Estado | `/vacinacoes` | `aplicacoes_vacina` (`SELECT`) | `animais` (`SELECT`) | `ger_registrar_aplicacao_vacina` / `corrigir` |
|---|---|---|---|---|
| Anônimo / `PENDENTE` / `BLOQUEADO` / Troca Obrigatória | Bloqueado (`307`) | `0` / `42501` | `0` | Negado (`42501`) |
| Operador sem `VACINACOES` (`MOVIMENTACOES`) | `/acesso-negado` (`307`) | `0` | Conforme perfil | Negado (`42501`) |
| Operador apenas `VACINACOES` | Permitido (`200`) | Permitido | Permitido (somente leitura) | Permitido |
| Administrador Ativo | Permitido (`200`) | Integral | Integral | Permitido |

---

## 5. Arquitetura Frontend (Brasa Design System · Desktop Only)

- **Shell (`AppShell.tsx`) + Permissões (`permissions.ts`, `validation.ts`):** incluir `VACINACOES` (`/vacinacoes`, ícone `ShieldPlus`) na barra superior e dock vertical (`10` pills no header em linha única de **`1280×720`** a **`2560×1440`** sem overflow/sobreposição + `12` ícones no dock).
- **Dashboard (`src/app/page.tsx`):** atualizar fase para `SPEC-08` e exibir o 6º card de rebanho **Histórico de Vacinação** (`/vacinacoes`) com contagem de aplicações ativas.
- **Auditoria (`src/app/usuarios/UsuariosClient.tsx`):** formatar eventos `entidade === 'VACINACAO'` (`REGISTRO_VACINACAO` e `CORRECAO_VACINACAO`).
- **Módulo `/vacinacoes` (`page.tsx` + `VacinacoesClient.tsx` + `src/lib/vacinacoes/validation.ts`):**
  - 4 tiles KPI (`Aplicações ativas`, `Animais vacinados`, `Vacinas no catálogo`, `Retificações rastreáveis`).
  - Aba **Animais do rebanho**: listagem com identificação permanente, nº de matriz, referência materna clara (`Mãe: Matriz nº X` / `#XXXX`), pasto atual, última aplicação e ações `Vacinar` e `Histórico`.
  - Aba **Histórico de aplicações**: tabela cronológica completa com filtros por busca, vacina (inclusive inativas preservadas), categoria, status (`ATIVAS` | `TODAS` | `RETIFICADAS`), ordenação e ação `Corrigir` / `Ficha`.
  - **Drawer lateral individual (`Ficha de Vacinação`):** dados do animal + linha do tempo cronológica com opção de exibir retificações e motivo registrado.
  - **Modais:** `Registrar aplicação de vacina` (com alerta/confirmação explícita quando houver dose ativa no mesmo dia) e `Retificar / Corrigir aplicação` (sem exclusão física, exigindo justificativa).

---

## 6. Estratégia de Testes, Preservação de Dados e Rollback

1. **`SQL-SPEC08-SUITE` (100% em subtransação com `ROLLBACK` via `P0099`):** valida `T08.01`..`T08.07` (inclusive promoção + parto + movimento preservando histórico, inativação de vacina preservando identificação, bloqueio de CRUD direto e rollback completo).
2. **Testes reais isolados (`SEC-08-01`..`05`, `CONC-08-01`..`03`, `UI-08-01`, `AUD-08-01`, `REG-08-00`, `VIS-08-01` nas 5 resoluções):**
   - `VIS-08-01` rodado com `tmpAdmin` sobre os dados oficiais limpos antes da criação dos registros de teste operacionais.
   - Animais temporários de teste usam exclusivamente `ger_cadastrar_solteiro` e `ger_cadastrar_matriz_existente` com número `< 966` (ex.: `41`, **nunca promovendo fêmea fora de rollback** para nunca elevar `contador_matriz = 966`).
   - Todos os UUIDs temporários (incluindo os de `public.auditoria_acesso`) serão gravados em `cleanup_manifest_spec08.json`. **Nenhuma exclusão persistente será executada sem autorização expressa do proprietário.**
3. **Preservação da linha de base oficial (`PRES-08-01`):** comparação pré × pós comprovando `3` usuários oficiais, `1` perfil `Administrador`, `3` pastos, `2` raças, `1` vacina oficial, `6` animais oficiais, `2` partos, `1` desmame, `2` operações/`3` movimentações, `31` eventos anteriores de auditoria e `contador_matriz = 966`.
4. **Rollback:** em falha de migration DDL, o PostgreSQL reverte automaticamente; em código Next.js, nenhuma migration histórica é modificada.
