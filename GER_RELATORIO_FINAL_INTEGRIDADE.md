# GER — Relatório Final de Integridade e Preservação de Dados

**Data:** 18/12/2026  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PG `17.12.0.002`)  
**Método:** Auditoria exclusivamente **`READ-ONLY`** executada **antes** e **depois** da validação da versão candidata `1.0.0-rc.1`.

---

## 1. Comparação Pré vs Pós-Execução (`18/12/2026`)

| Indicador Oficial | Pré-execução (`READ-ONLY`) | Pós-execução (`READ-ONLY`) | Status |
|---|---:|---:|---|
| `public.usuarios` | 3 | 3 | **PRESERVADO** |
| `auth.users` | 3 | 3 | **PRESERVADO** |
| `auth.identities` | 3 | 3 | **PRESERVADO** |
| `public.perfis` | 1 | 1 | **PRESERVADO** |
| `public.telas` (total / ativas) | 13 / 13 | 13 / 13 | **PRESERVADO** |
| `public.pastos` | 3 | 3 | **PRESERVADO** |
| `public.racas` | 2 | 2 | **PRESERVADO** |
| `public.vacinas` | 1 | 1 | **PRESERVADO** |
| `public.animais` (total) | 7 | 7 | **PRESERVADO** |
| Fêmeas / Machos | 5 / 2 | 5 / 2 | **PRESERVADO** |
| Matrizes | 2 | 2 | **PRESERVADO** |
| Bezerros ao pé | 1 | 1 | **PRESERVADO** |
| Gado solteiro | 4 | 4 | **PRESERVADO** |
| `public.partos` | 2 | 2 | **PRESERVADO** |
| `public.crias_parto` | 2 | 2 | **PRESERVADO** |
| `public.desmames` | 1 | 1 | **PRESERVADO** |
| `public.movimentacoes` (operações / registros) | 2 / 3 | 2 / 3 | **PRESERVADO** |
| `public.aplicacoes_vacina` (`ATIVA` / `RETIFICADA`) | 0 / 3 | 0 / 3 | **PRESERVADO** |
| `public.auditoria_acesso` | 39 | 39 | **PRESERVADO** |
| `public.contador_matriz` (`GLOBAL`) | 966 | 966 | **PRESERVADO** |
| Migrations sincronizadas (`local == remoto`) | 14 | 14 | **PRESERVADO** |
| Resíduos temporários (`usuarios` / `auth.users` / `perfis`) | — | **0 / 0 / 0** | **LIMPO** |

---

## 2. Inventário Exato dos Registros Oficiais Preservados

### 2.1. Usuários e Perfil Protegido
- **`Paulo Tillmann`** (`b9f45f53-a959-4f3e-ab61-46d7e4f53576`) — `ATIVO`, perfil `Administrador` (`05370437-e16b-4701-9b33-0b363bcdaa7f`), `trocar_senha_obrigatorio = false`.
- **`Rogerio`** (`b222eae2-d1e0-49bc-ab07-5fc22c126201`) — `BLOQUEADO`, perfil `Administrador`, `trocar_senha_obrigatorio = false`.
- **`Kelly Tillmann`** (`897e492d-b9c6-4ad1-8042-3080a677049f`) — `PENDENTE`, `perfil_id = null`.

### 2.2. Animais Oficiais (`7` UUIDs Permanentes)
| ID Curto | UUID Completo | Sexo | Categoria | Origem | Nº Matriz | Nasc. / Precisão | Raça | Pasto / Fazenda Atual |
|---|---|---|---|---|---:|---|---|---|
| `#94009FFE` | `94009ffe-3917-4add-993f-23c414965e33` | M | `SOLTEIRO` | `LEGADO` | — | `12/12` (parcial) | ANGUS | `PASTO FAZ. ARAGUARI` / `FAZENDA ARAGUARI` |
| `#46472CDF` | `46472cdf-6cff-4fb5-893a-6fde3bfa00ee` | F | `MATRIZ` | `LEGADO` | **966** (`12/2026`) | `29/02` (parcial) | NELORE | `PASTO NELORES VACAS` / `FAZENDA BOA VISTA` |
| `#0A3391E0` | `0a3391e0-5e3f-4433-9b80-0908bc98e5a2` | M | `SOLTEIRO` | `LEGADO` *(mãe `966`)* | — | `30/11` (parcial) | NELORE | `PASTO NELORES VACAS` / `FAZENDA BOA VISTA` |
| `#D0038D1E` | `d0038d1e-afc5-4cb7-afc5-3f4d1090e3b4` | F | `MATRIZ` | `LEGADO` | **965** (`05/2000`) | `10/12` (parcial) | ANGUS | `PASTO FAZ. ESPERANÇA` / `FAZENDA ESPERANÇA` |
| `#7616C0E7` | `7616c0e7-bfc5-4398-9f7c-f8688a53f3e0` | F | `SOLTEIRO` | `NASCIMENTO` *(mãe `966`, desmamada)* | — | `14/12/2026` (completa) | NELORE | `PASTO NELORES VACAS` / `FAZENDA BOA VISTA` |
| `#1AB4A02D` | `1ab4a02d-ef07-45ab-8982-ffe364f85cf4` | F | `BEZERRO_AO_PE` | `NASCIMENTO` *(mãe `965`)* | — | `15/12/2026` (completa) | ANGUS | `PASTO FAZ. ESPERANÇA` / `FAZENDA ESPERANÇA` |
| `#90D552FC` | `90d552fc-7851-40e6-9d83-d84e8bd70014` | F | `SOLTEIRO` | `LEGADO` | — | `10/02` (parcial) | NELORE | `PASTO NELORES VACAS` / `FAZENDA BOA VISTA` |

### 2.3. Eventos Históricos Oficiais
- **Partos (`2`):** `#7992068A` (`2026-12-14`, promoveu `966`), `#073732D1` (`2026-12-15`, Matriz `965`).
- **Desmame (`1`):** `#09FF44DB` (`2026-12-15`, cria `#7616C0E7`, mãe `966`).
- **Movimentações (`2` ops / `3` registros):** `#83F18199` (`2026-12-15`, Matriz `965` + `#1AB4A02D`), `#5A05603C` (`2026-12-15`, `#94009FFE`).
- **Vacinações (`0` ativas / `3` retificadas):** `9aada08e-...` (estornada em `16/12/2026`), `d5f27e31-...` (substituída por `98850f58-...`), `98850f58-...` (estornada).
- **Nota:** nenhum dado histórico foi modificado para corrigir a ordenação da linha do tempo na SPEC-09.

---

## 3. Checagem de Integridade Referencial (Pós-Execução `18/12/2026`)

| Verificação | Resultado |
|---|---:|
| Animais sem raça válida (`orphan_raca`) | **0** |
| Animais sem pasto válido (`orphan_pasto`) | **0** |
| Vínculo materno inválido / macho / autorreferência (`invalid_mae`) | **0** |
| Macho como matriz ou com numeração (`invalid_male_matriz`) | **0** |
| Matriz sem número ou não-matriz com número | **0** |
| Bezerro ao pé sem mãe ou em pasto divergente da mãe | **0** |
| `crias_parto` inválido (`invalid_crias_parto`) | **0** |
| `desmames` inválido (`invalid_desmames`) | **0** |
| Movimentação com origem = destino (`invalid_mov_same_pasto`) | **0** |
| Aplicações de vacina órfãs (`invalid_vacinas`) | **0** |
| Órfãos entre `public.usuarios` e `auth.users` | **0** |
| Consistência `max(numero_matriz) == contador_global` | **966 == 966** |

---

## 4. Limpeza Cirúrgica da Massa Temporária `1.0.0-rc.1`

- Foram criados e integralmente removidos por UUID exato (zero `TRUNCATE`, zero filtro por nome/data): **`5` usuários temporários** (`public.usuarios` + `auth.users`) e **`2` perfis temporários** (`TMP_RC1_CONSULTAS`, `TMP_RC1_VACINACOES` + respectivos `perfil_telas`).
- Conferência pós-limpeza confirmou **`0` resíduos** em `public.usuarios`, `auth.users` e `public.perfis`, mantendo intactos os `39` eventos oficiais de auditoria.
