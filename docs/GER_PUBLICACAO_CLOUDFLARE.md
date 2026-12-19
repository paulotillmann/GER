# GER — Guia de Publicação no Cloudflare Workers (`@opennextjs/cloudflare`)

Este documento descreve a preparação do projeto GER para execução e publicação em **Cloudflare Workers** utilizando o adaptador oficial **`@opennextjs/cloudflare`** e **Wrangler**, preservando o runtime completo do **Next.js 16 (App Router + `src/proxy.ts` + Route Handlers)** e a integração com o **Supabase**.

---

## 1. Arquivos e Configurações Adicionados

| Arquivo | Finalidade |
|---|---|
| [`wrangler.jsonc`](../wrangler.jsonc) | Configuração do Worker (`ger-gestao-rebanho`), `compatibility_flags` (`nodejs_compat`, `global_fetch_strictly_public`), binding `ASSETS` em `.open-next/assets`, `WORKER_SELF_REFERENCE`, `IMAGES` e observabilidade. |
| [`open-next.config.ts`](../open-next.config.ts) | Configuração do OpenNext Cloudflare utilizando `staticAssetsIncrementalCache` (dispensa criação prévia de bucket R2 para páginas estáticas). |
| [`next.config.ts`](../next.config.ts) | Inicialização do contexto local Cloudflare via `initOpenNextCloudflareForDev()`. |
| [`public/_headers`](../public/_headers) | Cabeçalho `Cache-Control: public,max-age=31536000,immutable` para `/_next/static/*`. |
| [`.dev.vars.example`](../.dev.vars.example) | Modelo de variáveis locais para `pnpm run preview` (`wrangler dev`). |
| [`pnpm-workspace.yaml`](../pnpm-workspace.yaml) | Liberação explícita (`allowBuilds`) dos scripts de build de `esbuild` e `workerd` no `pnpm`. |

---

## 2. Variáveis de Ambiente e Segredos no Cloudflare

### Variáveis públicas (Build e Runtime)
Configure no painel do Cloudflare (**Workers & Pages → Settings → Variables and Secrets** ou **Build → Variables**):
- `NEXT_PUBLIC_SUPABASE_URL` — URL do projeto Supabase (`https://<ref>.supabase.co`)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Chave publicável (`sb_publishable_...`)
- `NEXT_PUBLIC_SITE_URL` — URL HTTPS definitiva do aplicativo publicado (ex.: `https://ger-gestao-rebanho.<subdominio>.workers.dev` ou domínio customizado)

### Segredo exclusivo de servidor (NUNCA usar prefixo `NEXT_PUBLIC_`)
Configure como **Secret** criptografado no Cloudflare (ou via CLI `npx wrangler secret put SUPABASE_SECRET_KEY`):
- `SUPABASE_SECRET_KEY` — Chave secreta do Supabase (`sb_secret_...`), utilizada apenas no servidor pela rota `/api/admin/usuarios/[id]/redefinir-senha`.

> **Importante:** Após definir o domínio HTTPS final no Cloudflare, atualize **Site URL** e **Redirect URLs** no painel **Supabase → Authentication → URL Configuration** (`PRE-01` em [`GER_CHECKLIST_PRE_PRODUCAO.md`](../GER_CHECKLIST_PRE_PRODUCAO.md)).

---

## 3. Comandos de Build, Preview e Publicação

### Publicação contínua via Git (Cloudflare Workers Builds — Recomendado)
Ao conectar o repositório GitHub (`paulotillmann/GER`) no painel **Cloudflare → Workers & Pages → Create → Workers (Connect to Git)**, o build executa em container Linux nativo (compatível com os symlinks do `pnpm`):
- **Build command:** `pnpm run cf:build`
- **Deploy command:** `pnpm exec wrangler deploy`
- **Build variables:** definir `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `NEXT_PUBLIC_SITE_URL` antes do build (variáveis `NEXT_PUBLIC_*` são embutidas durante o build do Next.js).
- **Runtime Secrets:** definir `SUPABASE_SECRET_KEY` na aba de segredos do Worker.

### Pré-visualização e publicação local (`wrangler`)
> **Nota sobre Windows:** o empacotamento do `@opennextjs/cloudflare` replica symlinks internos do `pnpm` (`.next/standalone/node_modules/.pnpm`). Em ambiente Windows local, habilite o **Modo de Desenvolvedor** do Windows (para permitir criação de symlinks sem privilégios administrativos) ou execute dentro do **WSL2**. No pipeline Linux do Cloudflare Workers Builds isso já funciona nativamente.

1. Copie `.dev.vars.example` para `.dev.vars` e preencha com as credenciais de desenvolvimento.
2. Pré-visualização local no runtime `workerd`:
   ```bash
   pnpm run preview
   ```
3. Publicação manual via Wrangler CLI:
   ```bash
   pnpm exec wrangler login
   pnpm run deploy
   pnpm exec wrangler secret put SUPABASE_SECRET_KEY
   ```
