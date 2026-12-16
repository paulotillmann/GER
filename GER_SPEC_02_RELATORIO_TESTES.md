# GER — SPEC-02 — Relatório de Testes e Evidências

**Data:** 13/12/2026 *(UTC: 14/12/2026)*  
**Escopo testado:** **SPEC-02 — Cadastros Básicos: Pastos, Raças e Vacinas**  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`)  
**Escopo visual:** Exclusivamente **Desktop Only** (`1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440`)

---

## 1. Resumo dos Resultados

| Categoria | PASS | FAIL | BLOCKED | NOT RUN |
|---|---|---|---|---|
| Funcionais (`T02.01`, `T02.02`, `T02.03`, `T02.04`, `UI-01`..`UI-04`, `AUD-01`) | 9 | 0 | 0 | 0 |
| Segurança & Integridade (`SEC-01`..`SEC-03`, `T02.05`, `T02.06`, `UI-05`) | 6 | 0 | 0 | 0 |
| Regressão SPECs 00 e 01 (`REG-01`..`REG-05`) | 5 | 0 | 0 | 0 |
| Homologação Visual Desktop Only (`VIS-01` — 5 resoluções × 5 telas + 4 modais/abas) | 1 | 0 | 0 | 0 |
| **Total da Bateria Executada (`task-268`)** | **21** | **0** | **0** | **0** |

Checks estáticos e de governança executados após a última edição (`task-264` e varredura pós-build):
- `pnpm typecheck` (`tsc --noEmit`): **PASS** (exit `0`)
- `pnpm lint` (`eslint`): **PASS** (exit `0`, 0 warnings)
- `pnpm build` (`next build`): **PASS** (exit `0`, rotas `/pastos`, `/racas`, `/vacinas` geradas como dinâmicas)
- Varredura de exposição de segredos em `src/` e `.next/static/`: **PASS**
- Sincronização de migrations (`7/7` locais × remotas): **PASS**
- Security e Performance Advisors (`get_advisors`): **PASS** (0 novos alertas de segurança)

---

## 2. Resultado Individual dos Testes

| ID | Categoria | Descrição | Resultado | Evidência Real Observada |
|---|---|---|---|---|
| `T02.01` | Funcional | Pasto homônimo em outra fazenda aceito | **PASS** | `"Retiro Norte 480398"` aceito em `"Fazenda Boa Vista 480398"` e `"Fazenda Santa Fé 480398"` via `ger_salvar_pasto` e persistido com normalização de espaços. |
| `T02.02` | Funcional | Duplicidade de pasto na mesma fazenda rejeitada | **PASS** | Inclusão (`"  retiro   norte  480398 "` em `"fazenda boa   vista 480398"`) e edição para colidir na mesma fazenda retornaram `SQLSTATE 23505`. Na UI, modal exibiu `"Já existe um pasto cadastrado com este nome..."`. |
| `T02.03` | Funcional | Nomes vazios ou só espaços rejeitados | **PASS** | `"   "`, `""` e `"  \t "` rejeitados com `SQLSTATE 22023` nas RPCs (`ger_salvar_pasto`, `ger_salvar_raca`, `ger_salvar_vacina`), `SQLSTATE 23514` (`CHECK` constraint) em `INSERT` direto via PostgREST, e bloqueados no modal UI (`"Informe o nome da fazenda."`). |
| `T02.04` | Funcional | Raça e Vacina duplicadas rejeitadas | **PASS** | `"nelore teste 480398"` (vs `"Nelore Teste 480398"`) e `"AFTOSA  TESTE 480398"` (vs `"Aftosa Teste 480398"`) rejeitadas com `SQLSTATE 23505`. |
| `T02.05` | Segurança | Usuário sem tela não acessa nem altera via API | **PASS** | Usuário `ATIVO` sem telas da SPEC-02 recebeu `307 /acesso-negado` em `/pastos`, `/racas`, `/vacinas` e `SQLSTATE 42501` nas RPCs e `INSERT` PostgREST; operador com apenas `PASTOS` acessou `/pastos` (`200`) e recebeu `307 /acesso-negado` e `42501` em `racas`/`vacinas`. |
| `T02.06` | Integridade | Exclusão física bloqueada e inativação preserva IDs | **PASS** | `DELETE` direto via PostgREST retornou `42501` nas 3 tabelas (`pastos`, `racas`, `vacinas`). Inativação e reativação via `ger_alterar_status_pasto` preservaram integralmente o UUID e o registro. |
| `SEC-01` | Segurança | Acesso anônimo (`anon`) negado nas 3 tabelas | **PASS** | `SELECT` e `INSERT` como `anon` retornaram `SQLSTATE 42501` em `pastos`, `racas` e `vacinas`. |
| `SEC-02` | Segurança | Rotas SPEC-02 sem sessão bloqueadas | **PASS** | `GET /pastos`, `/racas` e `/vacinas` sem cookies retornaram `307` redirecionando para `/login`. |
| `SEC-03` | Segurança | `PENDENTE`, `BLOQUEADO` e `trocar_senha_obrigatorio` bloqueados | **PASS** | `GET /pastos` redirecionou `307` para `/pendente`, `/bloqueado` e `/redefinir-senha?motivo=troca-obrigatoria`; RLS retornou `0` linhas e RPC retornou `42501`. |
| `UI-01` | E2E UI | Login no navegador e Dashboard SPEC-02 | **PASS** | Login real em `/login` no Chrome headless direcionou para `/` exibindo cards dinâmicos de Pastos, Raças e Vacinas com contagens ao vivo. |
| `UI-02` | E2E UI | Fluxo completo de Pastos na UI | **PASS** | Testados em navegador real: paginação (`Página 1 de 2` ↔ `Página 2 de 2` com 12 registros), ordenação por coluna, filtro por fazenda, validação vazia, erro de duplicidade no modal, inclusão, busca, inativação e persistência após reload completo. |
| `UI-03` | E2E UI | Fluxo completo de Raças na UI | **PASS** | Inclusão, busca, edição e persistência pós-reload validados para `"Guzerá Edit 480398"`. |
| `UI-04` | E2E UI | Fluxo completo de Vacinas na UI | **PASS** | Inclusão e listagem validados para `"Raiva UI 480398"`. |
| `UI-05` | Permissões UI | Menu dinâmico e Home de operador restrito | **PASS** | Operador com `INICIO` + `PASTOS` exibiu exatamente `["Início", "Pastos"]` no menu superior/dock e apenas o card `Cadastro de Pastos` em `/`. |
| `AUD-01` | Auditoria | Auditoria SPEC-02 gravada e exibida na UI | **PASS** | `CRIACAO_PASTO`, `INATIVACAO_PASTO`, `CRIACAO_RACA`, `EDICAO_RACA` e `CRIACAO_VACINA` registrados em `public.auditoria_acesso` e exibidos na aba `Auditoria de Acesso` em `/usuarios` com alvo formatado. |
| `VIS-01` | Desktop Only | Homologação visual nas 5 resoluções desktop | **PASS** | `29` capturas PNG em `docs/evidencias-spec02/` (`1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440` para `/`, `/pastos`, `/racas`, `/vacinas`, `/perfis` + 4 modais/abas); `0` overflows horizontais, `0` quebras de nav pills, `0` recortes de tabela, `0` erros JS/console. |
| `REG-01` | Regressão | Invalidação imediata de sessão em rotas SPEC-02 | **PASS** | Após revogação em `auth.sessions`, `ger_sessao_atual_valida` retornou `false` e `GET /pastos` retornou `307 /login`. |
| `REG-02` | Regressão | Imutabilidade de `auditoria_acesso` | **PASS** | `UPDATE` e `DELETE` em `public.auditoria_acesso` bloqueados com `SQLSTATE 42501`. |
| `REG-03` | Regressão | Proteções de perfis (`Administrador` e em uso) | **PASS** | `ger_excluir_perfil` rejeitou perfil em uso (`PROFILE_IN_USE`) e perfil `Administrador` (`PROTECTED_PROFILE`). Modal em `/perfis` exibiu `Pastos`, `Raças`, `Vacinas` e ocultou módulos `SPEC-03–09`. |
| `REG-04` | Regressão | Contas oficiais preservadas | **PASS** | `Paulo Tillmann` (`ATIVO`, `Administrador`, `trocar_senha_obrigatorio = false`) e `Rogerio` (`PENDENTE`, `perfil_id = null`) intactos durante e após os testes. |
| `REG-05` | Regressão | Login inválido e Logout CSRF-safe | **PASS** | Senha inválida rejeitada no Auth; `POST /auth/logout` retornou `403` para `Origin: https://evil.example` e `303` para origem válida. |

---

## 3. Evidências Visuais (`docs/evidencias-spec02/`)

Todas as `29` capturas foram geradas via Chrome headless contra o servidor Next.js em produção (`next start`, pós-build final) e inspecionadas visualmente:
- `inicio-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `pastos-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `racas-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `vacinas-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `perfis-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`
- `pastos-modal-1366x768.png`
- `perfis-modal-spec02-1366x768.png` *(validado após ajuste de layout fixando cabeçalho/rodapé em `768px` de altura)*
- `usuarios-auditoria-spec02-1366x768.png`
- `inicio-operador-pastos-1366x768.png`

---

## 4. Comparativo de Advisors e Limpeza Pós-Testes

### Security Advisors (`get_advisors`)
- **Baseline pré-SPEC-02:** 2 avisos `WARN` da função nativa da plataforma (`public.rls_auto_enable()`) + 1 aviso `WARN` (`auth_leaked_password_protection` — exclusivo do plano Pro+).
- **Pós-SPEC-02:** **exatamente os mesmos 3 avisos** (`0` novos alertas de segurança em tabelas, policies, triggers ou RPCs).

### Performance Advisors (`get_advisors`)
- **Baseline pré-SPEC-02:** `1` aviso `INFO` (`unused_index` em `idx_perfil_telas_tela_codigo`), `0` `multiple_permissive_policies`, `0` `unindexed_foreign_keys`.
- **Pós-SPEC-02:** `0` `multiple_permissive_policies`, `0` `unindexed_foreign_keys`, `0` `auth_rls_initplan`. Apenas `2` avisos `INFO` `unused_index` (`idx_perfil_telas_tela_codigo` e `idx_pastos_ativo_fazenda_nome`), mantidos para suportar consultas filtradas/ordenadas futuras em produção.

### Estado Limpo Pós-Testes (verificado via `execute_sql`)
- `auth_users_count = 2` (`Paulo Tillmann` e `Rogerio`)
- `usuarios_count = 2`
- `perfis_count = 1` (`Administrador`)
- `telas_implementadas_count = 6` (`INICIO`, `PASTOS`, `RACAS`, `VACINAS`, `USUARIOS`, `PERFIS`)
- `auditoria_count = 2` (apenas os 2 eventos oficiais originais)
- `pastos_count = 0`, `racas_count = 0`, `vacinas_count = 0` (nenhum dado fictício permanente mantido)
