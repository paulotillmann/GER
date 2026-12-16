# GER — SPEC-05 — Plano de Implementação

**Data:** 14/12/2026  
**Módulo:** **SPEC-05 — Nascimento e Bezerro ao Pé**  
**Fonte Normativa Oficial:** [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) (`GER_SPEC_05_Nascimento_Bezerro_ao_Pe.md`, `GER_MODELO_DE_DADOS.md`, `RN01`, `RN02`, `RN04`, `RN05`, `RN06`, `RN10`)  
**Workspace / Ambiente:** `C:\GER` · Supabase `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, `sa-east-1`, Postgres `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**

---

## 1. Objetivo e Escopo Oficial

Implementar o módulo operacional **Nascimento e Bezerro ao Pé (`/nascimentos`, tela `NASCIMENTOS`)**, contemplando integralmente os critérios `T05.01`..`T05.07`:

1. **Registro de parto / nascimento com data completa:**
   - Campos obrigatórios: mãe (`mae_id`), data completa do parto (`data_parto`), lista de 1 a N crias (suporte a gêmeos no mesmo parto) com `sexo` (`M` | `F`) e `raca_id` (raça ativa) para cada cria, e `chave_idempotencia` por operação para prevenir duplicação por reenvio (`T05.05`).
   - Cada cria recebe UUID interno próprio e imutável em `public.animais`, categoria inicial `BEZERRO_AO_PE`, `origem_cadastro = 'NASCIMENTO'`, referência materna (`mae_id`), `dia_nascimento` e `mes_nascimento` derivados exatamente da `data_parto`, e **herança obrigatória do pasto atual da mãe (`pasto_id = mae.pasto_id`) aplicada no PostgreSQL**.
   - **Promoção atômica no primeiro parto (`T05.01`):** quando a mãe selecionada é fêmea `SOLTEIRO`, a rotina executa `private.promover_femea_para_matriz(mae_id, mes_parto, ano_parto, 'SPEC05_PRIMEIRO_PARTO')` na **mesma transação**, alocando o próximo número sequencial via `private.alocar_proximo_numero_matriz()` (`FOR UPDATE`), registrando mês/ano do parto em `mes_matriz`/`ano_matriz`, preservando UUID/mãe/pasto da mãe e auditando `PROMOCAO_MATRIZ` + `REGISTRO_NASCIMENTO`.
   - **Parto posterior de matriz existente (`T05.02`):** preserva o `numero_matriz` original da mãe sem alocar nova numeração nem alterar `mes_matriz`/`ano_matriz`.
   - **Parto gemelar / múltiplas crias (`T05.03`):** vincula todas as crias ao mesmo `parto_id` em `public.crias_parto`; quando é o 1º parto de fêmea solteira, promove a mãe **uma única vez**.
   - **Atomicidade integral (`T05.04`):** qualquer falha de validação ou erro em qualquer uma das crias reverte integralmente `partos`, crias já processadas, promoção da mãe, `contador_matriz` e auditoria.
2. **Cadastro inicial de cria legada já ao pé (`T05.06`):**
   - Para bezerros ao pé já existentes no rebanho no início da implantação, sem fabricar data completa nem evento sintético em `public.partos`: aceita `mae_id` (matriz existente `MATRIZ`), `sexo`, `raca_id`, `dia_nascimento`/`mes_nascimento` **opcionais**, herdando automaticamente `pasto_id` da matriz, com `origem_cadastro = 'LEGADO'` e `categoria = 'BEZERRO_AO_PE'`.
3. **Status materno derivado (`T05.07` e `RN06`):**
   - Status **Com bezerro ao pé** (`crias_ao_pe_count > 0`) vs **Sem bezerro ao pé** (`crias_ao_pe_count = 0`) derivado dinamicamente em tempo real da existência de registros em `public.animais` vinculados à mãe com `categoria = 'BEZERRO_AO_PE'`. Exibido em `/nascimentos`, `/matrizes` e `/animais`.
4. **Política de validação histórica e eventos retroativos:**
   - Partos registrados em `public.partos` são **append-only** nesta SPEC (sem botão de edição ou exclusão retroativa; correções operacionais futuras dependem de protocolo homologado).
   - Impede data futura (`> current_date America/Sao_Paulo`), data anterior a `1900-01-01`, data duplicada na mesma data para a mesma mãe (`idx_partos_mae_data_unique`), parto de `MATRIZ` anterior ao seu `mes_matriz`/`ano_matriz` conhecido (quando preenchido), e parto de fêmea em data `<= data_parto` do próprio parto que lhe deu origem em `crias_parto`.

### Limites Explícitos (Fora de Escopo)
- **NÃO** implementar **SPEC-06** (`desmames` ou transição `BEZERRO_AO_PE -> SOLTEIRO`), **SPEC-07** (`movimentacoes` entre pastos), **SPEC-08** (`aplicacoes_vacina`) ou **SPEC-09** (`consultas`).
- **NÃO** controlar prenhez (`RN04`) e **NÃO** inventar restrições numéricas não especificadas (ex.: intervalo mínimo em dias entre partos além da prevenção de duplicidade exata na mesma data e inconsistência cronológica direta).

---

## 2. Fluxograma Funcional (Nascimento e Promoção Automática)

```mermaid
flowchart TD
  A["Início: Operador / Admin acessa Registrar Nascimento"] --> B["Seleciona Mãe (SOLTEIRO F ou MATRIZ F), Data Completa e Cria(s) [M/F + Raça]"]
  B --> C{"Idempotência: chave já processada?"}
  C -- "Sim (mesmo payload)" --> Z["Retorna parto já registrado sem duplicar crias ou contador"]
  C -- "Não" --> D["PostgreSQL bloqueia linha da mãe (FOR UPDATE) e valida sexo='F', categoria != BEZERRO_AO_PE e histórico/data"]
  D --> E{"Mãe é fêmea SOLTEIRO (1º parto)?"}
  E -- "Sim" --> F["Lock GLOBAL em contador_matriz (FOR UPDATE) -> Aloca próximo número sequencial (ex.: 965 -> 966)"]
  F --> G["Promove mãe para MATRIZ mantendo UUID/pasto/vínculos e grava mês/ano do parto"]
  E -- "Não (já é MATRIZ)" --> H["Preserva número próprio original da matriz sem alterar o contador"]
  G --> I["Insere public.partos (1 registro com data completa)"]
  H --> I
  I --> J["Loop sobre cada cria (1 ou gêmeos): insere em public.animais (BEZERRO_AO_PE, NASCIMENTO, pasto da mãe, dia/mês da data) e cria vínculo em public.crias_parto"]
  J --> K{"Erro em alguma cria ou constraint?"}
  K -- "Sim" --> L["ROLLBACK integral: desfaz cria(s), parto, promoção e contador"]
  K -- "Não" --> M["COMMIT: grava auditoria REGISTRO_NASCIMENTO (+ PROMOCAO_MATRIZ quando 1º parto) e deriva status Com bezerro ao pé"]
```

---

## 3. Banco de Dados, Locks Transacionais e RLS (Migration Forward)

Migration prevista: `supabase/migrations/<version>_spec05_nascimento_bezerro_ao_pe.sql`.

1. **Tabelas e extensões:**
   - `public.animais`: nova coluna `chave_idempotencia uuid null` (`idx_animais_chave_idempotencia_unique` parcial único) + `animais_bezerro_mae_obrigatoria_check` (`categoria <> 'BEZERRO_AO_PE' or mae_id is not null`).
   - `public.partos`: `id`, `mae_id` (`FK -> animais`), `data_parto date`, `origem = 'NASCIMENTO'`, `promoveu_mae`, `numero_matriz_atribuido`, `chave_idempotencia` (`UNIQUE`), `operador_id` (`FK -> usuarios`), `created_at`, `UNIQUE (mae_id, data_parto)` e índices em todas as FKs (`idx_partos_mae_id`, `idx_partos_operador_id`). `SELECT` exclusivo para `usuario_tem_tela('NASCIMENTOS')`; zero `INSERT`/`UPDATE`/`DELETE` diretos pela API.
   - `public.crias_parto`: `parto_id` (`FK -> partos`), `cria_id` (`UNIQUE FK -> animais`), `created_at`, PK composta `(parto_id, cria_id)`. `SELECT` exclusivo para `usuario_tem_tela('NASCIMENTOS')`.
2. **Ordem determinística de locks (prevenção de deadlocks):**
   - `pg_advisory_xact_lock(hashtext('ger_parto_idem:' || p_chave_idempotencia::text))` → `SELECT ... FROM public.animais WHERE id = p_mae_id FOR UPDATE` → (se `SOLTEIRO`) `private.promover_femea_para_matriz` que adquire `FOR UPDATE` em `public.contador_matriz`.
3. **Preservação e evolução dos triggers:**
   - `private.prepare_animal()` passa a permitir inserção de `BEZERRO_AO_PE` com herança de pasto mesmo que o pasto atual da mãe tenha sido inativado posteriormente (`NOT_FOUND` continua bloqueado), mantendo bloqueio de criação direta de `BEZERRO_AO_PE` / `MATRIZ` pelo PostgREST (`SQLSTATE 42501`) e imutabilidade de `chave_idempotencia` em `UPDATE`.
   - `private.audit_animal()` passa a registrar `CRIACAO_CRIA_LEGADA` quando `BEZERRO_AO_PE` tem origem `LEGADO` (e `CRIACAO_ANIMAL` para `NASCIMENTO`, além de `REGISTRO_NASCIMENTO` no evento composto do parto).
   - `private.alocar_proximo_numero_matriz` e `private.promover_femea_para_matriz` continuam com **ZERO grant** para `public`, `anon` e `authenticated`.
4. **Catálogo `public.telas`, RLS e RPCs (`Anti-Advisor 0028/0029`):**
   - Ativar `NASCIMENTOS` (`implementada = true`).
   - Policy única `animais_select_authorized`: `ANIMAIS` OR (`MATRIZES` + `MATRIZ`) OR (`NASCIMENTOS` + `BEZERRO_AO_PE`).
   - Seletores e RPCs com lógica `SECURITY DEFINER` em `private.*` e wrappers `SECURITY INVOKER` em `public`:
     - `ger_listar_maes_seletor_nascimentos()`
     - `ger_listar_racas_seletor_nascimentos()`
     - `ger_listar_pastos_seletor_nascimentos()`
     - `ger_listar_status_ao_pe_matrizes()`
     - `ger_registrar_nascimento(uuid, date, jsonb, uuid)`
     - `ger_cadastrar_cria_legada_ao_pe(uuid, text, uuid, smallint, smallint, uuid)`

---

## 4. Estratégia de Isolamento do Contador Global e Dados Oficiais (Seção 6)

Para testar **100%** dos cenários obrigatórios sem alterar dados oficiais nem deixar o contador oficial `965` avançado ao término da bateria:

1. **Dados oficiais preservados sem uso em testes:** a Matriz oficial `965` (`#D0038D1E`) e os animais `#94009FFE`, `#46472CDF`, `#0A3391E0` jamais serão alvos de partos, edições ou promoções.
2. **Fase A (sem avançar o contador `965`):** criação de matrizes temporárias fora de ordem (`nº 11` e `nº 12`) e fêmeas solteiras temporárias identificadas por UUID para validar `T05.02`, `T05.05`, `T05.06`, `T05.07`, concorrência em matrizes existentes, RLS/permissões e regressões mantendo `contador_matriz = 965`.
3. **Fase B (SQL transacional `BEGIN ... ROLLBACK`):** execução real das rotinas autenticadas como usuário de teste (com `request.jwt.claims` + sessão válida) dentro de transações encerradas com `ROLLBACK` para `T05.01`, `T05.03`, `T05.04`, `T05.05` (1º parto idempotente) e negativas — testando alocação `965 -> 966` e reversão integral sem consumo real do contador.
4. **Fase C (Concorrência multi-conexão e E2E real no navegador):** execução sobre fêmeas solteiras temporárias isoladas e, imediatamente após a captura das evidências, remoção cirúrgica exclusiva dos registros do manifesto de teste e restauração controlada do registro `public.contador_matriz` ao estado exato de linha de base (`ultimo_numero = 965`, `updated_by = Paulo Tillmann`, `updated_at = 2026-12-14T19:46:00.063621+00:00`) durante o teardown privilegiado da bateria, sem alterar RLS, triggers, constraints nem deixar qualquer mecanismo de contorno permanente no banco ou no código.

---

## 5. Matriz de Permissões e Interface Desktop Only

| Perfil / Estado | `/nascimentos` (UI) | `partos` / `crias_parto` | `BEZERRO_AO_PE` (`SELECT`) | `ger_registrar_nascimento` / `ger_cadastrar_cria_legada_ao_pe` |
|---|---|---|---|---|
| Anônimo / Pendente / Bloqueado / Troca obrigatória | Bloqueado (`307`) | `0` / `42501` | `0` | `42501` |
| Operador sem `NASCIMENTOS` (incl. só `ANIMAIS` ou só `MATRIZES`) | `/acesso-negado` (`307`) | `0` | Conforme tela | `42501` |
| Operador com `NASCIMENTOS` (não admin) | Permitido (`200`) | Permitido | Apenas `BEZERRO_AO_PE` + seletor de mães | Permitido |
| Administrador Ativo | Permitido (`200`) | Permitido | Integral | Permitido |

### Componentes Desktop Only (Brasa 60/30/10)
- `src/lib/nascimentos/validation.ts`, `src/app/nascimentos/page.tsx`, `src/app/nascimentos/NascimentosClient.tsx`.
- Ajuste fino no header de `AppShell.tsx` para 7 pills caberem sem quebra nem overflow em `1280×720`, preservando `logo-GER.png` e `CowIcon`.
- Integração mínima em `permissions.ts`, `validation.ts`, `src/app/page.tsx`, `MatrizesClient.tsx` / `matrizes/page.tsx` (status `Com/Sem bezerro ao pé`), `AnimaisClient.tsx` (status derivado + legenda SPEC-05) e `UsuariosClient.tsx` (auditoria `REGISTRO_NASCIMENTO` e `CRIACAO_CRIA_LEGADA`).
