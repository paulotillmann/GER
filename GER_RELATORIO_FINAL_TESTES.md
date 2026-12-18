# GER — Relatório Final Consolidado de Testes

**Data:** 18/12/2026  
**Versão Candidata:** `1.0.0-rc.1` · **Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`)  
**Plataforma:** **Desktop Only** (`1280×720` a `2560×1440`)

---

## 1. Consolidação Geral (`PASS` / `FAIL` / `SKIP` / `BLOCKED` / `NOT RUN`)

### 1.1. Bateria Atualizada da Versão Candidata `1.0.0-rc.1` (`18/12/2026`)

| Suíte / Grupo | Qtd. | PASS | FAIL | SKIP | BLOCKED | NOT RUN |
|---|---:|---:|---:|---:|---:|---:|
| Unitários da Linha do Tempo (`scripts/test-consultas-timeline.mjs`) | 10 | 10 | 0 | 0 | 0 | 0 |
| Compilação e Qualidade (`typecheck`, `lint`, `build`, `pnpm audit`, varredura segredos) | 5 | 5 | 0 | 0 | 0 | 0 |
| Integração Transacional SQL (`SQL-SPEC09-SUITE` / `T09.08` com `ROLLBACK`) | 1 | 1 | 0 | 0 | 0 | 0 |
| E2E, RBAC, Consultas, Timeline, Paginação, CSRF e Visual (`verify_final_ger.mjs`) | 15 | 15 | 0 | 0 | 0 | 0 |
| Preservação Pós-Limpeza e Integridade Referencial (`READ-ONLY`) | 2 | 2 | 0 | 0 | 0 | 0 |
| Backup/Restauração Real (`pg_dump`/`pg_restore` em banco isolado) | 1 | 0 | 0 | 0 | **1** | 0 |
| **Total `1.0.0-rc.1` (reexecutado em `18/12/2026`)** | **34** | **33** | **0** | **0** | **1** | **0** |

> **Justificativa do `1 BLOCKED` em `18/12/2026`:** o teste efetivo de `pg_dump`/`pg_restore` em instância PostgreSQL isolada não pôde ser executado porque `pg_dump`, `psql`, `supabase` CLI e `docker` não estão instalados nesta estação e não há autorização para provisionar banco isolado externo (nunca restaurar sobre `fkyfeattdaixdwizigbg`).

### 1.2. Histórico Consolidado por SPEC (`SPECs 00 a 09`)

> Os resultados abaixo preservam os números originais de cada relatório de homologação, sem reclassificação indevida de testes históricos bloqueados.

| SPEC | Origem do Registro | PASS | FAIL | SKIP | BLOCKED | NOT RUN | Observação |
|---|---|---:|---:|---:|---:|---:|---|
| SPEC-00 | `GER_SPEC_00_RELATORIO_HOMOLOGACAO.md` | 11 | 0 | 0 | 0 | 0 | `PEND-00-01..03` canceladas por escopo |
| SPEC-01 | `GER_SPEC_01_HOMOLOGACAO_FINAL.md` | *(todos os critérios + 18 da `PEND-01-01`)* | 0 | 0 | 0 | 0 | `PEND-01-01` resolvida |
| SPEC-02 | `GER_SPEC_02_HOMOLOGACAO_FINAL.md` | 21 | 0 | 0 | 0 | 0 | + homologação manual `14/12/2026` |
| SPEC-03 | `GER_SPEC_03_HOMOLOGACAO_FINAL.md` | 23 | 0 | 0 | 0 | 0 | + homologação manual `14/12/2026` |
| SPEC-04 | `GER_SPEC_04_HOMOLOGACAO_FINAL.md` | 26 | 0 | 0 | 0 | 0 | + homologação manual `14/12/2026` |
| SPEC-05 | `GER_SPEC_05_HOMOLOGACAO_FINAL.md` | 26 + 15 | 0 | 0 | **1** | 0 | **`REG-S05-CONC-REEXEC = BLOCKED`** preservado (respaldado historicamente por `T05.08`) |
| SPEC-06 | `GER_SPEC_06_HOMOLOGACAO_FINAL.md` | 13 auto + 12 manuais | 0 | 0 | 0 | 0 | Homologação manual `15/12/2026` |
| SPEC-07 | `GER_SPEC_07_HOMOLOGACAO_FINAL.md` | 14 | 0 | 0 | 0 | 0 | + homologação manual `15/12/2026` |
| SPEC-08 | `GER_SPEC_08_HOMOLOGACAO_FINAL.md` | 14 auto + 11 manuais | 0 | 0 | 0 | 0 | `1` item N/A em `HM-08-01..11` |
| SPEC-09 | `GER_SPEC_09_RELATORIO_TESTES.md` (`16/12`) + `1.0.0-rc.1` (`18/12`) | 13 (`16/12`) + 33 (`18/12`) | 0 | 0 | 0 *(no escopo funcional)* | 0 | + homologação manual `18/12/2026` |

---

## 2. Detalhamento dos Testes Executados em `18/12/2026` (`1.0.0-rc.1`)

### 2.1. Unitários de Ordenação Temporal (`pnpm run test:timeline` — `10/10 PASS`)
1. Matriz `965` real: `16/12/2026` → `15/12/2026` → `15/12/2026` → `05/2000` (`MES_ANO`); `10/12 (sem ano)` em `legadosSemAno`.
2. Matriz `966` real: `15/12/2026` → `14/12/2026` (Promoção) → `14/12/2026` (Parto); `29/02 (sem ano)` em `legadosSemAno`.
3. Bezerra `#1AB4A02D` real: `16/12/2026` → `15/12/2026` Vacina → `15/12/2026` Transferência → `15/12/2026` Nascimento + `Substituída por #98850F58`.
4. Cria desmamada `#7616C0E7`: `15/12/2026` Desmame → `14/12/2026` Nascimento.
5. Animal legado sem eventos datados (`#90D552FC`): `cronologicos = []`, `legadosSemAno = [10/02 (sem ano)]`.
6. Animal legado sem dia nem mês: `precisao = 'SEM_DATA'` em `legadosSemAno`.
7. Matriz legada sem `mes_matriz`/`ano_matriz`: vai para `legadosSemAno` (nunca usa `updated_at`).
8. `MES_ANO` no mesmo mês/ano de evento `COMPLETA`: `COMPLETA` antes de `MES_ANO` sem fabricar dia.
9. Desempate determinístico por `created_at` e `key` no mesmo dia.
10. Ordenação multi-ano (`30/11/2025` → `05/06/2024` → `15/01/2020` → `05/2000`) imune a `updated_at`.

### 2.2. E2E, RBAC, Segurança, Regressão e Visual (`verify_final_ger.mjs` — `15/15 PASS`)
- `SEC-09-01` (**PASS**): `anon` recebe `42501` nas 4 RPCs e `307 -> /login?next=%2Fconsultas`.
- `SEC-09-02` (**PASS**): `PENDENTE` → `/pendente`, `BLOQUEADO` → `/bloqueado`, RPCs `42501`.
- `SEC-09-03` (**PASS**): perfil apenas `VACINACOES` → `/acesso-negado` e `42501` nas 4 RPCs de `CONSULTAS`.
- `SEC-09-04` (**PASS**): perfil apenas `CONSULTAS` → `200` em `/consultas`, `307 -> /acesso-negado` nas outras `11` rotas, `0` linhas em leitura direta de `public.animais`, `42501` em `ger_salvar_raca`.
- `T09.01` (**PASS**): `ref_materna = 966` (`2` distintos); `busca = 966` (`3` distintos).
- `T09.02` (**PASS**): totais exatos (`7` animais, `5` F, `2` M, `2` matrizes, `1` ao pé, `4` solteiros, soma pastos = `7`).
- `T09.03` (**PASS**): Matriz `966` com precisão parcial, `2` crias detalhadas e histórico completo.
- `T09.04` (**PASS**): paginação `5/2` (`7` UUIDs únicos) + filtro combinado exato (`#1AB4A02D`).
- `VIS-ROUTES-13` (**PASS**): `13/13` rotas autenticadas em `1280×720` e `1366×768` com `11` pills em linha única, `dockFitsViewport = true`, `horizontalOverflow = false`, `0` erros JS/aplicação.
- `UI-PAGINACAO` (**PASS**): página `1 → 2 → 1` e retorno para `10` itens por página.
- `TIMELINE-MATRIZ-965`, `TIMELINE-MATRIZ-966`, `TIMELINE-CRIA-1AB4A02D` (**PASS**): ordem temporal e seções separadas comprovadas no DOM e por PNGs em `docs/evidencias-spec09/`.
- `VIS-PUBLIC-PAGES` (**PASS**): `/login` e `/cadastro` em `1366×768` sem overflow e `0` erros JS.
- `REG-09-00` (**PASS**): CSRF `403` preserva sessão, logout válido `303`, replay pós-logout `307 -> /login?next=%2Fconsultas`.

### 2.3. Métricas Desktop Only em `/consultas` (`5` Resoluções)
- `1280×720`: `scrollWidth = 1265 <= 1280` · `horizontalOverflow = false` · `dockFitsViewport = true`
- `1366×768`: `scrollWidth = 1351 <= 1366` · `horizontalOverflow = false` · `dockFitsViewport = true`
- `1440×900`: `scrollWidth = 1425 <= 1440` · `horizontalOverflow = false` · `dockFitsViewport = true`
- `1920×1080`: `scrollWidth = 1905 <= 1920` · `horizontalOverflow = false` · `dockFitsViewport = true`
- `2560×1440`: `scrollWidth = 2560 <= 2560` · `horizontalOverflow = false` · `dockFitsViewport = true`

> **Observação factual da auditoria visual:** no carregamento inicial de `/`, o Chrome requisita `/favicon.ico` e recebe `404` por não haver ícone configurado (nenhum erro de JavaScript ou de recurso da aplicação). Pode ser adicionado futuramente como melhoria estética opcional.

### 2.4. Evidências Visuais Geradas em `18/12/2026` (`docs/evidencias-spec09/`)
- `consultas-lista-1280x720.png`, `consultas-lista-1366x768.png`, `consultas-lista-1440x900.png`, `consultas-lista-1920x1080.png`, `consultas-lista-2560x1440.png`
- `consultas-timeline-matriz-965-1366x768.png`
- `consultas-timeline-matriz-966-1366x768.png`
- `consultas-timeline-cria-1ab4a02d-1366x768.png`
