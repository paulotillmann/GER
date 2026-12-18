# GER — Manual do Administrador e de Configuração

**Sistema:** GER — Gestão de Rebanho de Gado  
**Versão:** `1.0.0-rc.1` · **Projeto Supabase de referência:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`)  
**Plataforma:** **Desktop Only** (`1280×720` a `2560×1440`)

---

## 1. Arquitetura e Variáveis de Ambiente

| Variável | Escopo | Obrigatória | Descrição |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Cliente + Servidor | Sim | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` *(ou `NEXT_PUBLIC_SUPABASE_ANON_KEY`)* | Cliente + Servidor | Sim | Chave pública sujeita integralmente a RLS |
| `NEXT_PUBLIC_SITE_URL` | Servidor / Auth | Produção | URL HTTPS definitiva em produção (`PEND-00-04`) |
| `SUPABASE_SECRET_KEY` *(ou `SUPABASE_SERVICE_ROLE_KEY`)* | **Exclusiva de Servidor** | Sim | Usada apenas em `/api/admin/usuarios/[id]/redefinir-senha` e `scripts/bootstrap-primeiro-admin.mjs`. **NUNCA** prefixar com `NEXT_PUBLIC_`. |

> Consulte o modelo seguro em [`.env.example`](../.env.example). Nunca versione `.env.local` e nunca compartilhe chaves reais em documentos ou mensagens.

---

## 2. Instalação e Provisionamento Inicial

1. Instale dependências: `pnpm install --frozen-lockfile`.
2. Valide código: `pnpm run test:timeline`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.
3. Aplique as **14 migrations forward** em [`supabase/migrations/`](../supabase/migrations/) na ordem cronológica (nunca altere migrations históricas).
4. **Provisionar o primeiro administrador (apenas em banco novo/vazio sem admin):**
   ```powershell
   pnpm run admin:bootstrap
   ```
   O script cria o usuário via Supabase Auth Admin API, vincula o perfil protegido `Administrador` e registra o evento imutável `BOOTSTRAP_ADMIN`. A trava `private.bootstrap_estado` impede execução duplicada.
5. **Configuração esperada no Supabase Auth:**
   - `Confirm Email`: **DESATIVADO** (`mailer_autoconfirm = true`).
   - `Allow new users to sign up`: **ATIVADO** (novas contas nascem sempre `PENDENTE` e sem perfil).
   - **Antes de produção:** alinhar `Site URL` e `NEXT_PUBLIC_SITE_URL`, ativar **Send Email Auth Hook** bloqueando `email_action_type = 'recovery'` e decidir mitigação de `auth_leaked_password_protection` (ver [`GER_CHECKLIST_PRE_PRODUCAO.md`](./GER_CHECKLIST_PRE_PRODUCAO.md)).

---

## 3. Gestão de Usuários (`/usuarios`)

1. **Aprovar solicitação pendente:** localize usuários com status `PENDENTE`, clique em **Aprovar**, selecione o **Perfil** desejado e confirme. A aprovação registra operador e data/hora (`aprovado_por`, `aprovado_em`) na mesma transação.
2. **Alterar perfil ou bloquear/reativar:**
   - Qualquer alteração de perfil ou bloqueio tem efeito **imediato no PostgreSQL** mesmo que o usuário possua cookie/JWT antigo.
   - **Proteção do último administrador ativo:** o banco impede bloquear, rebaixar ou remover o último usuário ativo com perfil `Administrador` (`LAST_ADMIN_PROTECTED`), inclusive sob requisições concorrentes.
3. **Redefinir senha administrativa (sem e-mail):**
   - Acione **Redefinir senha** no usuário desejado (`POST /api/admin/usuarios/[id]/redefinir-senha`).
   - O servidor revoga imediatamente todas as sessões/tokens anteriores, gera senha temporária CSPRNG de 14 caracteres (exibida **uma única vez**, nunca salva em tabela/log) e marca `trocar_senha_obrigatorio = true`.
   - Entregue a senha temporária por canal seguro ao usuário e oriente-o a trocá-la no próximo login.
4. **Auditoria de acesso:** consulte o histórico imutável de eventos administrativos e operacionais em `/usuarios` (não é possível editar nem excluir registros de auditoria pela aplicação).

---

## 4. Gestão de Perfis e Permissões (`/perfis`)

- Permissões no GER são **exclusivamente por tela** (sem matriz CRUD):
  - **Telas operacionais atribuíveis a perfis comuns:** `INICIO`, `PASTOS`, `RACAS`, `VACINAS`, `ANIMAIS`, `MATRIZES`, `NASCIMENTOS`, `DESMAMES`, `MOVIMENTACOES`, `VACINACOES`, `CONSULTAS`.
  - **Telas administrativas (`somente_admin`):** `USUARIOS` e `PERFIS` (restritas a administradores).
- O perfil **`Administrador`** é protegido (`is_admin = true`, `protegido = true`) e não pode ser excluído nem ter suas permissões reduzidas.
- Perfis que possuam usuários vinculados **não podem ser excluídos** — reatribua os usuários antes de excluir.
- Conceder apenas **`CONSULTAS`** cria um perfil **estritamente somente leitura**, sem acesso direto às tabelas operacionais nem permissão de escrita em nenhum módulo.

---

## 5. Governança do Contador Global de Matrizes (`/matrizes`)

- O contador global (`public.contador_matriz`, chave `'GLOBAL'`) controla o próximo número automático atribuído no 1º parto de fêmeas solteiras.
- **Somente administradores ativos** podem configurar o contador.
- O valor **nunca pode ser reduzido** abaixo do valor atual nem da maior matriz já cadastrada.
- Cadastrar manualmente uma matriz com número superior ao contador eleva-o atomicamente.
- Linha de base oficial em `18/12/2026`: contador **`966`** (próximo sequencial: **`967`**).

---

## 6. Backup, Restauração, Rollback e Contingência

Consulte o guia técnico detalhado em [`docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md`](./docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md):

- **Plano Supabase Free:** não oferece restauração automática diária gerenciada — configure rotina periódica de backup lógico (`supabase db dump` / `pg_dump`) armazenada de forma criptografada fora do Git.
- **Regra de ouro:** sempre teste a restauração em um banco isolado antes de qualquer janela de manutenção em produção.
- **Perda de acesso do único administrador:** siga a Seção 8 de [`GER_SPEC_01_HOMOLOGACAO_FINAL.md`](./GER_SPEC_01_HOMOLOGACAO_FINAL.md) utilizando o painel Supabase Auth ou `admin.auth.admin` server-side — jamais desabilite RLS ou altere triggers.
- **Migrations:** nunca modifique nem remova arquivos históricos de `supabase/migrations/`; toda alteração futura deve ser feita por migration forward versionada.
