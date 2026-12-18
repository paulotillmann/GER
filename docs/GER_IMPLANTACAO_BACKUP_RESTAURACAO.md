# GER — Guia de Implantação, Backup e Restauração (SPEC-09)

**Sistema:** GER — Gestão de Rebanho de Gado  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`)  
**Plataforma:** **Desktop Only** (`1280×720` a `2560×1440`) · Next.js `16.5.1` + React `19.3.1` + TypeScript `5.9.3` + Tailwind CSS `v4`

---

## 1. Pré-requisitos e Variáveis de Ambiente

| Variável | Escopo | Obrigatória | Finalidade |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Cliente + Servidor | Sim | URL do projeto Supabase (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` *(ou `NEXT_PUBLIC_SUPABASE_ANON_KEY`)* | Cliente + Servidor | Sim | Chave pública publishable/anon sujeita integralmente a RLS |
| `SUPABASE_SECRET_KEY` *(ou `SUPABASE_SERVICE_ROLE_KEY`)* | **Exclusiva de Servidor** | Sim | Exclusiva para `/api/admin/usuarios/[id]/redefinir-senha` e `scripts/bootstrap-primeiro-admin.mjs`; **nunca** usar prefixo `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | Servidor / Auth | Produção (`PEND-00-04`) | URL definitiva do sistema em produção |

> Ver modelo em [`.env.example`](../.env.example). Nunca versionar `.env.local` nem expor segredos no código cliente.

---

## 2. Sequência Oficial de Implantação

1. **Instalar dependências e validar código:**
   ```powershell
   pnpm install --frozen-lockfile
   pnpm typecheck
   pnpm lint
   pnpm build
   ```
2. **Aplicar migrations versionadas em ordem cronológica (nunca editar migrations históricas):**
   Atualmente existem **14 migrations** sincronizadas em [`supabase/migrations/`](../supabase/migrations/):
   - `20261211205229_spec00_fundacao_autenticacao.sql`
   - `20261211214006_spec01_usuarios_perfis_permissoes.sql`
   - `20261211214204_spec01_rls_performance_refinement.sql`
   - `20261213200020_spec01_rev_auth_sem_email_reset_admin.sql`
   - `20261213203214_spec01_rev_sessao_imediata.sql`
   - `20261214021726_spec02_cadastros_basicos.sql`
   - `20261214023837_spec02_normalize_whitespace_fix.sql`
   - `20261214154357_spec03_cadastro_animais.sql`
   - `20261214191416_spec04_matrizes_numeracao.sql`
   - `20261214200147_spec05_nascimento_bezerro_ao_pe.sql`
   - `20261215192033_spec06_desmame_gado_solteiro.sql`
   - `20261215203624_spec07_movimentacao_pastos.sql`
   - `20261215223454_spec08_historico_vacinacao.sql`
   - `20261216151034_spec09_consultas_rastreabilidade.sql`
3. **Configurar Supabase Auth antes de publicar em produção:**
   - Manter `Confirm Email` desativado (`mailer_autoconfirm = true`) e `Allow new users to sign up` ativo (cadastro nasce `PENDENTE` sem acesso até aprovação administrativa).
   - Alinhar `Site URL` e `NEXT_PUBLIC_SITE_URL` para o domínio final (`PEND-00-04`).
   - Avaliar ativação de **Send Email Auth Hook** rejeitando `email_action_type = 'recovery'` e mitigação de `auth_leaked_password_protection` (ou upgrade para Plano Pro), conforme [`GER_PENDENCIAS_TECNICAS.md`](../GER_PENDENCIAS_TECNICAS.md).
4. **Provisionamento inicial em banco limpo (apenas ambiente novo sem administradores):**
   ```powershell
   pnpm run admin:bootstrap
   ```
5. **Conferência pós-implantação:**
   - Verificar `14/14` migrations aplicadas (`supabase migration list`).
   - Executar Security Advisors e Performance Advisors garantindo `0` alertas em objetos GER.
   - Validar acesso Desktop Only nas resoluções `1280×720` a `2560×1440`.

---

## 3. Procedimento de Backup Lógico (PostgreSQL + Auth)

> No plano **Supabase Free**, backups automáticos diários gerenciados pela plataforma não ficam disponíveis para restauração instantânea pelo painel. Portanto, **backups lógicos periódicos via Supabase CLI / `pg_dump`** são obrigatórios antes de qualquer atualização ou migração em produção.

### 3.1. Backup de Esquema e Dados (com Supabase CLI)
```powershell
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
New-Item -ItemType Directory -Force -Path ".\backups" | Out-Null

# Backup das roles, schema (incluindo auth/private/public) e dados
supabase db dump --db-url "$env:SUPABASE_DB_URL" --file ".\backups\ger_roles_$stamp.sql" --role-only
supabase db dump --db-url "$env:SUPABASE_DB_URL" --file ".\backups\ger_schema_$stamp.sql"
supabase db dump --db-url "$env:SUPABASE_DB_URL" --file ".\backups\ger_data_$stamp.sql" --data-only --use-copy
```

### 3.2. Backup em formato binário nativo (`pg_dump`)
```powershell
pg_dump "$env:SUPABASE_DB_URL" --format=custom --no-owner --no-privileges `
  --schema=public --schema=private --schema=auth `
  --file=".\backups\ger_full_$stamp.dump"
```
**Boas práticas de armazenamento:** criptografar os arquivos `.sql`/`.dump` fora do repositório Git e reter cópia verificada antes de qualquer janela de manutenção.

---

## 4. Procedimento de Restauração e Validação em Ambiente Isolado

> **Regra obrigatória:** nunca restaurar um dump diretamente sobre o banco de produção sem validar primeiro em um projeto/banco isolado de homologação.

1. **Criar/limpar exclusivamente o banco isolado de destino** (nunca executar sobre `fkyfeattdaixdwizigbg` em operação).
2. **Restaurar em ambiente isolado:**
   - Via CLI/psql (arquivos separados):
     ```powershell
     psql "$env:TARGET_ISOLATED_DB_URL" -v ON_ERROR_STOP=1 -f ".\backups\ger_schema_<stamp>.sql"
     psql "$env:TARGET_ISOLATED_DB_URL" -v ON_ERROR_STOP=1 -f ".\backups\ger_data_<stamp>.sql"
     ```
   - Ou via `pg_restore`:
     ```powershell
     pg_restore --dbname="$env:TARGET_ISOLATED_DB_URL" --no-owner --no-privileges --exit-on-error ".\backups\ger_full_<stamp>.dump"
     ```
3. **Checklist de integridade pós-restauração:**
   ```sql
   SELECT
     (SELECT count(*) FROM public.usuarios) AS usuarios,
     (SELECT count(*) FROM auth.users) AS auth_users,
     (SELECT count(*) FROM public.perfis) AS perfis,
     (SELECT count(*) FROM public.telas WHERE implementada = true) AS telas_ativas,
     (SELECT count(*) FROM public.animais) AS animais,
     (SELECT count(*) FROM public.partos) AS partos,
     (SELECT count(*) FROM public.desmames) AS desmames,
     (SELECT count(*) FROM public.movimentacoes) AS movimentacoes,
     (SELECT count(*) FROM public.aplicacoes_vacina) AS aplicacoes_vacina,
     (SELECT ultimo_numero FROM public.contador_matriz WHERE chave = 'GLOBAL') AS contador_matriz,
     (SELECT count(*) FROM public.auditoria_acesso) AS auditoria;
   ```
   - Confirmar `telas_ativas = 13` e `relrowsecurity = true` em todas as `15` tabelas do schema `public`.
   - Testar login real na interface apontando o `.env.local` do ambiente de teste para o banco restaurado e conferir `/consultas` (`T09.02` e `T09.03`).

---

## 5. Status Factual do Teste de Backup e Restauração (`18/12/2026`)

| Item | Status | Evidência / Observação Factual |
|---|---|---|
| Backup do código-fonte e das `14` migrations | **VALIDADO** | Versionado integralmente no repositório Git local (`branch main`, histórico íntegro, sem reset/force push) |
| Snapshot lógico `READ-ONLY` da base oficial | **VALIDADO** | Capturado via `supabase_mcp:execute_sql` em `18/12/2026` (contagens, UUIDs dos `7` animais, `3` usuários, `39` eventos de auditoria, `contador_matriz = 966` — ver [`GER_RELATORIO_FINAL_INTEGRIDADE.md`](../GER_RELATORIO_FINAL_INTEGRIDADE.md)) |
| Teste efetivo de `pg_dump` / `pg_restore` em banco PostgreSQL isolado | **BLOCKED** | Ferramentas `pg_dump`, `psql`, `supabase` CLI e `docker` não estão instaladas nesta estação Windows e não há autorização para provisionar um projeto/banco isolado externo. **Não foi executada restauração sobre `fkyfeattdaixdwizigbg`.** |

---

## 6. Estratégia de Recuperação, Rollback e Contingência

### 6.1. Rollback de Aplicação (Next.js)
1. Identificar o último commit/release estável (ex.: tag/versão anterior validada).
2. Reverter a implantação na hospedagem para a build anterior (sem alterar o banco de dados se a mudança for apenas de UI/código).
3. Executar smoke test em `/login`, `/` e `/consultas` (`1280×720` e `1366×768`).

### 6.2. Rollback de Banco de Dados / Migrations
- **Regra obrigatória:** no GER **não se editam nem se removem migrations históricas**.
- Caso uma migration nova (pós-`1.0.0-rc.1`) introduza defeito em produção:
  1. Priorizar **migration corretiva forward** preservando dados e histórico.
  2. Em incidente crítico com perda/corrupção de dados, acionar janela de manutenção, bloquear escritas externas e restaurar o último dump lógico verificado **primeiro em instância isolada**, validar integridade SQL (Seção 4.3) e só então promover a recuperação aprovada pelo proprietário.

### 6.3. Contingência Operacional
| Cenário | Ação Imediata | Recuperação |
|---|---|---|
| Perda de acesso do único administrador ativo | Não alterar tabelas manualmente pelo cliente | Executar procedimento privilegiado documentado na Seção 8 de [`GER_SPEC_01_HOMOLOGACAO_FINAL.md`](../GER_SPEC_01_HOMOLOGACAO_FINAL.md) (redefinição via painel Supabase Auth ou `admin` API server-only) |
| Indisponibilidade temporária do Supabase / rede | Comunicar operadores; manter registros de campo em planilha/papel até retorno | Após restabelecimento, conferir `auditoria_acesso` e lançar eventos pendentes com datas originais reais e `chave_idempotencia` única |
| Indisponibilidade da hospedagem web | Preservar banco ativo (dados permanecem íntegros no PostgreSQL) | Subir container/build `1.0.0-rc.1` a partir do repositório Git com as variáveis do `.env.example` |
| Comprometimento suspeito de conta administrativa | Bloquear usuário ou acionar redefinição administrativa de senha (`POST /api/admin/usuarios/[id]/redefinir-senha`) | Sessões/JWTs anteriores são invalidados imediatamente (`private.sessao_atual_valida()`); auditar `auditoria_acesso` |

---

## 7. Matriz de Responsabilidades Operacionais

| Atividade | Proprietário (Paulo / Technocode) | Cliente / Gestão (Rogério) | Operador Autorizado |
|---|---|---|---|
| Código-fonte, releases e migrations | Responsável | Informado | — |
| Configuração pré-produção (`Site URL`, Auth Hook, senhas) | Responsável | Aprova | — |
| Backups periódicos (`pg_dump` / CLI) e teste em banco isolado | Responsável na implantação (definir rotina) | Co-responsável / Ciente do plano Free | — |
| Aprovação de usuários, perfis e redefinição de senha | Apoio técnico inicial | Responsável (Admin) | — |
| Operação diária (cadastros, partos, desmames, mov., vacinas) | — | Supervisiona | Executa conforme perfil |
| Consultas e rastreabilidade (`/consultas`) | — | Consulta | Consulta conforme perfil |
