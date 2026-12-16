# GER — SPEC-06 — Plano de Implementação

**Data:** 15/12/2026  
**Módulo:** **SPEC-06 — Desmame e Gado Solteiro**  
**Fonte Normativa Oficial:** [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) (`GER_SPEC_06_Desmame_Gado_Solteiro.md`, `GER_MODELO_DE_DADOS.md`, `RN01`, `RN02`, `RN05`, `RN06`, `RN10`)  
**Workspace / Ambiente:** `C:\GER` · Supabase `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**

---

## 1. Objetivo, Escopo Oficial e Critérios de Aceite

Implementar o módulo operacional **Desmame e Gado Solteiro (`/desmames`, tela `DESMAMES`)**, representando a transição controlada de `BEZERRO_AO_PE` para `SOLTEIRO`, atendendo integralmente `T06.01`..`T06.07`:

1. **Transição transacional e rastreável (`ger_registrar_desmame`):**
   - Somente animais na categoria **`BEZERRO_AO_PE`** podem ser desmamados.
   - Em uma única transação atômica no PostgreSQL: registra o evento único em `public.desmames` (`id`, `cria_id`, `mae_id`, `data_desmame`, `chave_idempotencia`, `operador_id`, `created_at`) e altera `public.animais.categoria` da cria de `BEZERRO_AO_PE` para **`SOLTEIRO`**.
   - **Preservação integral (`T06.01`, `T06.02`, `T06.03`):** mantém inalterados o `id` (UUID permanente), `mae_id` (vínculo materno), `pasto_id` (sem transferência automática — movimentação pertence exclusivamente à SPEC-07), `origem_cadastro`, `dia_nascimento`, `mes_nascimento` e vínculo em `public.crias_parto` / `public.partos`.
   - **Machos e fêmeas:** ambos passam a `SOLTEIRO` sem receber numeração própria de matriz no desmame; fêmeas desmamadas permanecem aptas à promoção atômica futura apenas no seu 1º parto (`SPEC-05`).
   - **Numeração e contador global:** o desmame não consome número próprio nem altera `public.contador_matriz`; a mãe permanece `MATRIZ` com sua numeração original intacta.
   - **Status derivado da matriz (`T06.06`, `RN06`):** permanece `Com bezerro ao pé` enquanto restar ao menos `1` cria vinculada em `BEZERRO_AO_PE` (ex.: gêmeos com apenas 1 desmamado), passando a `Sem bezerro ao pé` somente quando restarem `0` crias ao pé; `total_crias_count` permanece inalterado.
2. **Validação de datas e origens (`T06.05`):**
   - Exige data completa de desmame (`>= 1900-01-01` e `<= current_date America/Sao_Paulo`).
   - Para crias com parto registrado em `partos` (`origem_cadastro = 'NASCIMENTO'`), impede `data_desmame < data_parto`.
   - Para crias `BEZERRO_AO_PE` de origem `LEGADO` (com dia/mês ou sem data conhecida), não fabrica data/ano fictício nem exige registro inexistente em `partos`.
3. **Proteção contra duplicidade, CRUD direto e concorrência (`T06.04`, `T06.07`):**
   - Índice `UNIQUE (cria_id)` + locks determinísticos impedem segundo desmame do mesmo animal em operações simultâneas ou sequenciais (`SQLSTATE 23505`).
   - Chave de idempotência (`chave_idempotencia`) com `pg_advisory_xact_lock` evita duplicação em reenvios mantendo 1 único registro de auditoria (`REGISTRO_DESMAME`).
   - `INSERT`/`UPDATE`/`DELETE` diretos em `desmames` e mudança direta de `categoria` em `animais` continuam bloqueados pela API (`42501`).
4. **Interface Desktop Only (`DESMAMES`):**
   - Exibir abas funcionais para **Crias ao pé (elegíveis ao desmame)**, **Desmames registrados** e **Gado solteiro** (com identificação materna, origem e ficha individual).

### Limites Explícitos (Fora de Escopo)
- **NÃO** implementar **SPEC-07** (`movimentacoes` entre pastos), **SPEC-08** (`aplicacoes_vacina`) ou **SPEC-09** (`consultas`).
- **NÃO** permitir troca de pasto dentro do modal de desmame e **NÃO** inventar regras de idade/peso mínimo não previstas na especificação.

---

## 2. Fluxograma Funcional (Ciclo de Vida do Desmame)

```mermaid
flowchart LR
  A["Cria em BEZERRO_AO_PE (NASCIMENTO ou LEGADO) vinculada à mãe"] --> B["Operador abre Registrar Desmame e informa data completa"]
  B --> C{"Idempotência / Locks FOR UPDATE em cria e mãe"}
  C -- "Chave já processada (mesma cria/data)" --> Z["Retorna desmame existente (idempotente) sem duplicar auditoria"]
  C -- "Nova operação válida" --> D["Valida categoria BEZERRO_AO_PE, sem desmame prévio, data <= hoje e >= parto conhecido"]
  D --> E["Insere public.desmames (cria_id único, mae_id, data_desmame, operador_id)"]
  E --> F["Atualiza cria para categoria = SOLTEIRO preservando UUID, mae_id, pasto_id e parto de origem"]
  F --> G["Mãe mantém MATRIZ e nº próprio; contador_matriz = inalterado; audita REGISTRO_DESMAME"]
  G --> H{"Restam crias em BEZERRO_AO_PE na mãe?"}
  H -- "Sim (ex.: gêmeo restante)" --> I["Status da mãe continua Com bezerro ao pé; Total histórico preservado"]
  H -- "Não (0 crias ao pé)" --> J["Status derivado passa para Sem bezerro ao pé; Total histórico preservado"]
```

---

## 3. Banco de Dados, RLS e Locks (Migration Forward)

- **Migration prevista:** `supabase/migrations/<versao>_spec06_desmame_gado_solteiro.sql` (sem alterar as 10 migrations históricas).
- **`public.desmames`:** `id` PK, `cria_id` (`FK -> animais` com índice único `idx_desmames_cria_id_unique`), `mae_id` (`FK -> animais`, `idx_desmames_mae_id`), `data_desmame date`, `chave_idempotencia uuid` (`idx_desmames_chave_idempotencia_unique`), `operador_id` (`FK -> usuarios`, `idx_desmames_operador_id`), `created_at`, constraint `desmames_cria_mae_distintos_check` e `desmames_data_desmame_check`.
- **RLS:** `REVOKE ALL` de `public, anon, authenticated`; `GRANT SELECT` para `authenticated`; política única `desmames_select_authorized` exigindo `(select private.usuario_tem_tela('DESMAMES'))`.
- **`public.animais`:** atualizar política única `animais_select_authorized` adicionando `or ((select private.usuario_tem_tela('DESMAMES')) and categoria in ('BEZERRO_AO_PE', 'SOLTEIRO'))` — evitando `multiple_permissive_policies` e isolando registros `MATRIZ`.
- **`public.telas` & `public.auditoria_acesso`:** ativar `DESMAMES` (`implementada = true`) e incluir evento `'REGISTRO_DESMAME'`.
- **Auditoria limpa:** ajustar `private.audit_animal()` para respeitar `current_setting('ger.skip_animal_update_audit', true) = 'on'` exclusivamente dentro da transação `private.registrar_desmame`, garantindo registro único e rico de `REGISTRO_DESMAME` sem duplicar `EDICAO_ANIMAL`.
- **Seletores mínimos (`private.*` `SECURITY DEFINER` + wrappers `public.ger_*` `SECURITY INVOKER` com `search_path = ''`):** `ger_listar_racas_seletor_desmames`, `ger_listar_pastos_seletor_desmames`, `ger_listar_maes_seletor_desmames`, `ger_listar_origens_nascimento_desmames`, além da RPC transacional `ger_registrar_desmame(uuid, date, uuid)`.

---

## 4. Interface Desktop Only e Isolamento de Testes

- **Navegação (`AppShell.tsx`):** adicionar pill/dock `Desmames` (`/desmames`, ícone `Sprout`) e calibrar padding/gap do header para acomodar **8 pills em 1 linha sem overflow em `1280×720`**.
- **Dashboard (`src/app/page.tsx`):** atualizar fase para `SPEC-06` e adicionar o 4º card `Desmame e Gado Solteiro` em grid 2×2 equilibrado para `herdModules`.
- **Isolamento estrito de dados oficiais (`965`, `966`, `#0A3391E0`, `#7616C0E7`, `#1AB4A02D`, `#94009FFE` e contador `966`):** todos os testes mutadores usarão subtransações `ROLLBACK` no SQL e matrizes temporárias fora de ordem (`nº 21` e `22`, jamais alterando `contador_matriz = 966`) identificadas em manifesto para remoção cirúrgica após captura das evidências.
