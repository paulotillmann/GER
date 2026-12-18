# GER — Checklist de Prontidão para Pré-Produção

**Sistema:** GER — Gestão de Rebanho de Gado · **Versão Candidata:** `1.0.0-rc.1`  
**Data:** 18/12/2026  
**Parecer atual de prontidão para produção:** **`NO-GO`** *(existem 4 gates obrigatórios pendentes de configuração/infraestrutura externa antes da publicação definitiva em produção)*

---

## 1. Gates Obrigatórios (Bloqueadores para Produção)

| ID | Item / Gate de Produção | Severidade | Responsável | Dependência | Status Atual |
|---|---|---|---|---|---|
| `PRE-01` | **`PEND-00-04`:** Configurar `NEXT_PUBLIC_SITE_URL` na hospedagem e `Site URL` / `Redirect URLs` no Supabase Auth para o domínio HTTPS definitivo | **BLOQUEADOR** | Proprietário / Infra | Definição do domínio final e provedor de hospedagem | **PENDENTE** *(bloqueia produção)* |
| `PRE-02` | **Bloqueio de `/auth/v1/recover`:** Habilitar **Send Email Auth Hook (Postgres Function)** no Supabase Auth rejeitando `email_action_type = 'recovery'` com HTTP `403` (SQL pronto em [`GER_RELATORIO_FINAL_SEGURANCA.md`](./GER_RELATORIO_FINAL_SEGURANCA.md)) | **BLOQUEADOR** | Proprietário (autorização global Auth) | Acesso admin ao painel Supabase Auth | **PENDENTE** *(bloqueia produção)* |
| `PRE-03` | **Proteção contra senhas vazadas (`auth_leaked_password_protection`):** Decidir entre upgrade para **Supabase Pro** (ativação nativa HaveIBeenPwned) ou implementação de controles compensatórios (mín. 12 chars + k-anonymity Range API + MFA TOTP para admins) | **BLOQUEADOR** | Proprietário / Cliente (decisão comercial) | Orçamento / plano Supabase contratado | **PENDENTE** *(bloqueia produção)* |
| `PRE-04` | **Teste real de backup/restauração em ambiente isolado:** Instalar `pg_dump`/`psql`/`supabase` CLI, gerar backup lógico real (`--schema=public,private,auth`), restaurar em banco **isolado** e executar o checklist SQL de [`docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md`](./docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md) | **BLOQUEADOR** | Proprietário / Infra | Ferramentas PostgreSQL/CLI + instância isolada de teste | **BLOCKED** *(ferramentas e banco isolado ausentes nesta estação)* |

---

## 2. Itens Verificados e Aprovados

| ID | Verificação | Status | Evidência |
|---|---|---|---|
| `OK-01` | Desenvolvimento funcional SPECs `00` a `09` completo (`13/13` telas ativas) | **PASS** | [`GER_AUDITORIA_FINAL_SPECS.md`](./GER_AUDITORIA_FINAL_SPECS.md) |
| `OK-02` | `14/14` migrations sincronizadas entre repositório e Supabase | **PASS** | `list_migrations` em `18/12/2026` |
| `OK-03` | RLS ativo em `15/15` tabelas `public`; zero acesso `anon`; `service_role` restrito | **PASS** | [`GER_RELATORIO_FINAL_SEGURANCA.md`](./GER_RELATORIO_FINAL_SEGURANCA.md) |
| `OK-04` | `0` vulnerabilidades em dependências (`pnpm audit`: 484 pacotes) | **PASS** | `pnpm audit --json` em `18/12/2026` |
| `OK-05` | `0` credenciais reais expostas em `src/` ou `.next/static/` | **PASS** | Varredura de segredos em `18/12/2026` |
| `OK-06` | `pnpm run test:timeline`, `pnpm typecheck`, `pnpm lint`, `pnpm build` | **PASS** | Execução local `1.0.0-rc.1` (`exit 0`, `0` warnings) |
| `OK-07` | Integridade referencial e preservação da linha de base oficial (`7` animais, `39` eventos, contador `966`) | **PASS** | [`GER_RELATORIO_FINAL_INTEGRIDADE.md`](./GER_RELATORIO_FINAL_INTEGRIDADE.md) |
| `OK-08` | `PEND-01-01` (redefinição administrativa de senha server-only) | **RESOLVIDA** | Homologada em `13/12/2026` |

---

## 3. Decisões Operacionais Antes do Go-Live

| ID | Decisão Necessária | Responsável | Status |
|---|---|---|---|
| `OPS-01` | Definir frequência e destino criptografado dos backups lógicos (especialmente se permanecer no plano Free) | Proprietário / Rogério | **PENDENTE** |
| `OPS-02` | Definir momento de reativação da conta `Rogerio` (`b222eae2-...`, atualmente `BLOQUEADO`) e redefinição de senha temporária para homologação acompanhada | Proprietário | **PENDENTE** |
| `OPS-03` | Definir decisão administrativa sobre a conta `Kelly Tillmann` (`897e492d-...`, atualmente `PENDENTE`) | Proprietário / Rogério | **PENDENTE** |
| `OPS-04` | Avaliar necessidade de manter ou remover em produção os `3` registros históricos **retificados** de vacinação gerados durante a homologação manual da SPEC-08 (atualmente preservados para rastreabilidade; `0` aplicações ativas) | Proprietário / Rogério | **PENDENTE** |
| `OPS-05` | Confirmar aceite da política de HTTPS obrigatório e monitoramento básico de disponibilidade na hospedagem escolhida | Proprietário | **PENDENTE** |
| `OPS-06` | Realizar conferência visual rápida da linha do tempo corrigida (`Matriz 965`, `Matriz 966`) com o proprietário/Rogério | Proprietário / Rogério | **PENDENTE** |

---

## 4. Critério Objetivo para Alterar Produção de `NO-GO` para `GO`

A publicação em produção poderá ser liberada **somente** após:
1. Conclusão comprovada de **`PRE-01`, `PRE-02`, `PRE-03` e `PRE-04`**.
2. Reexecução dos Security Advisors após `PRE-02`/`PRE-03`.
3. Registro formal das decisões **`OPS-01` a `OPS-06`**.
4. Autorização expressa do proprietário para deploy em produção.
