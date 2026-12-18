# GER — Relatório Final de Segurança

**Data:** 18/12/2026  
**Versão Candidata:** `1.0.0-rc.1` · **Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PG `17.12.0.002`, plano `free`)  
**Parecer para Desenvolvimento Funcional:** **`GO`**  
**Parecer de Prontidão para Produção:** **`NO-GO`** *(4 gates obrigatórios pendentes de configuração externa/plano/infraestrutura)*

---

## 1. Controles de Segurança Verificados e Aprovados

| Camada | Controle Auditado | Evidência / Resultado (`18/12/2026`) | Status |
|---|---|---|---|
| **Autenticação** | Fluxo sem envio de e-mail, contas nascem `PENDENTE`, redefinição administrativa server-only (`PEND-01-01`) | `src/app/cadastro/`, `src/app/api/admin/usuarios/[id]/redefinir-senha/route.ts`, `private.handle_new_auth_user` | **PASS** |
| **Sessões & Revogação** | Validação server-side real (`getUser()`) + checagem imediata no PostgreSQL (`ger_sessao_atual_valida()`) | `src/lib/supabase/proxy.ts`, `src/lib/auth/session.ts` — cookies/JWTs antigos revogados imediatamente | **PASS** |
| **Proteção CSRF** | Validação de cabeçalho `Origin` em rotas mutadoras (`POST /auth/logout` e redefinição admin) | `src/lib/auth/origin.ts` — `403` em origem externa preservando sessão válida; `303` em origem legítima | **PASS** |
| **Autorização / RBAC** | Permissões exclusivamente por tela verificadas no servidor (`proxy.ts`/`session.ts`) **e** no banco (`private.usuario_tem_tela`/`usuario_e_admin`) | `SEC-09-01` (`anon`), `SEC-09-02` (`PENDENTE`/`BLOQUEADO`), `SEC-09-03` (`VACINACOES` ≠ `CONSULTAS`), `SEC-09-04` (`CONSULTAS` somente leitura) | **PASS** |
| **RLS** | Row Level Security habilitado e negar por padrão em **todas** as tabelas expostas | **`15 / 15`** tabelas em `public` com `relrowsecurity = true` | **PASS** |
| **Funções `public` / `private`** | `SET search_path = ''` em todas as funções do GER; `anon` sem `EXECUTE` em funções do GER; `service_role` restrito às 3 RPCs admin | Consulta `pg_proc` (`18/12/2026`): `0` funções GER executáveis por `anon`; `ger_bootstrap_primeiro_admin`, `ger_preparar_redefinicao_senha_admin`, `ger_registrar_redefinicao_senha_admin` exclusivas de `service_role` | **PASS** |
| **Isolamento de Dados (`CONSULTAS`)** | Projeções somente leitura sem expor dados administrativos nem conceder leitura direta às tabelas operacionais | `0` linhas em leitura direta de `public.animais` por usuário somente `CONSULTAS`; `42501` em RPCs mutadoras | **PASS** |
| **Auditoria Imutável** | `public.auditoria_acesso` sem `UPDATE`/`DELETE` para usuários da aplicação; `SELECT`/`INSERT` restritos a admins ativos | `39` eventos preservados integralmente | **PASS** |
| **Segredos e Bundle Cliente** | `SUPABASE_SECRET_KEY` sem prefixo `NEXT_PUBLIC_`, protegida em `.env.local` (`.gitignore`) | Varredura `src/` e `.next/static/` (`18/12/2026`): **`0`** chaves reais expostas (apenas referência server-only em `src/lib/supabase/admin.ts` e literal `"sb_secret_"` do SDK Supabase em `chunks/3zog2_4uzd9si.js`) | **PASS** |
| **Dependências (`pnpm audit`)** | Auditoria de vulnerabilidades conhecidas (`484` pacotes) | `info: 0 · low: 0 · moderate: 0 · high: 0 · critical: 0` | **PASS** |
| **Performance Advisors** | Verificação de FKs sem índice, múltiplas políticas permissivas e `auth_rls_initplan` | `0` alertas críticos/warnings (`2` `INFO unused_index` esperados em base pequena: `idx_pastos_ativo_fazenda_nome`, `idx_animais_categoria_sexo_pasto`) | **PASS** |

---

## 2. Alertas do Supabase Security Advisor (`18/12/2026`)

**`0` alertas em objetos criados pelo GER.** Permanecem apenas os **`3` alertas `WARN` pré-existentes da plataforma/plano**:

1. **`anon_security_definer_function_executable`** — `public.rls_auto_enable()` *(função nativa da plataforma Supabase; mantida intocada).* [Docs](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
2. **`authenticated_security_definer_function_executable`** — `public.rls_auto_enable()` *(função nativa da plataforma Supabase; mantida intocada).* [Docs](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
3. **`auth_leaked_password_protection`** — Proteção nativa HaveIBeenPwned desabilitada *(exige Supabase Pro Plan; organização está no plano `free`).* [Docs](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

---

## 3. Bloqueadores / Gates Obrigatórios Pré-Produção (Não Resolvíveis Sem Autorização/Infra Externa)

> Por restrição formal de escopo (§15: não alterar configurações globais do Supabase Auth, não contratar serviços pagos e não alterar estrutura do banco sem autorização específica), os itens abaixo **permanecem abertos** e justificam o parecer **`Prontidão para produção: NO-GO`**:

### 3.1. `PEND-00-04` — `NEXT_PUBLIC_SITE_URL` e `Site URL` no Supabase Auth
- **Risco:** redirecionamentos residuais para `localhost` caso algum endpoint nativo do Supabase Auth seja acionado em produção.
- **Ação requerida:** definir domínio HTTPS definitivo, configurar `NEXT_PUBLIC_SITE_URL` no ambiente de hospedagem e atualizar `Site URL` e `Redirect URLs` no painel Supabase Auth.

### 3.2. Endpoint Nativo `/auth/v1/recover` (Send Email Auth Hook)
- **Evidência:** em `13/12/2026`, `POST https://fkyfeattdaixdwizigbg.supabase.co/auth/v1/recover` respondeu `HTTP 200 {}` (limitação do Supabase Hosted Auth enquanto o provedor `email` estiver ativo).
- **Mitigação suportada (compatível com Free Plan, sem custo):** criar e habilitar no painel Supabase Auth um **Send Email Auth Hook (Postgres Function)** que rejeite explicitamente `email_action_type = 'recovery'`:
  ```sql
  -- Executar apenas quando autorizado pelo proprietário para produção:
  create or replace function public.hook_block_email_recovery(event jsonb)
  returns jsonb
  language plpgsql
  set search_path = ''
  as $$
  begin
    if coalesce(event->'email_data'->>'email_action_type', '') = 'recovery' then
      return jsonb_build_object(
        'error', jsonb_build_object(
          'http_code', 403,
          'message', 'Recuperação de senha disponível somente via administrador.'
        )
      );
    end if;
    return '{}'::jsonb;
  end;
  $$;
  -- Conceder EXECUTE exclusivamente a supabase_auth_admin e registrar em Authentication > Hooks > Send Email.
  ```

### 3.3. `auth_leaked_password_protection` (Plano Free vs Pro)
- **Opções para decisão antes do go-live:**
  1. **Upgrade para Supabase Pro** e ativar a proteção nativa HaveIBeenPwned; **ou**
  2. **Controles compensatórios sem custo na aplicação:** elevar mínimo de senha para `>= 12` caracteres (com maiúscula, minúscula, dígito e símbolo), adicionar consulta *k-anonymity* à Range API do Pwned Passwords no cadastro/troca de senha e avaliar MFA TOTP para administradores.

### 3.4. Teste Real de Backup e Restauração em Instância Isolada
- Sem `pg_dump`/`psql`/`supabase` CLI/`docker` nesta estação e sem autorização para provisionar banco isolado externo, o teste prático de restauração está **`BLOCKED`** e deve ser concluído antes do go-live ([`GER_CHECKLIST_PRE_PRODUCAO.md`](./GER_CHECKLIST_PRE_PRODUCAO.md)).
