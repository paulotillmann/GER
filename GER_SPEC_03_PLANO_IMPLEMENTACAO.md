# GER — SPEC-03 — Plano Técnico de Implementação

**Data:** 14/12/2026  
**Escopo:** **SPEC-03 — Cadastro e identificação de animais**  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`)  
**Plataforma & Design System:** Desktop Only (`1280×720` a `2560×1440`) · **Brasa Design System**

---

## 1. Requisitos Oficiais da SPEC-03 e Regras Transversais

Extraídos integralmente de [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) (SPEC-03 + `RN01`..`RN10`):

1. Criar entidade única `animais` com **ID interno imutável** (`uuid`), `sexo` (`M` | `F`), `raca_id`, `dia_nascimento` e `mes_nascimento` opcionais, `mae_id` (FK opcional para `animais`), `pasto_id` (FK atual para `pastos`) e `categoria` (`MATRIZ` | `BEZERRO_AO_PE` | `SOLTEIRO`), além de `origem_cadastro` (`LEGADO` | `NASCIMENTO`) e campos opcionais de matriz (`numero_matriz`, `mes_matriz`, `ano_matriz` — restritos até SPEC-04).
2. **Identificação e referências:**
   - Número de matriz próprio é opcional até a SPEC-04; machos jamais recebem número próprio de matriz nem categoria `MATRIZ` (`T03.02`, `RN01`).
   - Dois animais com a mesma referência materna (`mae_id`) possuem IDs internos distintos (`T03.01`, `RN01`).
   - Número/vínculo materno é referência de exibição, nunca chave única do animal.
3. **Escopo inicial de criação na SPEC-03:**
   - Permitir consulta e **cadastro inicial de animais `SOLTEIRO` existentes** (`origem_cadastro = 'LEGADO'`), sem fabricar mãe ou data de nascimento desconhecidas (`RN02`, `RN05`).
   - Cadastro manual de `MATRIZ` existente fica reservado para a **SPEC-04** e registro de parto / `BEZERRO_AO_PE` para a **SPEC-05**.
4. **Validações e integridade:**
   - Validar par `dia_nascimento`/`mes_nascimento`, **aceitando `29/02` sem ano** (`T03.04`) e rejeitando datas inválidas como `30/02`, `31/04`, `0/05`, `15/13` ou preenchimento parcial (`T03.03`).
   - Impedir autorreferência e ciclos maternos multi-salto; mãe vinculada deve existir, ser fêmea e não ser `BEZERRO_AO_PE` (`T03.05`, `T03.06`).
   - Impedir alteração direta de `categoria`, `pasto_id`, `numero_matriz`, `mes_matriz`, `ano_matriz`, `mae_id` ou `sexo` por CRUD genérico (`T03.07`); mudanças ocorrerão exclusivamente pelos fluxos de domínio das SPECs 04–07.
   - Bloquear exclusão física (`DELETE`) em `public.animais`.
5. **Interface, filtros e autorizações:**
   - Exibir listagem, ficha individual completa e filtros por `sexo`, `categoria`, `raça` e `pasto`, além de busca textual e ordenação/paginação.
   - Ativar tela `ANIMAIS` (`/animais`) em `public.telas` (`implementada = true`, `somente_admin = false`), preservando projeção mínima de leitura para seletores de `racas` e `pastos` sem conceder acesso às telas `/racas` e `/pastos`.
   - Auditar criação e edição em `public.auditoria_acesso` (`CRIACAO_ANIMAL`, `EDICAO_ANIMAL`).

---

## 2. Baseline Pré-SPEC-03 e Dependências

- **Dependências satisfeitas (SPEC-00, SPEC-01, SPEC-02):**
  - `public.usuarios`, `public.perfis`, `public.telas`, `public.perfil_telas`, `public.auditoria_acesso` (`12` registros oficiais).
  - `public.pastos` (`1` registro oficial: `PASTO NELORES VACAS` / `FAZENDA BOA VISTA`).
  - `public.racas` (`1` registro oficial: `ANGUS`).
  - `private.usuario_tem_tela(text)`, `private.sessao_atual_valida()`, `private.usuario_e_admin()`.
- **Baseline de Advisors antes da SPEC-03:**
  - Security Advisors: 2 `WARN` pré-existentes da plataforma (`public.rls_auto_enable()`) + 1 `WARN` (`auth_leaked_password_protection` Pro+). Zero alertas nos objetos do GER.
  - Performance Advisors: `0` `multiple_permissive_policies`, `0` `unindexed_foreign_keys`, `0` `auth_rls_initplan`; 2 `INFO unused_index` (`idx_perfil_telas_tela_codigo`, `idx_pastos_ativo_fazenda_nome`).
- **Baseline de migrations:** `7/7` sincronizadas.

---

## 3. Banco de Dados, Constraints, Índices, Triggers, RLS e RPCs

Será criada a migration incremental **`spec03_cadastro_animais`**:

1. **Tabela `public.animais`:**
   - Colunas: `id`, `sexo`, `categoria`, `origem_cadastro`, `raca_id`, `mae_id`, `pasto_id`, `dia_nascimento`, `mes_nascimento`, `numero_matriz`, `mes_matriz`, `ano_matriz`, `created_by`, `updated_by`, `created_at`, `updated_at`.
   - `CHECK` constraints cobrindo domínio de `sexo`/`categoria`/`origem_cadastro`, não autorreferência (`mae_id <> id`), `numero_matriz > 0`, bloqueio de macho com campos de matriz (`T03.02`), consistência de campos exclusivos de `MATRIZ`, data de matriz (`mes_matriz`/`ano_matriz`), validação calendário dia/mês incluindo `29/02` (`T03.03`/`T03.04`) e invariante de origem `NASCIMENTO`.
   - Índices: `idx_animais_numero_matriz_unique` (único parcial `where numero_matriz is not null`), `idx_animais_raca_id`, `idx_animais_mae_id`, `idx_animais_pasto_id`, `idx_animais_created_by`, `idx_animais_updated_by` (todas as FKs indexadas) e `idx_animais_categoria_sexo_pasto`.
2. **Catálogo `public.telas` e `public.auditoria_acesso`:**
   - Habilitar `ANIMAIS` (`implementada = true`).
   - Expandir `auditoria_acesso_evento_check` com `CRIACAO_ANIMAL` e `EDICAO_ANIMAL`.
3. **Triggers `private.prepare_animal()` e `private.audit_animal()` (`SECURITY DEFINER`, `SET search_path = ''`, execute revogado de roles clientes):**
   - Validação de macho/matriz (`23514`), dia/mês (`23514`), existência e sexo/categoria da mãe (`23503`/`23514`), detecção recursiva de ciclo materno multi-salto (`23514`), existência/status ativo de raça e pasto em criação e troca de raça (`23503`/`22023`), restrição de `INSERT` direto na SPEC-03 a `SOLTEIRO`/`LEGADO` (`42501`), bloqueio de alteração direta em `categoria`, `pasto_id`, `numero_matriz`, `mes_matriz`, `ano_matriz`, `mae_id` e `sexo` (`42501`, `T03.07`) e auditoria automática imutável.
4. **Grants & RLS em `public.animais`:**
   - `REVOKE ALL` de `public, anon, authenticated`; `GRANT SELECT, INSERT, UPDATE` apenas para `authenticated` (sem `DELETE`).
   - 3 políticas RLS (`SELECT`, `INSERT`, `UPDATE`) utilizando `(select private.usuario_tem_tela('ANIMAIS'))`.
5. **Projeções mínimas e RPCs:**
   - `private.listar_racas_seletor_animais()` e `private.listar_pastos_seletor_animais()` (`SECURITY DEFINER`, `SET search_path = ''`) com checagem `private.usuario_tem_tela('ANIMAIS')`, expostas via wrappers `SECURITY INVOKER` em `public`: `ger_listar_racas_seletor_animais()` e `ger_listar_pastos_seletor_animais()` (evitando `WARN 0029` no Security Advisor e sem liberar acesso integral a `/racas` e `/pastos`).
   - `public.ger_cadastrar_solteiro(...)` e `public.ger_atualizar_dados_basicos_animal(...)` (`SECURITY INVOKER`, `SET search_path = ''`).

---

## 4. Rotas, Componentes e UI Desktop Only (Brasa Design System)

- **`src/lib/animais/validation.ts`:** validação pura de dia/mês (`29/02` permitido), formatação de ID curto (`#XXXXXXXX`), rótulos de categoria/sexo e mapeamento amigável de erros SQL (`23514`, `23503`, `22023`, `42501`).
- **`src/lib/auth/permissions.ts` & `src/lib/auth/validation.ts`:** inclusão da tela `ANIMAIS` (`/animais`, `somenteAdmin: false`) no catálogo implementado e rotas internas permitidas.
- **`src/components/shell/AppShell.tsx`:** ícone de `Animais` e ajuste fino de pills/margem no header para 7 itens sem overflow horizontal em `1280×720`.
- **`src/app/animais/page.tsx` & `src/app/animais/AnimaisClient.tsx`:** listagem paginada (10/página) e ordenável, 4 KPIs clicáveis `.ikpi`, chips de categoria, selects de Sexo, Raça e Pasto, busca textual, drawer lateral direito de Ficha Individual (UUID, nº matriz / ref. materna claramente identificada como exibição, crias vinculadas, origem e governança) e modais `Cadastrar animal solteiro` e `Editar dados básicos` (`Raça` e `Dia/Mês` apenas).
- **`src/app/page.tsx` & `src/app/usuarios/UsuariosClient.tsx`:** fase atualizada para `SPEC-03`, atalho e contagem condicional de Animais para perfis autorizados e formatação de auditoria para `entidade === 'ANIMAL'`.

---

## 5. Plano de Verificação e Critérios de Aceite

1. **Compilação & Segurança estática:** `pnpm typecheck`, `pnpm lint`, `pnpm build`, varredura de segredos, sincronização de migrations (`8/8`) e `get_advisors` (`security` e `performance`).
2. **Testes funcionais, segurança e regressão reais (`verify_spec03.mjs` + transações controladas SQL):**
   - `T03.01`..`T03.07` (todos os 7 critérios oficiais da SPEC-03).
   - `SEC-03-01`..`SEC-03-05` (`anon`, `PENDENTE`, `BLOQUEADO`, `trocar_senha_obrigatorio`, operador sem `ANIMAIS`, operador somente `ANIMAIS` validando projeção mínima dos seletores, sessão revogada).
   - `UI-03-01`..`UI-03-04` e `AUD-03-01` (Dashboard, inclusão/edição, reload, filtros sexo/categoria/raça/pasto, busca, ordenação, paginação, ficha lateral, auditoria).
   - `REG-03-01`..`REG-03-05` (regressão SPECs 00, 01 e 02 + integridade dos dados oficiais).
   - `VIS-03-01` (capturas Desktop Only em `1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440` em `docs/evidencias-spec03/`, com `0` erros JS e `0` overflows).
3. **Preservação pós-execução:** limpeza cirúrgica apenas dos IDs temporários criados pelo teste e validação final da fotografia lógica oficial.

