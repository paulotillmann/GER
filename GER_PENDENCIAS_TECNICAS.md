# GER — Pendências Técnicas Registradas

**Atualizado em:** 16/12/2026 *(reconfirmado após limpeza cirúrgica autorizada e auditoria `READ-ONLY` pós-limpeza da SPEC-08)*  
**Referência:** Revisão oficial SPECs 00 e 01 (`13/12/2026`), homologações SPECs 02–07 (`14–15/12/2026`) e testes da SPEC-08.

| ID | Pendência | Tratamento / Justificativa | Classificação Atual | Bloqueia SPEC-09? |
|---|---|---|---|---|
| `PEND-00-01` | Configuração de SMTP próprio no Supabase | Fluxos de confirmação e recuperação de senha por e-mail descontinuados por decisão do proprietário em `13/12/2026`. | **CANCELADA POR ALTERAÇÃO DE ESCOPO** | Não |
| `PEND-00-02` | Confirmação real de cadastro por e-mail — `T00.02` | `Confirm Email` desativado administrativamente no Supabase; cadastro valida formato sintático e unicidade, nasce `PENDENTE` e exige aprovação administrativa. | **CANCELADA POR ALTERAÇÃO DE ESCOPO** | Não |
| `PEND-00-03` | Recuperação real de senha por e-mail — `T00.04` | Fluxo por e-mail eliminado da aplicação e substituído por redefinição administrativa server-only com senha temporária e troca obrigatória. | **CANCELADA POR ALTERAÇÃO DE ESCOPO** | Não |
| `PEND-00-04` | Validação das URLs de autenticação e redirecionamento (`NEXT_PUBLIC_SITE_URL` e `Site URL` no Supabase Auth) | Embora `getSiteUrl()` (`src/lib/supabase/env.ts`) não possua chamadas ativas após a remoção de `emailRedirectTo` e `/auth/callback`, alinhar `NEXT_PUBLIC_SITE_URL` e `Site URL` ao domínio definitivo impede redirecionamentos residuais para `localhost` caso algum endpoint nativo do Supabase Auth seja acionado externamente. | **AINDA NECESSÁRIA** *(apenas gate de produção)* | **Não** |
| `PEND-00-05` | Homologação visual das telas autenticadas — `T00.10` | Concluída em Desktop Only (`1280×720` a `2560×1440`) com evidências em `docs/evidencias-spec01/` e `docs/evidencias-spec01-rev/`. | **RESOLVIDA** | Não |
| `PEND-01-01` | Configuração local de `SUPABASE_SECRET_KEY` e validação ponta-a-ponta de `POST /api/admin/usuarios/[id]/redefinir-senha` | `SUPABASE_SECRET_KEY` configurada em `C:\GER\.env.local` (protegida por `.gitignore`), validada no projeto `fkyfeattdaixdwizigbg` e aprovada em teste HTTP + navegador ponta-a-ponta nos 18 critérios, falhas parciais fail-closed (`503` e Fase 1 sem Fase 2) e invalidação imediata de sessão/JWT. | **RESOLVIDA** | Não |

## Avaliações de Hardening Pré-Produção (Não Bloqueantes para Desenvolvimento)

### 1. Endpoint nativo `/auth/v1/recover` no Supabase Hosted Auth
- **Evidência observada:** sonda controlada em `13/12/2026` (`POST https://fkyfeattdaixdwizigbg.supabase.co/auth/v1/recover`) retornou `HTTP 200 {}`.
- **Limitação da plataforma:** o Supabase Hosted Auth não oferece botão/configuração para desabilitar isoladamente `/auth/v1/recover` mantendo o provedor `email` habilitado para login com senha.
- **Risco real:** remover telas do app ou omitir SMTP próprio **não garante bloqueio absoluto em produção** — se houver entrega de e-mail para membros da equipe (mailer padrão) ou caso um SMTP seja configurado no futuro, um usuário poderia acionar `/auth/v1/recover` diretamente e clicar no link padrão (`/auth/v1/verify`) para obter uma sessão autenticada para a `Site URL` via fragmento implícito (`#access_token=...`), embora no estado atual do GER sem páginas de callback/redefinição pública um usuário `BLOQUEADO`/`PENDENTE` continue travado pelo RLS/proxy e um usuário `ATIVO` sem troca pendente apenas iniciaria sessão normal sem privilégio extra. Ainda assim, viola o princípio de bloquear recuperação auto-serviço na camada de autenticação.
- **Mitigação suportada (compatível com Free Plan, sem custo):** habilitar um **Send Email Auth Hook (Postgres Function)** no Supabase Auth que rejeite explicitamente eventos com `email_action_type = 'recovery'` (retornando `{ "error": { "http_code": 403, "message": "Recuperação de senha disponível somente via administrador." } }`), bloqueando na raiz qualquer tentativa de emissão/envio pelo `/auth/v1/recover`. *Não aplicado nesta etapa por exigir alteração global no Supabase Auth sem autorização expressa.*

### 2. Alerta `auth_leaked_password_protection` (Security Advisor)
- **Disponibilidade no plano atual:** organização `GER-GESTAO-REBANHO` (`lplcubjpetupewyfvduu`) está no plano **`free`** (`tier_free`). Segundo a documentação oficial do Supabase, a proteção nativa contra senhas vazadas (HaveIBeenPwned) exige **Pro Plan ou superior**.
- **Impacto:** moderado em sistema interno Desktop Only com acesso aprovado manualmente pelo administrador, porém permite que usuários escolham senhas comuns/vazadas caso o critério atual (mínimo 8 caracteres com letra e número) seja atendido.
- **Alternativas compatíveis sem custo:**
  1. Endurecer regra mínima para `>= 12` caracteres (com maiúscula, minúscula, dígito e símbolo).
  2. Adicionar checagem gratuita por *k-anonymity* (prefixo SHA-1 de 5 caracteres na Pwned Passwords Range API) nas rotas de cadastro e redefinição de senha antes da gravação.
  3. Exigir verificação da senha atual (`currentPassword`) na troca voluntária e avaliar MFA (TOTP) para administradores antes de ir para produção (ou upgrade para Plano Pro).
- **Classificação:** decisão recomendada **antes da entrada em produção** (não bloqueia desenvolvimento das SPECs seguintes).

## Status Pós-SPEC-08 e Limpeza Cirúrgica Concluída (`16/12/2026`)
- A **SPEC-07** foi formalmente encerrada em [`GER_SPEC_07_HOMOLOGACAO_FINAL.md`](./GER_SPEC_07_HOMOLOGACAO_FINAL.md) sem pendências funcionais.
- Nenhuma nova pendência técnica ou falha de segurança foi introduzida pela **SPEC-08** nem pela **limpeza cirúrgica executada em `16/12/2026`** (`0` novos alertas no Security Advisor; `0` regressões no Performance Advisor; `13/13` migrations sincronizadas; `0` resíduos temporários; `100%` dos dados oficiais e contador `966` preservados — [`GER_SPEC_08_POST_CLEANUP_AUDIT.md`](./GER_SPEC_08_POST_CLEANUP_AUDIT.md)).
- Encontra-se pendente apenas a **homologação manual da SPEC-08** pelo proprietário segundo o checklist `HM-08-01`..`HM-08-11` em [`GER_SPEC_08_POST_CLEANUP_AUDIT.md`](./GER_SPEC_08_POST_CLEANUP_AUDIT.md).
- A ocorrência histórica **`GER-SPEC05-DIV-01`** permanece encerrada sem defeito, com melhoria puramente visual mantida em pauta para a **SPEC-09 — Consultas e Rastreabilidade**.

## Notas Permanentes
- As políticas RLS permanecem ativas e fail-closed em todas as tabelas e RPCs; a existência de sessão no Supabase Auth não concede acesso a módulos internos enquanto o usuário estiver `PENDENTE`, `BLOQUEADO` ou com `trocar_senha_obrigatorio = true`.
- O desenvolvimento mobile permanece definitivamente retirado do escopo ([`GER_ALTERACAO_ESCOPO_DESKTOP_ONLY.md`](./GER_ALTERACAO_ESCOPO_DESKTOP_ONLY.md)) e não constitui pendência técnica.
- A função nativa `public.rls_auto_enable()` permanece sem alterações por pertencer à plataforma Supabase (2 alertas `WARN` pré-existentes no Security Advisor).
