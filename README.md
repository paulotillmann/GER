# GER — Gestão de Rebanho de Gado

Aplicação web **Desktop Only** (`1280×720` a `2560×1440`) construída com **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4** e **Supabase (Auth + PostgreSQL)**, seguindo integralmente o **Brasa Design System** (arquitetura Tendra + paleta Brasa 60/30/10 + tipografia Politicômetro).

## Estado Atual

- **SPEC-00 (Fundação, Arquitetura e Autenticação):** **HOMOLOGADA** (`11/11 PASS` nos critérios revisados em `13/12/2026` — Desktop Only).
- **SPEC-01 (Usuários, Perfis e Permissões):** **HOMOLOGADA** (`PEND-01-01` resolvida com execução ponta-a-ponta de redefinição administrativa de senha e `0` bloqueios).
- **SPEC-02 (Cadastros Básicos: Pastos, Raças e Vacinas):** **HOMOLOGADA E FORMALMENTE ENCERRADA** (`21/21 PASS`, homologação manual em `14/12/2026`, `7/7` migrations sincronizadas).
- **SPEC-03 (Cadastro e Identificação de Animais):** **HOMOLOGADA E FORMALMENTE ENCERRADA** (`23/23 PASS`, homologação manual em `14/12/2026`, `8/8` migrations sincronizadas).
- **SPEC-04 (Matrizes e Numeração Sequencial):** **HOMOLOGADA E FORMALMENTE ENCERRADA** (`26/26 PASS`, homologação manual em `14/12/2026`, `9/9` migrations sincronizadas).
- **SPEC-05 (Nascimento e Bezerro ao Pé):** **HOMOLOGADA E FORMALMENTE ENCERRADA** (`26/26 PASS` + investigação `GER-SPEC05-DIV-01` encerrada sem defeito, homologação manual em `14–15/12/2026`, `10/10` migrations sincronizadas).
- **SPEC-06 (Desmame e Gado Solteiro):** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA** (`13/13 PASS` automatizados + `12 PASS` manuais em `15/12/2026`, `11/11` migrations sincronizadas).
- **SPEC-07 (Movimentação entre Pastos):** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA** (`14/14 PASS`, homologação manual em `15/12/2026`, `12/12` migrations sincronizadas).
- **SPEC-08 (Histórico de Vacinação):** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA** (`14/14 PASS` + homologação manual `HM-08-01..11`, estorno rastreável de `9aada08e-...`, `13/13` migrations sincronizadas).
- **Versão Candidata Atual:** **`1.0.0-rc.1`** (`18/12/2026`, branch `main`) — **Desenvolvimento funcional SPECs 00–09: `GO` (CONCLUÍDO)** · **Prontidão para produção: `NO-GO`** (gates externos em [`GER_CHECKLIST_PRE_PRODUCAO.md`](./GER_CHECKLIST_PRE_PRODUCAO.md)).
- **SPEC-09 (Consultas e Rastreabilidade):** **IMPLEMENTADA, CORRIGIDA, TESTADA E FUNCIONALMENTE CONCLUÍDA** (correção definitiva da ordenação temporal em `src/lib/consultas/timeline.ts`, `10/10` unitários + `15/15` E2E/RBAC/Visual + `T09.08` SQL, `14/14` migrations sincronizadas).
- **Pacote Final de Entrega:** [`GER_ENCERRAMENTO_DESENVOLVIMENTO.md`](./GER_ENCERRAMENTO_DESENVOLVIMENTO.md) · [`GER_AUDITORIA_FINAL_SPECS.md`](./GER_AUDITORIA_FINAL_SPECS.md) · [`GER_RELATORIO_FINAL_TESTES.md`](./GER_RELATORIO_FINAL_TESTES.md) · [`GER_RELATORIO_FINAL_SEGURANCA.md`](./GER_RELATORIO_FINAL_SEGURANCA.md) · [`GER_RELATORIO_FINAL_INTEGRIDADE.md`](./GER_RELATORIO_FINAL_INTEGRIDADE.md) · [`GER_CHECKLIST_PRE_PRODUCAO.md`](./GER_CHECKLIST_PRE_PRODUCAO.md) · [`GER_MANUAL_USUARIO.md`](./GER_MANUAL_USUARIO.md) · [`GER_MANUAL_ADMINISTRADOR.md`](./GER_MANUAL_ADMINISTRADOR.md) · [`GER_PLANO_ENTREGA_FINAL.md`](./GER_PLANO_ENTREGA_FINAL.md) · [`GER_TERMO_ACEITE_FINAL.md`](./GER_TERMO_ACEITE_FINAL.md) · [`CHANGELOG.md`](./CHANGELOG.md)
- Relatórios e Roteiro SPEC-09: [`GER_SPEC_09_HOMOLOGACAO_FINAL.md`](./GER_SPEC_09_HOMOLOGACAO_FINAL.md) · [`GER_SPEC_09_RELATORIO_TESTES.md`](./GER_SPEC_09_RELATORIO_TESTES.md) · [`GER_SPEC_09_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_09_PLANO_IMPLEMENTACAO.md) · [`GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md`](./GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md) · [`docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md`](./docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md)
- Homologação final SPEC-08: [`GER_SPEC_08_HOMOLOGACAO_FINAL.md`](./GER_SPEC_08_HOMOLOGACAO_FINAL.md) · [`GER_SPEC_08_RELATORIO_TESTES.md`](./GER_SPEC_08_RELATORIO_TESTES.md) · [`GER_SPEC_08_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_08_PLANO_IMPLEMENTACAO.md)
- Homologação final SPEC-07: [`GER_SPEC_07_HOMOLOGACAO_FINAL.md`](./GER_SPEC_07_HOMOLOGACAO_FINAL.md) · [`GER_SPEC_07_RELATORIO_TESTES.md`](./GER_SPEC_07_RELATORIO_TESTES.md) · [`GER_SPEC_07_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_07_PLANO_IMPLEMENTACAO.md)
- Homologação final SPEC-06: [`GER_SPEC_06_HOMOLOGACAO_FINAL.md`](./GER_SPEC_06_HOMOLOGACAO_FINAL.md) · [`GER_SPEC_06_RELATORIO_TESTES.md`](./GER_SPEC_06_RELATORIO_TESTES.md) · [`GER_SPEC_06_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_06_PLANO_IMPLEMENTACAO.md)
- Homologação final SPEC-05: [`GER_SPEC_05_HOMOLOGACAO_FINAL.md`](./GER_SPEC_05_HOMOLOGACAO_FINAL.md) · [`GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md`](./GER_SPEC_05_RELATORIO_CORRECAO_HISTORICO_CRIAS.md) · [`GER_SPEC_05_RELATORIO_TESTES.md`](./GER_SPEC_05_RELATORIO_TESTES.md) · [`GER_SPEC_05_PLANO_IMPLEMENTACAO.md`](./GER_SPEC_05_PLANO_IMPLEMENTACAO.md)
- Homologação final SPEC-04: [`GER_SPEC_04_HOMOLOGACAO_FINAL.md`](./GER_SPEC_04_HOMOLOGACAO_FINAL.md) · [`GER_SPEC_04_RELATORIO_TESTES.md`](./GER_SPEC_04_RELATORIO_TESTES.md)
- Homologação final SPEC-03: [`GER_SPEC_03_HOMOLOGACAO_FINAL.md`](./GER_SPEC_03_HOMOLOGACAO_FINAL.md) · [`GER_SPEC_03_RELATORIO_TESTES.md`](./GER_SPEC_03_RELATORIO_TESTES.md)
- Homologação final SPEC-02: [`GER_SPEC_02_HOMOLOGACAO_FINAL.md`](./GER_SPEC_02_HOMOLOGACAO_FINAL.md) · [`GER_SPEC_02_RELATORIO_IMPLEMENTACAO.md`](./GER_SPEC_02_RELATORIO_IMPLEMENTACAO.md) · [`GER_SPEC_02_RELATORIO_TESTES.md`](./GER_SPEC_02_RELATORIO_TESTES.md)
- Homologação final e revisão: [`GER_SPEC_01_HOMOLOGACAO_FINAL.md`](./GER_SPEC_01_HOMOLOGACAO_FINAL.md)
- Pendências técnicas: [`GER_PENDENCIAS_TECNICAS.md`](./GER_PENDENCIAS_TECNICAS.md)
- Documentação arquitetural e modelo lógico global: [`docs/GER_ARQUITETURA_E_MODELO_DADOS.md`](./docs/GER_ARQUITETURA_E_MODELO_DADOS.md)
- Status das SPECs: [`GER_STATUS_ATUAL.md`](./GER_STATUS_ATUAL.md)

## Stack & Estrutura

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Estilização:** Tailwind CSS v4 + tokens em `src/app/globals.css`
- **Tipografia:** `Plus Jakarta Sans`, `Inter`, `Barlow Condensed` e `IBM Plex Mono` via `next/font/google`
- **Backend / Auth:** `@supabase/supabase-js` + `@supabase/ssr` (`src/lib/supabase/*`, `src/lib/auth/*`, `src/app/api/admin/*`, `src/proxy.ts` e `supabase/migrations/*`)
- **Design System (Skill):** `.agents/skills/brasa-design-system/`

## Primeiros passos

1. **Instalar dependências:**

   ```bash
   pnpm install
   ```

2. **Configurar variáveis de ambiente:**

   Preencha o arquivo `.env.local` (baseado em `.env.example`) com as credenciais do projeto Supabase (mantendo `SUPABASE_SECRET_KEY` **sem** prefixo `NEXT_PUBLIC_`, exclusivamente para uso server-side):

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_sua_chave_publicavel
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   SUPABASE_SECRET_KEY=sb_secret_sua_chave_secreta_apenas_servidor
   ```

3. **Rodar o servidor de desenvolvimento:**

   ```bash
   pnpm dev
   ```

## Scripts disponíveis

- `pnpm dev` — Inicia o servidor de desenvolvimento Next.js
- `pnpm build` — Gera o build de produção
- `pnpm start` — Sobe o servidor de produção
- `pnpm lint` — Executa o ESLint (`eslint-config-next`)
- `pnpm typecheck` — Verifica tipos TypeScript (`tsc --noEmit`)
- `pnpm run test:timeline` — Executa os 10 testes unitários de ordenação temporal da SPEC-09
- `pnpm run admin:bootstrap` — Provisiona o primeiro administrador oficial em ambiente local confiável
