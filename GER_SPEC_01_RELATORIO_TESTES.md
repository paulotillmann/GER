# GER — SPEC-01 — Relatório de Implementação e Testes

**Data:** 11/12/2026  
**Escopo autorizado:** **SPEC-01 — Usuários, Perfis e Permissões** + Adequação Global **Desktop Only**  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`)

---

## 1. Resumo Executivo

A **SPEC-01 — Gestão de Usuários, Perfis e Permissões** e a adequação definitiva **Desktop Only** foram implementadas sobre a fundação da SPEC-00, seguindo integralmente o **Brasa Design System**:

- Todos os **10 cenários específicos da SPEC-01 (`T01.01` a `T01.10`)** foram executados contra o backend Supabase real e o servidor Next.js, obtendo **`10/10 PASS`**.
- A pendência `PEND-00-05` (**`T00.10`**, homologação visual das telas autenticadas em resolução desktop) foi concluída com **`PASS`**.
- As pendências de SMTP e fluxo real de e-mail (`PEND-00-01` a `PEND-00-04`, envolvendo `T00.02` e `T00.04`) permanecem abertas por autorização formal como gate obrigatório de produção.
- Nenhuma tabela operacional das SPECs `02–09` foi criada e a **SPEC-02 não foi iniciada**.

---

## 2. Diagnóstico Inicial

- Estado herdado da SPEC-00: 1 migration aplicada (`20261211205229_spec00_fundacao_autenticacao.sql`), 4 tabelas (`usuarios`, `perfis`, `telas`, `perfil_telas`) com `0` registros, `0` usuários em `auth.users`.
- Pendências registradas em [GER_PENDENCIAS_TECNICAS.md](./GER_PENDENCIAS_TECNICAS.md): `PEND-00-01` a `PEND-00-05`.
- Componentes base (`AppShell.tsx`, `AuthShell.tsx`, `layout.tsx`) continham estruturas exclusivas mobile (botão menu, gaveta mobile e barra inferior fixa `md:hidden`), removidas na adequação Desktop Only.

---

## 3. Requisitos Implementados

- **Provisionamento seguro do 1º administrador:** RPC `public.ger_bootstrap_primeiro_admin` (restrita a `service_role`, uso único travado por advisory lock e `private.bootstrap_estado`) + utilitário local `scripts/bootstrap-primeiro-admin.mjs` (`pnpm run admin:bootstrap`) usando a Supabase Auth Admin API e exigindo troca obrigatória de senha no primeiro acesso (`trocar_senha_obrigatorio`).
- **Gestão de usuários (`/usuarios`):** listagem completa com status de confirmação de e-mail, busca, filtros e 4 KPIs clicáveis (`Total`, `Pendentes`, `Ativos`, `Bloqueados`), aprovação transacional de usuário pendente confirmado com atribuição de perfil (registrando `aprovado_por` e `aprovado_em`), edição de nome e perfil, bloqueio, reativação e aba de **Auditoria de Acesso**.
- **Gestão de perfis (`/perfis`):** criação, edição e exclusão controlada de perfis personalizados com vinculação exclusiva às telas implementadas não-administrativas (sem permissões granulares por operação), proteção do perfil `Administrador` (`protegido = true`) e bloqueio de exclusão de perfis em uso.
- **Permissões por tela e revogação:** menu dinâmico no `AppShell` exibindo apenas telas autorizadas (sem módulos futuros `implementada = false`), proteção em cascata no `proxy.ts`, Server Components (`requireActiveUser`, `requireAdminUser`) e RLS/RPCs no PostgreSQL com efeito imediato mesmo com JWT/cookies antigos.
- **Proteção do último administrador ativo:** validada em trigger transacional com `pg_advisory_xact_lock`, inclusive sob chamadas concorrentes.

---

## 4. Arquivos Criados e Alterados

### Criados
- `supabase/migrations/20261211214006_spec01_usuarios_perfis_permissoes.sql`
- `supabase/migrations/20261211214204_spec01_rls_performance_refinement.sql`
- `scripts/bootstrap-primeiro-admin.mjs`
- `src/lib/auth/permissions.ts`
- `src/app/usuarios/page.tsx` e `src/app/usuarios/UsuariosClient.tsx`
- `src/app/perfis/page.tsx` e `src/app/perfis/PerfisClient.tsx`
- `GER_ALTERACAO_ESCOPO_DESKTOP_ONLY.md`
- `GER_PENDENCIAS_TECNICAS.md`
- `GER_SPEC_01_RELATORIO_TESTES.md`
- Evidências visuais PNG em `docs/evidencias-spec01/`

### Alterados
- `package.json` (script `admin:bootstrap`)
- `src/types/database.types.ts` (regenerado via `generate_typescript_types`)
- `src/lib/auth/validation.ts` (rotas `/usuarios` e `/perfis` em `ALLOWED_INTERNAL_PATHS`)
- `src/lib/supabase/proxy.ts` (troca obrigatória de senha, consulta de `perfis` e `perfil_telas` no banco e guarda de telas)
- `src/lib/auth/session.ts` (`navItems`, `permittedScreenCodes`, `requireActiveUser(code)`, `requireAdminUser`)
- `src/app/redefinir-senha/page.tsx` e `src/app/redefinir-senha/RedefinirSenhaForm.tsx` (suporte a `motivo=troca-obrigatoria`)
- `src/app/layout.tsx`, `src/components/auth/AuthShell.tsx`, `src/components/shell/AppShell.tsx`, `src/app/globals.css` (Desktop Only + `@layer components`)
- `src/app/page.tsx` (atalhos dinâmicos por perfil)
- `GER_SPECS_COMPLETO.md` (registro das decisões de escopo Desktop Only e autorização)
- `docs/GER_ARQUITURA_E_MODELO_DADOS.md` e `GER_STATUS_ATUAL.md`

### Preservados
- `supabase/migrations/20261211205229_spec00_fundacao_autenticacao.sql`
- `GER_SPEC_00_RELATORIO_TESTES.md` e `GER_SPEC_00_RELATORIO_HOMOLOGACAO.md`

---

## 5. Adequações Desktop Only

- Formalizadas em [GER_ALTERACAO_ESCOPO_DESKTOP_ONLY.md](./GER_ALTERACAO_ESCOPO_DESKTOP_ONLY.md) e registradas em [GER_SPECS_COMPLETO.md](./GER_SPECS_COMPLETO.md).
- Removidas do `AppShell.tsx` as estruturas exclusivas mobile (botão hambúrguer, estado `mobileMenuOpen`, gaveta lateral mobile e barra inferior fixa `nav[aria-label="Navegação rápida"]`).
- `AuthShell.tsx` e `AppShell.tsx` ajustados exclusivamente para layout desktop (`1280×720` até `2560×1440`), mantendo integralmente o **Brasa Design System** (60% `#EFE8DC`, 30% `#1E4A3D`, 10% `#F07A2E`, Politicômetro e Tendra desktop).

---

## 6. Migrations Criadas e Aplicadas

| Versão | Nome | Arquivo Local |
|---|---|---|
| `20261211205229` | `spec00_fundacao_autenticacao` *(preservada)* | `supabase/migrations/20261211205229_spec00_fundacao_autenticacao.sql` |
| `20261211214006` | `spec01_usuarios_perfis_permissoes` | `supabase/migrations/20261211214006_spec01_usuarios_perfis_permissoes.sql` |
| `20261211214204` | `spec01_rls_performance_refinement` | `supabase/migrations/20261211214204_spec01_rls_performance_refinement.sql` |

---

## 7. Estruturas de Banco de Dados

- **Colunas adicionadas:** `public.usuarios.trocar_senha_obrigatorio` (`boolean`, default `false`) e `public.telas.somente_admin` (`boolean`, default `false`).
- **Novas tabelas:** `public.auditoria_acesso` (trilha imutável com índices em todas as FKs e `created_at desc`) e `private.bootstrap_estado` (controle único do primeiro admin, com índice `idx_bootstrap_estado_admin_usuario_id`).
- **Seeds aplicados:** perfil protegido `Administrador` (`is_admin = true`, `protegido = true`) e catálogo de 13 telas (3 implementadas: `INICIO`, `USUARIOS`, `PERFIS`; 10 futuras com `implementada = false`).
- **Triggers de governança:** `trg_usuarios_governance`, `trg_perfis_governance`, `trg_perfil_telas_governance` no schema `private`.
- **RPCs (`SECURITY INVOKER`):** `ger_listar_usuarios_admin`, `ger_aprovar_usuario`, `ger_atualizar_usuario`, `ger_bloquear_usuario`, `ger_reativar_usuario`, `ger_salvar_perfil`, `ger_excluir_perfil`, `ger_confirmar_troca_senha_obrigatoria`.
- **RPC de bootstrap (`SECURITY DEFINER`, exclusivo `service_role`):** `ger_bootstrap_primeiro_admin`.

---

## 8. Políticas de Segurança e RLS

- **Privilégios mínimos:** `anon` sem acesso; `authenticated` recebe `SELECT/UPDATE` em `usuarios` (trigger impede não-admins de alterar qualquer campo além do próprio `trocar_senha_obrigatorio = false`), `SELECT/INSERT/UPDATE/DELETE` em `perfis`, `SELECT/INSERT/DELETE` em `perfil_telas`, e `SELECT/INSERT` (imutável) em `auditoria_acesso` sob verificação obrigatória de `private.usuario_e_admin()`.
- **Advisors (`get_advisors`):**
  - **Security:** `0` novos alertas nas tabelas, policies, triggers ou RPCs da SPEC-01 (apenas os 2 avisos pré-existentes da função nativa `public.rls_auto_enable()`).
  - **Performance:** `0` alertas `multiple_permissive_policies` e `0` `unindexed_foreign_keys`.

---

## 9. Procedimento de Criação do Administrador

- Comando local documentado: `pnpm run admin:bootstrap` (`scripts/bootstrap-primeiro-admin.mjs`).
- Executa exclusivamente em ambiente local confiável com `SUPABASE_SECRET_KEY` (ou `SUPABASE_SERVICE_ROLE_KEY`) informada na sessão do terminal.
- Cria a identidade confirmada via `supabase.auth.admin.createUser` e invoca `ger_bootstrap_primeiro_admin`, marcando `trocar_senha_obrigatorio = true` e registrando `BOOTSTRAP_ADMIN` em `public.auditoria_acesso` e `private.bootstrap_estado`.
- Nenhuma senha fixa ou chave privada existe no repositório ou no frontend.

---

## 10. Resultado Individual dos Testes (SPEC-01)

| ID | Cenário | Resultado | Evidência Observada |
|---|---|---|---|
| `T01.01` | Primeiro admin criado com segurança e troca obrigatória de senha | **PASS** | `ger_bootstrap_primeiro_admin` criou admin ativo com `trocar_senha_obrigatorio=true`; `GET /` redirecionou `307 /redefinir-senha?motivo=troca-obrigatoria`; após `updateUser` + `ger_confirmar_troca_senha_obrigatoria`, `GET /` retornou `200`; reuso da RPC via `authenticated` negado (`permission denied`). |
| `T01.02` | Aprovação transacional com perfil | **PASS** | Aprovação de usuário sem e-mail confirmado recusada (`O usuário precisa confirmar o e-mail antes de ser aprovado.`); aprovação de usuário confirmado via `ger_aprovar_usuario` ativou conta com `perfil_id`, `aprovado_por` e `aprovado_em` + log `APROVACAO_USUARIO`. |
| `T01.03` | Usuário pendente não se aprova | **PASS** | Chamada de usuário `PENDENTE` a `ger_aprovar_usuario` e `UPDATE` direto em `usuarios` recusados (`42501: Acesso restrito a administradores ativos.`). |
| `T01.04` | Operador não gerencia usuários | **PASS** | Operador ativo bloqueado em `ger_listar_usuarios_admin` (`42501`), `auditoria_acesso` (`0` linhas) e `usuarios` (vê apenas `1` própria linha). |
| `T01.05` | Menu dinâmico e URL coerentes | **PASS** | Operador recebeu menu `["Início"]` (`href="/usuarios"`, `href="/perfis"`, `href="/pastos"` ausentes) e recebeu `307 /acesso-negado` ao acessar `/usuarios` e `/perfis` diretamente; Admin recebeu `["Início","Usuários","Perfis"]` e acesso `200`. |
| `T01.06` | API direta negada | **PASS** | Operador recebeu `42501` em RPCs admin, `0` linhas em `auditoria_acesso`, e `ger_salvar_perfil` rejeitou vinculação de tela `USUARIOS` (`somente_admin`) e `PASTOS` (`implementada = false`). |
| `T01.07` | Bloqueio efetivo com sessão/JWT antigo | **PASS** | Após `ger_bloquear_usuario`, cookies antigos do operador redirecionaram `GET /` para `307 /bloqueado` e JWT antigo recebeu `0` linhas em `perfis` e `telas`. |
| `T01.08` | Último admin protegido (solo e concorrência) | **PASS** | Bloqueio e rebaixamento solo do último admin rejeitados (`LAST_ADMIN_PROTECTED`); disputa concorrente (`Promise.all`) entre 2 admins bloqueando um ao outro resultou em exatamente 1 bloqueio e `activeAdminsRemainingAfterRace = 1`. |
| `T01.09` | Mudança de perfil efetiva com sessão antiga | **PASS** | Remoção da tela `INICIO` do perfil redirecionou sessão antiga para `307 /acesso-negado`; restauração restabeleceu `200` imediatamente. |
| `T01.10` | Perfil protegido e perfil em uso não removidos | **PASS** | Edição do perfil `Administrador` rejeitada (`PROTECTED_PROFILE`); exclusão de `Operador Campo` em uso rejeitada (`PROFILE_IN_USE`); exclusão de `Visitante Temp` sem vínculos concluída (`none`). |

---

## 11. Evidências Visuais Desktop (5 Resoluções)

Validação executada via Google Chrome headless + CDP nas 5 resoluções de referência (`1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440`), com **21 verificações**, `0` erros de console, `0` exceções JS, `0` overflows horizontais e `hasMobileBottomBar = false` em todas as telas:
- Capturas salvas em `docs/evidencias-spec01/`:
  - `login-1366x768.png`, `login-2560x1440.png`, `cadastro-1366x768.png`, `acesso-negado-1366x768.png`
  - `pendente-1366x768.png`, `bloqueado-1366x768.png`, `inicio-operador-1366x768.png`, `inicio-admin-1366x768.png`
  - `usuarios-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`, `usuarios-modal-aprovar-1366x768.png`, `usuarios-auditoria-1366x768.png`
  - `perfis-{1280x720,1366x768,1440x900,1920x1080,2560x1440}.png`, `perfis-modal-novo-1366x768.png`
- Na inspeção visual inicial detectou-se sobreposição do ícone `<Search>` no placeholder de busca em `/usuarios`; corrigido envolvendo as classes utilitárias de componente em `@layer components` em [globals.css](file:///c:/GER/src/app/globals.css), reconstruído e revalidado nas capturas finais.

---

## 12. Resultado Atualizado dos Testes da SPEC-00

| ID | Descrição | Estado Atual | Observação |
|---|---|---|---|
| `T00.01`, `T00.03`, `T00.05`–`T00.09`, `T00.11` | Base SPEC-00 | **PASS** | Preservados e revalidados em regressão |
| `T00.10` | Skill aplicada (Desktop Only) | **PASS** | Telas públicas e autenticadas (`/pendente`, `/bloqueado`, `/`) homologadas em desktop com capturas PNG (`PEND-00-05` concluída) |
| `T00.02` | Confirmação real de e-mail | **BLOCKED** | Pendência autorizada `PEND-00-02` (gate de produção) |
| `T00.04` | Recuperação real de senha | **BLOCKED** | Pendência autorizada `PEND-00-03` (gate de produção) |

---

## 13. Pendências Técnicas Herdadas

Registradas integralmente em [GER_PENDENCIAS_TECNICAS.md](./GER_PENDENCIAS_TECNICAS.md): `PEND-00-01` (SMTP próprio), `PEND-00-02` (`T00.02`), `PEND-00-03` (`T00.04`) e `PEND-00-04` (URLs definitivas) permanecem abertas como gates obrigatórios antes da produção; `PEND-00-05` foi encerrada.

---

## 14. Novas Pendências e Riscos

- **Provisionamento local do 1º administrador real pelo responsável:** o banco de testes foi limpo após a bateria (`auth.users = 0`, `usuarios = 0`, `bootstrap_estado = 0`), preservando o perfil `Administrador` e o catálogo de `telas`. O responsável deve executar `pnpm run admin:bootstrap` em ambiente local confiável para criar o administrador oficial do GER.
- Nenhuma nova falha de segurança ou débito técnico impeditivo identificado na SPEC-01.

---

## 15. Resultado de Lint, Typecheck e Build

- `pnpm typecheck` (`tsc --noEmit`): **PASS** (exit `0`)
- `pnpm lint` (`eslint`): **PASS** (exit `0`, 0 warnings)
- `pnpm build` (`next build`): **PASS** (exit `0`, rotas `/usuarios` e `/perfis` geradas como dinâmicas)
- Varredura de segredos em `src/` e `.next/static/`: **PASS** (nenhuma chave privada ou `service_role` exposta)

---

## 16. Checklist de Homologação Manual

- [ ] Executar `pnpm run admin:bootstrap` em terminal local confiável para provisionar o primeiro administrador oficial.
- [ ] Acessar `/login`, entrar com a senha temporária e validar o fluxo obrigatório em `/redefinir-senha?motivo=troca-obrigatoria`.
- [ ] Acessar `/perfis` e criar um perfil operacional (ex.: `Operador`), confirmando que somente telas implementadas não-administrativas aparecem disponíveis.
- [ ] Acessar `/usuarios`, testar filtros, busca, aprovação de conta pendente confirmada, edição, bloqueio, reativação e consulta da aba `Auditoria de Acesso`.
- [ ] Conferir as telas `/`, `/usuarios` e `/perfis` nas resoluções desktop utilizadas pela equipe.
- [ ] Autorizar expressamente o início da **SPEC-02** após aprovação.

---

## 17. Status Final da SPEC-01

**SPEC-01: IMPLEMENTADA E TESTADA (10/10 PASS) — AGUARDANDO HOMOLOGAÇÃO E AUTORIZAÇÃO EXPRESSA PARA INICIAR A SPEC-02.**
