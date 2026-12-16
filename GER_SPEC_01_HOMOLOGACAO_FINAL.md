# GER — SPECs 00 e 01 — Homologação Final e Revisão de Autenticação

**Data:** 13/12/2026  
**Projeto:** GER — Gestão de Rebanho de Gado (`C:\GER`)  
**Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, organização `GER-GESTAO-REBANHO`, plano `free`)  
**Escopo:** Desktop Only · Brasa Design System  

---

## 1. Resumo Executivo

Em `13/12/2026`, com a variável `SUPABASE_SECRET_KEY` configurada localmente pelo proprietário em `C:\GER\.env.local` (protegida pelo `.gitignore`), foi concluída integralmente a pendência **`PEND-01-01`** e executada a bateria completa de homologação final e regressão das **SPECs 00 e 01**:

1. **Pré-validação confirmada:** `SUPABASE_SECRET_KEY` pertence ao projeto `fkyfeattdaixdwizigbg` (`auth.admin.getUserById` validado sem exposição de segredos), `.env.local` ignorado pelo Git (`.gitignore:32`), `mailer_autoconfirm = true` e `disable_signup = false`.
2. **`PEND-01-01` RESOLVIDA (`18/18` critérios + falhas parciais fail-closed aprovados):** todo o fluxo real via navegador e HTTP de `POST /api/admin/usuarios/[id]/redefinir-senha` foi executado ponta-a-ponta em contas temporárias isoladas (`@inexistente.ger.invalid`), incluindo geração CSPRNG, exibição única em modal, invalidação imediata de sessão/JWT antigos, troca obrigatória sem tela branca, login definitivo e rejeição da senha temporária/original.
3. **Regressão completa aprovada:** proteção de rotas, isolamento RLS (`anon` e `PENDENTE`/`BLOQUEADO`), revogação imediata após bloqueio e alteração de perfil sem `INICIO`, imutabilidade da auditoria, CSRF (`Origin`), auto-redefinição (`400`), perfil `Administrador` protegido e trava concorrente `LAST_ADMIN_PROTECTED` confirmados.
4. **Build, qualidade e sincronização:** `pnpm typecheck`, `pnpm lint` (`0` warnings) e `pnpm build` concluídos com exit `0`; `5/5` migrations sincronizadas entre `supabase/migrations/` e o projeto remoto.
5. **Preservação integral:** `Paulo Tillmann` (`ATIVO`, `Administrador`), `Rogerio` (`PENDENTE`), `private.bootstrap_estado` (`1`) e os 2 registros oficiais de auditoria permanecem intactos após limpeza cirúrgica dos dados de teste.

**Status definitivo declarado:**
- **SPEC-00 — IMPLEMENTADA, TESTADA E HOMOLOGADA.**
- **SPEC-01 — IMPLEMENTADA, TESTADA E HOMOLOGADA.**
- **SPEC-02 — LIBERADA PARA INÍCIO MEDIANTE AUTORIZAÇÃO EXPRESSA DO PROPRIETÁRIO (AGUARDANDO AUTORIZAÇÃO).**

---

## 2. Pré-validação e Preservação do Administrador Oficial

Consulta direta em `fkyfeattdaixdwizigbg` após o encerramento dos testes confirmou preservação integral das contas e registros legítimos:

| Registro / Entidade | Valor Confirmado Pós-Limpeza |
|---|---|
| `auth.users` / `public.usuarios` | Exatamente `2` registros |
| Admin oficial (`b9f45f53-a959-4f3e-ab61-46d7e4f53576`) | `Paulo Tillmann` · `paulogtillmann@gmail.com` · `ATIVO` · `Administrador` · `trocar_senha_obrigatorio = false` |
| Usuário pendente legítimo (`b222eae2-d1e0-49bc-ab07-5fc22c126201`) | `Rogerio` · `rogerio@gmail.com` · `PENDENTE` · `perfil_id = null` |
| `public.perfis` | `1` registro (`Administrador`, `is_admin = true`, `protegido = true`) |
| `public.telas` | `13` registros (`3` implementadas: `INICIO`, `USUARIOS`, `PERFIS`; `10` futuras com `implementada = false`) |
| `private.bootstrap_estado` | `1` registro (`PRIMEIRO_ADMIN`, `Paulo Tillmann`) |
| `public.auditoria_acesso` | `2` registros originais (`BOOTSTRAP_ADMIN` em `19:21:46 UTC` e `TROCA_SENHA_OBRIGATORIA` em `19:23:38 UTC`) |
| Guarda do último administrador | `private.enforce_usuarios_governance()` ativa em `trg_usuarios_governance` com `LAST_ADMIN_PROTECTED` e `pg_advisory_xact_lock` |

---

## 3. Registro da Homologação Manual Confirmada pelo Proprietário

Conforme confirmado pelo proprietário em `13/12/2026`:
- [x] Primeiro administrador oficial (`Paulo Tillmann`) provisionado com sucesso via `pnpm run admin:bootstrap`.
- [x] Primeiro acesso realizado e troca obrigatória de senha concluída (`TROCA_SENHA_OBRIGATORIA`).
- [x] Dashboard inicial (`/`) acessado e validado.
- [x] Tela de Gestão de Usuários (`/usuarios`) validada.
- [x] Tela de Perfis e Permissões (`/perfis`) validada.
- [x] Proteção do perfil `Administrador` confirmada.
- [x] Logout e novo login com a senha definitiva realizados com sucesso.
- [x] Design visual (Brasa Design System · Desktop Only) aprovado.

### Diagnóstico e Correção da Tela Branca após Troca Obrigatória de Senha
- **Causa raiz identificada anteriormente:** `RedefinirSenhaForm.tsx` chamava `router.push('/')` + `router.refresh()` na mesma transição síncrona após a rotação da sessão no cliente, competindo com o *Router Cache* do Next.js 16.
- **Correção validada:** `window.location.replace('/')` sincroniza os cookies rotacionados em navegação completa SSR; revalidada em `13/12/2026` no critério 14 da `PEND-01-01` (`pathname = "/"`, `<h1>` renderizado, `bodyLen = 652`, `0` console errors, `0` JS page errors).

---

## 4. Conclusão da `PEND-01-01` — Teste Ponta-a-Ponta (`POST /api/admin/usuarios/[id]/redefinir-senha`)

Executado em `13/12/2026` com servidor Next.js local alimentado por `SUPABASE_SECRET_KEY` (em `.env.local`) e duas sessões isoladas de Google Chrome headless (admin temporário vs. usuário alvo temporário `@inexistente.ger.invalid`):

| Critério | Resultado | Evidência Real Observada |
|---|---|---|
| 1. Cadastro sem caixa postal existente | **PASS** | `/cadastro` rejeitou `'formato-invalido'` (`"Informe um e-mail válido."`), aceitou `alvo.homolog.*@inexistente.ger.invalid`, rejeitou duplicidade no `signUp` e exibiu `"Cadastro solicitado com sucesso! Aguarde a aprovação do administrador para acessar o sistema."`. |
| 2. Status inicial `PENDENTE` bloqueado | **PASS** | `public.usuarios` gravou `status='PENDENTE'`, `perfil_id=null`; `/` e `/usuarios` redirecionaram para `/pendente`; `POST .../redefinir-senha` retornou `403`; RLS retornou `0` linhas em `perfis` e `telas`. |
| 3. Aprovação administrativa e perfil | **PASS** | Criado perfil temporário em `/perfis` e aprovado em `/usuarios` via UI; gravado `status='ATIVO'`, `perfil_id`, `aprovado_por` e `aprovado_em`. |
| 4. Login com senha original | **PASS** | Acesso liberado em `/`; bloqueio `307 /acesso-negado` em `/usuarios` e `403` na API administrativa. |
| 5. Redefinição pela tela `/usuarios` | **PASS** | Confirmação no modal acionou `POST /api/admin/usuarios/[id]/redefinir-senha` com retorno real `HTTP 200` e `Cache-Control: private, no-store`. |
| 6. Geração segura da senha temporária | **PASS** | Senha de `14` caracteres gerada via CSPRNG no servidor (`3` maiúsculas, `6` minúsculas, `2` dígitos, `3` símbolos). |
| 7. Exibição única ao administrador | **PASS** | Modal exibiu senha com botão `Copiar` (captura `docs/evidencias-spec01-rev/usuarios-modal-senha-temporaria-1366x768.png`); após `Concluir e ocultar senha`, senha removida do DOM. |
| 8. Invalidação imediata de sessões e tokens | **PASS** | JWT anterior retornou `ger_sessao_atual_valida = false`, `0` linhas em `usuarios`/`perfis`/`telas` e erro `42501` em `ger_confirmar_troca_senha_obrigatoria`; cookies anteriores receberam `307 /login?erro=sessao-expirada` em `/` e `401` na API. |
| 9. Rejeição da senha original | **PASS** | Tentativa em `/login` com a senha original exibiu `"E-mail ou senha incorretos."`. |
| 10. Login com senha temporária | **PASS** | Autenticação em `/login` concluída com a senha temporária. |
| 11. Redirecionamento obrigatório | **PASS** | Direcionamento imediato para `/redefinir-senha?motivo=troca-obrigatoria`. |
| 12. Bloqueio antes da troca | **PASS** | Acesso direto a `/`, `/usuarios` e `/perfis` retornou `307 /redefinir-senha?motivo=troca-obrigatoria`; RLS retornou `0` linhas em `perfis` e `telas`. |
| 13. Alteração para senha definitiva | **PASS** | Formulário atualizou senha no Auth e concluiu `ger_confirmar_troca_senha_obrigatoria`. |
| 14. Dashboard sem tela branca | **PASS** | Redirecionamento automático para `/`, `<h1>` visível, `0` erros de console e `0` exceções JS. |
| 15. Logout e login definitivo | **PASS** | `Sair` redirecionou para `/login?mensagem=sessao-encerrada` e novo login com a senha definitiva acessou `/` com sucesso. |
| 16. Rejeição da senha temporária pós-troca | **PASS** | Login com a senha temporária retornou `"E-mail ou senha incorretos."`. |
| 17. Auditoria sem senhas | **PASS** | `APROVACAO_USUARIO`, `ATUALIZACAO_USUARIO` (`subevento = 'REDEFINICAO_SENHA_ADMIN'`) e `TROCA_SENHA_OBRIGATORIA` exibidos na aba `Auditoria de Acesso` e gravados sem qualquer senha nos registros. |
| 18. Logs e bundle sem segredos | **PASS** | Logs do servidor Next.js (`149` bytes) e bundle `.next/static/` sem `SUPABASE_SECRET_KEY`, senhas ou tokens privados. |

### Testes de Falha Parcial (Fail-Closed)
- **Ausência de `SUPABASE_SECRET_KEY` no servidor:** instância auxiliar sem a variável retornou `HTTP 503` com mensagem administrativa segura sem alterar o usuário alvo (**PASS**).
- **Falha na Fase 2 (`updateUserById`) após Fase 1 (`ger_preparar_redefinicao_senha_admin`):** `parcial.homolog` manteve `trocar_senha_obrigatorio = true`, teve sessão/JWT anteriores invalidados imediatamente (`ger_sessao_atual_valida = false`, `0` linhas em `perfis`), foi bloqueado em `/redefinir-senha?motivo=troca-obrigatoria` mesmo após novo login com a senha antiga, gravou auditoria `REDEFINICAO_SENHA_ADMIN_FALHA` (`sucesso = false`, `motivo = 'AUTH_ADMIN_UPDATE_FAILED'`) sem credenciais e recuperou normalmente em nova tentativa `POST .../redefinir-senha` (`HTTP 200`) (**PASS**).

---

## 5. Regressão das SPECs 00 e 01 e Evidências Visuais

| Cenário de Regressão | Resultado | Evidência Real Observada |
|---|---|---|
| Rotas obsoletas (`/confirmar-email`, `/recuperar-senha`, `/auth/callback`, `/auth/confirm`) | **PASS** | `307 /login` quando anônimo; `404` quando autenticado. |
| Proteção CSRF (`Origin: https://evil.example`) e auto-redefinição | **PASS** | `403` em `/api/admin/.../redefinir-senha` e `/auth/logout`; `400` em auto-redefinição; `401` sem sessão. |
| Bloqueio e reativação sem e-mail confirmado | **PASS** | Bloqueio revogou acesso imediato de sessão ativa (`307 /bloqueado`, `0` linhas em `perfis` e `telas`); reativação sem `email_confirmed_at` restaurou acesso. |
| Permissões dinâmicas por tela (`INICIO`) e proteção de perfis | **PASS** | Remoção de `INICIO` gerou `307 /acesso-negado` em `/`; exclusão de perfil em uso e de `Administrador` protegido negadas; atribuição de tela `USUARIOS` (`somente_admin`) rejeitada. |
| Imutabilidade de `auditoria_acesso` e bloqueio de `anon` | **PASS** | `UPDATE`/`DELETE` em `auditoria_acesso` bloqueados por RLS; cliente `anon` puro recebeu `42501` (`permission denied`) nas `5` tabelas (`usuarios`, `perfis`, `telas`, `perfil_telas`, `auditoria_acesso`). |
| Evidência visual do modal de senha temporária (`1366×768`) | **PASS** | Captura `docs/evidencias-spec01-rev/usuarios-modal-senha-temporaria-1366x768.png` inspecionada visualmente: layout Brasa íntegro, contraste adequado, caixa `--tile-butter` legível e botão `.btn-pine` alinhado sem overflow. |

---

## 6. Revisão das Pendências de Segurança e Limitações da Plataforma

### `PEND-00-04` — Validação das URLs de autenticação e redirecionamento
- **Situação:** após a remoção das rotas `/auth/callback`, `/auth/confirm`, `/confirmar-email` e `/recuperar-senha`, `getSiteUrl()` (`src/lib/supabase/env.ts`) não possui chamadores ativos no código.
- **Classificação:** **AINDA NECESSÁRIA** exclusivamente como **gate de produção** (alinhar `NEXT_PUBLIC_SITE_URL` e `Site URL` do Supabase ao domínio definitivo antes da publicação). **Não bloqueia o início da SPEC-02.**

### Endpoint nativo `/auth/v1/recover` do Supabase Auth
- **Verificação real:** `POST /auth/v1/recover` responde `HTTP 200 {}` enquanto o provedor `email` estiver habilitado.
- **Limitação oficial confirmada:** o Supabase Hosted Auth não permite desabilitar `/auth/v1/recover` isoladamente mantendo login por e-mail/senha.
- **Avaliação de risco:** remover rotas da UI e não configurar SMTP não impede uma chamada direta à API `/auth/v1/recover` com eventual envio caso haja endereço de equipe elegível no mailer padrão ou SMTP configurado no futuro. Embora a aplicação não exponha página para processar `type=recovery` e políticas de banco/proxy bloqueiem usuários `PENDENTE`/`BLOQUEADO`, o contorno via fluxo implícito até a `Site URL` pode ser mitigado na raiz.
- **Mecanismo oficial recomendado (sem custo no Free Plan):** configurar um **Send Email Auth Hook (Postgres Function)** rejeitando `email_action_type = 'recovery'` com `{ "error": { "http_code": 403, ... } }`. Não aplicado nesta etapa para respeitar a proibição de alterar configurações globais do Auth sem autorização expressa.

### Alerta `auth_leaked_password_protection`
- **Plano confirmado:** organização `GER-GESTAO-REBANHO` no plano **`free`** (`tier_free`).
- **Disponibilidade e impacto:** recurso nativo (HaveIBeenPwned) é exclusivo do **Pro Plan ou superior**. Em sistema interno controlado por aprovação administrativa o risco imediato é moderado, mas recomenda-se mitigação antes de ir para produção (elevar exigência mínima de senha para `>= 12` caracteres com 4 classes, consulta k-anonymity via Pwned Passwords Range API, MFA TOTP para administradores ou upgrade para Pro).

---

## 7. Build, Advisors e Sincronização de Migrations

- **Checks estáticos:** `pnpm typecheck` (`tsc --noEmit`), `pnpm lint` (`0` warnings) e `pnpm build` concluídos com exit `0`.
- **Varredura de segredos:** `.env.local` protegido por `.gitignore`; `src/` e `.next/static/` sem exposição de `SUPABASE_SECRET_KEY`, `service_role` ou chamadas de recuperação da aplicação.
- **Security Advisors (`get_advisors`):** zero alertas novos em objetos do GER; permanecem apenas os 2 avisos pré-existentes da plataforma (`public.rls_auto_enable()`) e `auth_leaked_password_protection` (plan-gated Pro+).
- **Performance Advisors (`get_advisors`):** `0` alertas `multiple_permissive_policies` e `0` `unindexed_foreign_keys` (apenas `INFO unused_index` em `idx_perfil_telas_tela_codigo`).
- **Migrations (`5/5` sincronizadas 1:1 com `list_migrations`):**
  1. `20261211205229_spec00_fundacao_autenticacao.sql`
  2. `20261211214006_spec01_usuarios_perfis_permissoes.sql`
  3. `20261211214204_spec01_rls_performance_refinement.sql`
  4. `20261213200020_spec01_rev_auth_sem_email_reset_admin.sql`
  5. `20261213203214_spec01_rev_sessao_imediata.sql`

---

## 8. Procedimento Seguro de Contingência — Perda de Acesso do Único Administrador

*(Preservado para referência operacional contínua)*
1. Não utilizar endpoints públicos nem reabilitar `ger_bootstrap_primeiro_admin`.
2. Acessar o Supabase Dashboard (`ger-gestao-rebanho` → Authentication → Users) ou executar comando administrativo server-side com `SUPABASE_SECRET_KEY` (`supabase.auth.admin.updateUserById(adminId, { password: <temporaria> })`).
3. No PostgreSQL (`public.usuarios`), definir `trocar_senha_obrigatorio = true` e invalidar sessões (`auth.refresh_tokens.revoked = true` e `auth.sessions.not_after = now() - interval '1 second'`).
4. Registrar o evento em `public.auditoria_acesso` (`ator_origem = 'SISTEMA'`) sem gravar senhas.
5. Fazer login em `/login`, concluir `/redefinir-senha?motivo=troca-obrigatoria` e confirmar acesso em `/`.

---

## 9. Parecer Final e Recomendação sobre a SPEC-02

- **SPEC-00 — Fundação, Arquitetura e Autenticação:** **IMPLEMENTADA, TESTADA E HOMOLOGADA (`11/11 PASS`).**
- **SPEC-01 — Gestão de Usuários, Perfis e Permissões:** **IMPLEMENTADA, TESTADA E HOMOLOGADA (`PEND-01-01` RESOLVIDA; `0` FAIL; `0` BLOCKED).**
- **Recomendação técnica:** **APROVAR O INÍCIO DA SPEC-02 (Cadastros Básicos: Pastos, Raças e Vacinas)**, mantendo `PEND-00-04` e o hardening de `/auth/v1/recover` + senhas vazadas registrados como gate obrigatório exclusivamente para publicação em produção.
