# CHANGELOG — GER — Gestão de Rebanho de Gado

Todas as entregas notáveis do ciclo de desenvolvimento das SPECs 00 a 09 estão registradas neste arquivo.

## [1.0.0-rc.1] — 2026-12-18

**Versão Candidata à Entrega (Desenvolvimento Funcional SPECs 00–09 Concluído)**

### Corrigido
- **SPEC-09 (`/consultas`) — Ordenação cronológica da linha do tempo (`src/lib/consultas/timeline.ts`, `src/app/consultas/ConsultasClient.tsx`):**
  - Eliminado o uso indevido de `animal.updated_at` como data de ordenação para identificação de matrizes pré-existentes (que exibia `05/2000` antes de eventos de dezembro/2026 na Matriz `965`).
  - Eliminado o uso indevido de `animal.created_at` como data de ordenação para cadastros legados com data parcial sem ano (que exibia `29/02 (sem ano)` entre eventos de dezembro/2026 na Matriz `966`).
  - Implementada separação explícita em duas seções na aba **Linha do tempo**: **Eventos cronológicos** (mais recente → mais antigo, respeitando precisão `COMPLETA` e `MES_ANO` sem fabricar dia, sequência causal na mesma data e desempate determinístico por `created_at` e `key`) e **Registros legados sem ano / sem data completa**.
  - Adicionado rótulo amigável para origem `LEGADO`/`NASCIMENTO` no bloco de nascimento próprio da aba **Partos & Desmames**.
  - Adicionada exibição do vínculo `Substituída por #XXXXXXXX` na linha do tempo para vacinações retificadas.
- **SPEC-08 (`/vacinacoes`) — Determinismo e rastreabilidade (`src/app/vacinacoes/VacinacoesClient.tsx`):**
  - Adicionado desempate determinístico por `created_at` decrescente na última dose ativa do mesmo dia.
  - Exibição de `Substituída por #XXXXXXXX` no histórico sanitário de aplicações retificadas.

### Adicionado
- **Suíte unitária permanente (`scripts/test-consultas-timeline.mjs`):** `10` cenários cobrindo dados reais das matrizes `965`/`966`, bezerra `#1AB4A02D`, cria `#7616C0E7`, datas parciais/ausentes, competência mês/ano e desempate determinístico (`pnpm run test:timeline`).
- **Pacote completo de governança, manuais e encerramento (`1.0.0-rc.1`):**
  - `GER_SPEC_09_HOMOLOGACAO_FINAL.md`, `GER_AUDITORIA_FINAL_SPECS.md`, `GER_RELATORIO_FINAL_TESTES.md`, `GER_RELATORIO_FINAL_SEGURANCA.md`, `GER_RELATORIO_FINAL_INTEGRIDADE.md`, `GER_CHECKLIST_PRE_PRODUCAO.md`, `GER_MANUAL_USUARIO.md`, `GER_MANUAL_ADMINISTRADOR.md`, `GER_PLANO_ENTREGA_FINAL.md`, `GER_TERMO_ACEITE_FINAL.md`, `GER_ENCERRAMENTO_DESENVOLVIMENTO.md`.
  - Ampliação de `docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md` com rollback, contingência operacional e matriz de responsabilidades.

---

## Histórico das Entregas por SPEC (SPECs 00 a 09)

- **SPEC-09 (16/12/2026) — Consultas e Rastreabilidade:** Migration `20261216151034_spec09_consultas_rastreabilidade.sql`, ativação da 13ª tela `CONSULTAS` (`/consultas`), 4 RPCs somente leitura (`ger_listar_filtros_consultas`, `ger_resumo_consultas_rebanho`, `ger_consultar_rebanho`, `ger_obter_rastreabilidade_animal`), dashboard `SPEC-09`, guia de implantação/backup e roteiro do Rogério.
- **SPEC-08 (15–16/12/2026) — Histórico de Vacinação:** Migration `20261215223454_spec08_historico_vacinacao.sql`, módulo `/vacinacoes`, registro individual, proteção contra reenvio/duplicidade aparente, retificação e estorno rastreáveis sem exclusão física.
- **SPEC-07 (15/12/2026) — Movimentação entre Pastos:** Migration `20261215203624_spec07_movimentacao_pastos.sql`, módulo `/movimentacoes`, transferência individual e conjunta (mãe + crias ao pé), bloqueio de cria ao pé isolada e histórico imutável.
- **SPEC-06 (15/12/2026) — Desmame e Gado Solteiro:** Migration `20261215192033_spec06_desmame_gado_solteiro.sql`, módulo `/desmames`, transição atômica `BEZERRO_AO_PE → SOLTEIRO` preservando ID, vínculo materno e pasto.
- **SPEC-05 (14–15/12/2026) — Nascimento e Bezerro ao Pé:** Migration `20261214200147_spec05_nascimento_bezerro_ao_pe.sql`, módulo `/nascimentos`, promoção automática no 1º parto, suporte a gêmeos, crias legadas sem data fictícia e investigação `GER-SPEC05-DIV-01` (sem defeito).
- **SPEC-04 (14/12/2026) — Matrizes e Numeração Sequencial:** Migration `20261214191416_spec04_matrizes_numeracao.sql`, módulo `/matrizes`, contador global monotônico (`contador_matriz`) com lock e elevação automática.
- **SPEC-03 (14/12/2026) — Cadastro e Identificação de Animais:** Migration `20261214154357_spec03_cadastro_animais.sql`, módulo `/animais`, UUID imutável, validação dia/mês (`29/02` aceito), proteção contra ciclos maternos e alteração direta de campos estruturais.
- **SPEC-02 (14/12/2026) — Cadastros Básicos:** Migrations `20261214021726_spec02_cadastros_basicos.sql` e `20261214023837_spec02_normalize_whitespace_fix.sql`, módulos `/pastos`, `/racas` e `/vacinas` com unicidade normalizada e inativação controlada.
- **SPEC-01 (11–13/12/2026) — Usuários, Perfis e Permissões:** Migrations `20261211214006`, `20261211214204`, `20261213200020` e `20261213203214`; módulos `/usuarios` e `/perfis`, aprovação transacional, redefinição administrativa de senha server-only, proteção do último admin, invalidação imediata de sessão e auditoria imutável.
- **SPEC-00 (11/12/2026) — Fundação, Arquitetura e Autenticação:** Migration `20261211205229_spec00_fundacao_autenticacao.sql`, integração Next.js 16 + Supabase SSR + Brasa Design System (Desktop Only), telas `/login`, `/cadastro`, `/pendente`, `/bloqueado`, `/redefinir-senha`, `/acesso-negado` e `src/proxy.ts`.
