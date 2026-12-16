# GER — SPEC-04 — Plano de Implementação

**Data:** 14/12/2026  
**Módulo:** **SPEC-04 — Matrizes e Numeração Sequencial**  
**Fonte Normativa Oficial:** [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) (`GER_SPEC_04_Matrizes_Numeracao.md`, `RN01`, `RN03`, `RN04`, `RN05`, `RN10`)  
**Workspace / Ambiente:** `C:\GER` · Supabase `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, `sa-east-1`, Postgres `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**

---

## 1. Objetivo e Escopo Oficial

Implementar o módulo completo de **Matrizes e Numeração Sequencial (SPEC-04)** sobre a tabela `public.animais` criada na SPEC-03:

1. **Cadastro inicial manual de matrizes existentes (`/matrizes`, tela `MATRIZES`):**
   - Campos obrigatórios: número próprio positivo único (`numero_matriz > 0`), sexo fixo `F`, categoria fixa `MATRIZ`, origem fixa `LEGADO`, raça ativa (`raca_id`) e pasto atual ativo (`pasto_id`).
   - Campos opcionais (preservando dados legados desconhecidos sem fabricar datas — `RN02`, `RN03`, `RN05`): `dia_nascimento` / `mes_nascimento` (aceitando `29/02` sem ano), `mes_matriz` / `ano_matriz` (mês e ano em que virou matriz, não futuros) e `mae_id` (opcional, se conhecida).
   - Não exigir partos anteriores nem inventar eventos históricos.
   - Permitir cadastro manual fora de ordem (ex.: `125` quando contador está em `900`) sem reduzir o contador global (`T04.03`).
   - Quando um número manual for maior que o contador global atual (ex.: `900` com contador em `850`), elevar atomicamente o contador para o novo patamar (`T04.02`).
2. **Contador global monotônico (`public.contador_matriz`):**
   - Configuração administrativa do último número usado, global para o GER (`chave = 'GLOBAL'`, `ultimo_numero >= 0`), acessível apenas a administradores ativos.
   - Invariante monotônica: nunca permite definir valor inferior ao `greatest(ultimo_numero_atual, max(numero_matriz))`.
   - Bloqueado contra mutação direta por CRUD genérico (`SELECT` autorizado via RLS; alterações somente por RPCs transacionais com lock `FOR UPDATE`).
3. **Rotinas internas transacionais preparadas exclusivamente para a SPEC-05:**
   - `private.alocar_proximo_numero_matriz()`: trava o contador global com `FOR UPDATE`, avança monotonicamente (`+1`, pulando eventuais números já reservados manualmente acima/à frente por segurança), atualiza `contador_matriz` e retorna o número alocado.
   - `private.promover_femea_para_matriz(...)`: rotina interna de promoção exclusiva para uso no registro de primeiro parto da **SPEC-05** (`p_origem_operacao = 'SPEC05_PRIMEIRO_PARTO'`), preservando `id`, `mae_id`, `raca_id`, `pasto_id` e datas originais do animal, validando sexo `F` (`T04.07`), rejeitando promoção direta pela API (`T04.08`) e revertendo integralmente em rollback (`T04.06`).
   - **Proibição de botão de promoção manual:** nenhuma ação de promover fêmea solteira a matriz deve ser exposta na UI nem em RPC pública nesta SPEC (`RN04`).

### Limites Explícitos (Fora de Escopo da SPEC-04)
- Não iniciar **SPEC-05** (partos, nascimentos, `BEZERRO_AO_PE` automático/legado ou criação da tela `/nascimentos`).
- Não controlar prenhez (`RN04`), desmame (SPEC-06), movimentação entre pastos (SPEC-07) ou vacinação (SPEC-08).

---

## 2. Banco de Dados, Concorrência e Segurança (Migration Forward)

Arquivo a gerar após aplicação via MCP: `supabase/migrations/<version>_spec04_matrizes_numeracao.sql`.

1. **Nova tabela `public.contador_matriz`:**
   - `chave text primary key default 'GLOBAL' check (chave = 'GLOBAL')`
   - `ultimo_numero integer not null default 0 check (ultimo_numero >= 0)`
   - `updated_by uuid null references public.usuarios(id) on delete restrict` (`idx_contador_matriz_updated_by`)
   - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
   - Seed idempotente inicializando `'GLOBAL'` com `coalesce((select max(numero_matriz) from public.animais), 0)`.
   - Grants: `SELECT` apenas para `authenticated`; zero `INSERT`/`UPDATE`/`DELETE` direto; RLS `for select` exigindo `(select private.usuario_tem_tela('MATRIZES'))`.
2. **Extensão em `public.animais`:**
   - `animais_matriz_numero_obrigatorio_check`: `check (categoria <> 'MATRIZ' or numero_matriz is not null)`.
   - Preserva `idx_animais_numero_matriz_unique` (`unique where numero_matriz is not null`).
   - Policy `animais_select_authorized` atualizada (única policy `SELECT` mantendo `0` `multiple_permissive_policies`): `usuario_tem_tela('ANIMAIS') OR (usuario_tem_tela('MATRIZES') AND categoria = 'MATRIZ')`.
3. **Atualização dos triggers `private.prepare_animal()` e `private.audit_animal()`:**
   - `prepare_animal()` mantém todas as travas de CRUD genérico da SPEC-03 (`42501`), valida `numero_matriz > 0` para `MATRIZ`, valida par `mes_matriz`/`ano_matriz` completo e não futuro no fuso `America/Sao_Paulo` (`23514`), e continua proibindo `INSERT` direto de `MATRIZ`/`BEZERRO_AO_PE` ou `UPDATE` direto de campos de domínio pela API PostgREST (`42501`).
   - `audit_animal()` registra `CRIACAO_MATRIZ` ao inserir matriz existente e `PROMOCAO_MATRIZ` em promoção transacional futura; `CONFIGURACAO_CONTADOR_MATRIZ` é gravado ao ajustar o contador global.
4. **Catálogo `public.telas` e Auditoria:**
   - Ativar `MATRIZES` (`implementada = true`).
   - Expandir `auditoria_acesso_evento_check` com `CRIACAO_MATRIZ`, `PROMOCAO_MATRIZ` e `CONFIGURACAO_CONTADOR_MATRIZ`.
5. **Padrão Anti-Advisor (`0` lints `0028`/`0029`):**
   - Toda lógica privilegiada (`configurar_contador_matriz`, `cadastrar_matriz_existente`, `atualizar_dados_basicos_matriz`, `listar_racas_seletor_matrizes`, `listar_pastos_seletor_matrizes`) implementada em `private.*` (`SECURITY DEFINER`, `SET search_path = ''`) com wrappers públicos `SECURITY INVOKER` em `public.ger_*`.
   - `private.alocar_proximo_numero_matriz` e `private.promover_femea_para_matriz` com **ZERO grant** para `public`, `anon` e `authenticated`.

---

## 3. Matriz de Permissões

| Perfil / Estado | `/matrizes` (UI) | `SELECT animais (MATRIZ)` | `ger_cadastrar_matriz_existente` | `ger_atualizar_dados_basicos_matriz` | `ger_configurar_contador_matriz` | `promover_femea_para_matriz` |
|---|---|---|---|---|---|---|
| Anônimo / Pendente / Bloqueado / Troca obrigatória | Bloqueado (`307`) | `0` / `42501` | `42501` | `42501` | `42501` | Inacessível (`404` / `42501`) |
| Operador sem tela `MATRIZES` (incl. só `ANIMAIS`) | `/acesso-negado` (`307`) | Negado se sem `ANIMAIS` | `42501` | `42501` | `42501` | Inacessível (`404`) |
| Operador com `MATRIZES` (não admin) | Permitido (`200`) | Apenas `MATRIZ` + seletores | Permitido | Permitido | `42501` | Inacessível (`404`) |
| Administrador Ativo | Permitido (`200`) | Integral | Permitido | Permitido | Permitido | Apenas uso interno SPEC-05 |

---

## 4. Arquitetura Frontend (Brasa Design System · Desktop Only)

- **`src/lib/matrizes/validation.ts`**: validação de `numero_matriz` positivo, par `mes_matriz`/`ano_matriz` não futuro, piso monotônico do contador e reutilização das validações de dia/mês de `@/lib/animais/validation`.
- **`src/app/matrizes/page.tsx`** + **`src/app/matrizes/MatrizesClient.tsx`**:
  - 4 KPIs `.ikpi` (Matrizes Cadastradas, Contador Global, Próximo Sequencial, Maior Nº Cadastrado).
  - Filtros por `Raça`, `Pasto`, `Origem`, pesquisa por número/ID/raça/pasto/fazenda, ordenação por número de matriz, data de inclusão, raça e pasto, paginação (`10/página`).
  - Drawer lateral de **Ficha da Matriz** e modais `Cadastrar matriz existente`, `Editar dados básicos` (`Raça` e `Dia/Mês` apenas) e `Configurar contador global` (visível somente para admin).
- **Integrações mínimas:** `permissions.ts`, `validation.ts`, `AppShell.tsx` (preservando `CowIcon` para `ANIMAIS`), Dashboard `src/app/page.tsx` (`SPEC-04` + card `Matrizes e Numeração`), `AnimaisClient.tsx` (legendas atualizadas) e `UsuariosClient.tsx` (formatação de auditoria para `CRIACAO_MATRIZ`, `PROMOCAO_MATRIZ`, `CONFIGURACAO_CONTADOR_MATRIZ`).

---

## 5. Critérios de Aceite, Testes e Preservação de Dados

- **Critérios oficiais (`T04.01`..`T04.08`):** `850 -> 851` em rotina isolada (`T04.01`), cadastro `900` eleva contador (`T04.02`), cadastro `125` não reduz contador (`T04.03`), duplicidade rejeitada (`T04.04`), concorrência simultânea sem colisão (`T04.05`), rollback atômico sem promoção parcial nem perda de número no contador (`T04.06`), macho bloqueado como matriz (`T04.07`), promoção/mutação direta pela API bloqueada (`T04.08`).
- **Compilação & Qualidade:** `pnpm typecheck`, `pnpm lint`, `pnpm build` e varredura de segredos.
- **Desktop Only (`docs/evidencias-spec04/`):** `1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440` sem overflow nem erros JS.
- **Preservação absoluta da linha de base oficial:** `3` usuários (`Paulo Tillmann`, `Rogerio`, `Kelly Tillmann`), `1` perfil, `1` pasto (`PASTO NELORES VACAS`), `2` raças (`ANGUS`, `NELORE`), `1` vacina (`FEBRE AFTOSE AMARELA`), `3` animais oficiais (`#94009FFE`, `#46472CDF`, `#0A3391E0`) e `17` eventos de auditoria preservados 100% ao final da execução (sem `TRUNCATE` nem reset).

