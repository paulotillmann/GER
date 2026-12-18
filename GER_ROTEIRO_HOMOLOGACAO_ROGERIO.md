# GER — Roteiro de Homologação do Rogério (Jornada Completa SPECs 00–09)

**Destinatário:** Rogério (`rogerio@gmail.com`) — após liberação de acesso pelo proprietário (`Paulo Tillmann`)  
**Plataforma:** Exclusivamente **Desktop / Notebook** (`1280×720` a `2560×1440`)  
**Objetivo:** Validar a jornada operacional completa do GER — Gestão de Rebanho e executar a homologação funcional da **SPEC-09 — Consultas e Rastreabilidade**.

---

## 1. Pré-condição de Acesso (Execução Exclusiva do Proprietário)

> **Importante:** na linha de base atual, a conta de `Rogerio` (`b222eae2-d1e0-49bc-ab07-5fc22c126201`) encontra-se intencionalmente **`BLOQUEADO`**. Ela só deve ser reativada quando o proprietário desejar iniciar a sessão acompanhada com o Rogério:

1. O proprietário (`Paulo Tillmann`) acessa **`/usuarios`**, localiza **Rogerio** e aciona **Reativar** (mantendo o perfil adequado) e, se necessário, **Redefinir senha** (gerando senha temporária de 14 caracteres de uso único).
2. Rogério acessa **`/login`**, autentica-se com a senha temporária e conclui obrigatoriamente a troca de senha em **`/redefinir-senha`**.

---

## 2. Roteiro da Jornada Completa (SPECs 00–08 + SPEC-09)

### Bloco A — Navegação, Segurança e Cadastros Básicos (SPECs 00–02)
1. Conferir o **Dashboard (`/`)** identificado como **`SPEC-09`**, com os **11 pills no menu superior em linha única** e os cartões de rebanho e cadastros básicos.
2. Conferir **`/pastos`** (`PASTO NELORES VACAS` / `FAZENDA BOA VISTA`, `PASTO FAZ. ESPERANÇA`, `PASTO FAZ. ARAGUARI`), **`/racas`** (`ANGUS`, `NELORE`) e **`/vacinas`** (`FEBRE AFTOSE AMARELA`).

### Bloco B — Rebanho, Matrizes, Nascimentos, Desmames, Movimentações e Vacinações (SPECs 03–08)
3. Conferir **`/animais`** (`7` animais oficiais: `#94009FFE`, Matriz `966` `#46472CDF`, `#0A3391E0`, Matriz `965` `#D0038D1E`, `#7616C0E7`, `#1AB4A02D` e `#90D552FC`).
4. Conferir **`/matrizes`**: `contador_matriz = 966` (próximo sequencial `967`), Matriz `965` (`COM BEZERRO AO PÉ`) e Matriz `966` (`SEM BEZERRO AO PÉ`).
5. Conferir **`/nascimentos`**: partos `#7992068A` e `#073732D1`, cria ao pé `#1AB4A02D` vinculada à Matriz `965`, e distinção do total histórico de crias.
6. Conferir **`/desmames`**: desmame registrado de `#7616C0E7` (`15/12/2026`), categoria `SOLTEIRO`, mantendo vínculo materno com a Matriz `966`.
7. Conferir **`/movimentacoes`**: operação conjunta `#83F18199` (Matriz `965` + `#1AB4A02D` → Fazenda Esperança) e operação individual `#5A05603C` (`#94009FFE` → Fazenda Araguari).
8. Conferir **`/vacinacoes`**: `0` aplicações ativas vigentes e `3` registros históricos retificados/estornados preservados com justificativa sem exclusão.

---

## 3. Checklist Numerado de Homologação Manual da SPEC-09 (`HM-09-01` a `HM-09-12`)

| ID | Objetivo | Passo a passo | Resultado esperado | Altera dados oficiais? |
|---|---|---|---|---|
| **HM-09-01** | Entrada `SPEC-09`, menu e card dedicado no Dashboard | 1. Acessar `/`. 2. Conferir badge **`SPEC-09`**, **11 pills** no menu superior em linha única e **13 ícones** no dock esquerdo. 3. Clicar no card **Consultas e Rastreabilidade Integral** (`/consultas`). | Tela `/consultas` abre com selo **`SOMENTE LEITURA`**, `7` animais no total e zero botões de criação/edição/exclusão. | **Não** |
| **HM-09-02** | Contagens gerais e KPIs (`T09.02`) | Conferir os 4 KPIs no topo de `/consultas`. | Total **`7`** (`5` fêmeas, `2` machos), Matrizes **`2`** (`1` com cria ao pé, `1` sem cria), Bezerros ao pé **`1`**, Solteiros **`4`**. | **Não** |
| **HM-09-03** | Busca por referência materna (`T09.01`) | 1. No campo **Ref. materna (nº)** informar `966`. 2. Limpar e buscar `966` no campo de pesquisa geral. | `Ref. materna = 966` lista exatamente **2 animais distintos**: `#0A3391E0` (Macho Solteiro Legado) e `#7616C0E7` (Fêmea Solteira Desmamada). Busca geral `966` lista os **3 registros distintos** (mãe + 2 crias). | **Não** |
| **HM-09-04** | Filtros combinados e paginação no servidor (`T09.04`) | 1. Filtrar por Fazenda (`FAZENDA ESPERANÇA`), Raça (`ANGUS`) e Sexo (`F`). 2. Limpar filtros, alterar **Por página** para `5` e navegar entre página `1` e `2`. | Resultados atualizam direto do servidor sem recorte e a paginação exibe `5` registros na pág. 1 e `2` na pág. 2. | **Não** |
| **HM-09-05** | Contagens por Pasto e Categoria sem duplicação (`T09.02`) | 1. Abrir a aba **Contagens por pasto e categoria**. 2. Conferir cada linha e a linha **TOTAL GERAL**. 3. Clicar em **Ver animais** na Fazenda Esperança. | Boa Vista: `4` (`1` matriz, `0` ao pé, `3` solteiros); Esperança: `2` (`1` matriz com cria ao pé + `1` cria ao pé = `2` no total, sem duplicar); Araguari: `1` solteiro. Total geral = `7`. | **Não** |
| **HM-09-06** | Rastreabilidade completa após promoção e ordenação temporal (`T09.03`) | Na aba **Consulta de animais**, clicar em **Rastrear** na **Matriz `966`** (`#46472CDF`). | Drawer exibe status **`SEM BEZERRO AO PÉ`**, início `12/2026`, `2` crias (`0 ao pé · 1 desmamada · 1 legado`), parto `#7992068A` e desmame de `#7616C0E7`. Na **Linha do tempo**: **Eventos cronológicos** (`15/12/2026` Desmame → `14/12/2026` Promoção Matriz 966 → `14/12/2026` Parto) e, **separadamente**, **Registros legados sem ano** (`29/02 (sem ano)` sem inferir idade). | **Não** |
| **HM-09-07** | Navegação mãe ↔ cria, ordenação da Matriz `965` e histórico sanitário/movimentação | 1. No drawer da `Matriz 966`, abrir **Mãe & Crias** e clicar em **Rastrear** na cria `#7616C0E7`, depois voltar usando **Voltar para #46472CDF**. 2. Abrir **Rastrear** na **Matriz `965`** (`#D0038D1E`) e conferir **Linha do tempo**, **Movimentações** e **Vacinações**. | Navegação mantém pilha correta; na `Matriz 965` a linha do tempo cronológica exibe `16/12/2026` Vacina → `15/12/2026` Transferência → `15/12/2026` Parto → `05/2000` Matriz (`Competência mês/ano`), com `10/12 (sem ano)` separado em **Registros legados sem ano**; histórico de vacinação retificado preservado sem exclusão. | **Não** |
| **HM-09-08** | Distinção de datas parciais e não inferência de idade (`RN05`) | Inspecionar `#94009FFE` (`12/12`), `#D0038D1E` (`10/12`) e `#7616C0E7` (`14/12/2026`). | Animais legados exibem apenas `dia/mês` com aviso explícito **"Idade não inferida (ano ausente)"**; crias nascidas por parto exibem data completa `DD/MM/AAAA`. | **Não** |
| **HM-09-09** | Isolamento somente leitura (`T09.05` / `T09.06`) | *(Opcional com perfil de teste ou conferência administrativa)* Verificar em `/perfis` que a tela **`Consultas` (`/consultas`)** é independente e não concede permissões de escrita em outros módulos. | Perfil somente `Consultas` vê apenas `Início` e `Consultas` e não tem permissão para alterar registros. | **Não** |
| **HM-09-10** | Preservação integral dos dados oficiais | Conferir `/matrizes`, `/nascimentos`, `/desmames`, `/movimentacoes` e `/vacinacoes`. | `contador_matriz = 966`, `7` animais, `2` partos, `1` desmame, `2` ops movimentação e `0` vacinações ativas (`3` retificadas). | **Não** |
| **HM-09-11** | Enquadramento Desktop Only nas resoluções | Conferir em notebook/monitor (ex.: `1366×768` e `1920×1080`) que não há barra horizontal nem quebra do menu superior. | Zero overflow horizontal e layout Brasa consistente. | **Não** |
| **HM-09-12** | Validação da jornada ponta-a-ponta | Confirmar entendimento completo da jornada `Cadastro → Parto/Promoção → Vacinação → Transferência → Desmame → Transferência → Consultas`. | Operação compreendida e aprovada pelo Rogério / Proprietário. | **Não** |
