# GER — SPEC-08 — Auditoria Final Pós-Limpeza e Roteiro de Homologação Manual

**Data/Hora da Auditoria (`READ-ONLY`):** 16/12/2026 (`02:51 UTC`)  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, status `ACTIVE_HEALTHY`)  
**Relatório da Limpeza Executada:** [`GER_SPEC_08_CLEANUP_REPORT.md`](./GER_SPEC_08_CLEANUP_REPORT.md) · [`cleanup_manifest_spec08_executed.json`](./cleanup_manifest_spec08_executed.json)

---

## 1. Auditoria Final `READ-ONLY` Pós-Limpeza (`0` Resíduos · `100%` Preservado)

### 1.1. Verificação de Zero Resíduos e Órfãos
Consulta direta `READ-ONLY` contra todos os UUIDs do [`cleanup_manifest_spec08.json`](file:///C:/Users/Dell/.gemini/antigravity/brain/a343f566-9962-4ab5-9c22-53e34d35f7c7/scratch/cleanup_manifest_spec08.json) retornou **`0` remanescentes** em `public.aplicacoes_vacina`, `public.movimentacoes`, `public.animais`, `public.pastos`, `public.racas`, `public.vacinas`, `public.auditoria_acesso`, `public.usuarios`, `public.perfis`, `public.perfil_telas`, `auth.users`, `auth.identities`, `auth.sessions` e `auth.refresh_tokens`.

### 1.2. Comprovação Integral de Conteúdo da Linha de Base Oficial
1. **Usuários Oficiais (`3/3` em `public.usuarios` e `auth.users`):**
   - `b9f45f53-a959-4f3e-ab61-46d7e4f53576` — `Paulo Tillmann` (`paulogtillmann@gmail.com`) · `ATIVO` · perfil `Administrador` · `trocar_senha_obrigatorio = false`
   - `b222eae2-d1e0-49bc-ab07-5fc22c126201` — `Rogerio` (`rogerio@gmail.com`) · `BLOQUEADO` · perfil `Administrador` · `trocar_senha_obrigatorio = false`
   - `897e492d-b9c6-4ad1-8042-3080a677049f` — `Kelly Tillmann` (`kelly@email.com`) · `PENDENTE` · `perfil_id = null`
2. **Perfil Protegido (`1`):** `05370437-e16b-4701-9b33-0b363bcdaa7f` (`Administrador`, `is_admin = true`, `protegido = true`).
3. **Cadastros Básicos (`3` pastos · `2` raças · `1` vacina):**
   - Pastos: `PASTO NELORES VACAS` (`FAZENDA BOA VISTA`, `9dc9f008-...`), `PASTO FAZ. ESPERANÇA` (`FAZENDA ESPERANÇA`, `568af89a-...`), `PASTO FAZ. ARAGUARI` (`FAZENDA ARAGUARI`, `0ab6df2e-...`).
   - Raças: `ANGUS` (`107b5d7d-...`), `NELORE` (`67d2fe01-...`).
   - Vacina: `FEBRE AFTOSE AMARELA` (`e3520e1e-0300-4cbd-8507-611e84f53cb9`, `ativo = true`).
4. **Animais Oficiais (`6/6`) e Distribuição por Fazenda:**
   - **Fazenda Boa Vista (`3`):**
     - `#46472CDF` (`46472cdf-6cff-4fb5-893a-6fde3bfa00ee`): `MATRIZ` nº `966`, Fêmea, `NELORE`, nasc. `29/02`, matriz desde `12/2026`.
     - `#7616C0E7` (`7616c0e7-bfc5-4398-9f7c-f8688a53f3e0`): `SOLTEIRO` (desmamada), Fêmea, `NELORE`, nasc. `14/12`, `mae_id = 46472cdf-...`.
     - `#0A3391E0` (`0a3391e0-5e3f-4433-9b80-0908bc98e5a2`): `SOLTEIRO`, Macho, `NELORE`, nasc. `30/11`, `mae_id = 46472cdf-...`.
   - **Fazenda Esperança (`2`):**
     - `#D0038D1E` (`d0038d1e-afc5-4cb7-afc5-3f4d1090e3b4`): `MATRIZ` nº `965`, Fêmea, `ANGUS`, nasc. `10/12`, matriz desde `05/2000`.
     - `#1AB4A02D` (`1ab4a02d-ef07-45ab-8982-ffe364f85cf4`): `BEZERRO_AO_PE`, Fêmea, `ANGUS`, nasc. `15/12`, `mae_id = d0038d1e-...`.
   - **Fazenda Araguari (`1`):**
     - `#94009FFE` (`94009ffe-3917-4add-993f-23c414965e33`): `SOLTEIRO`, Macho, `ANGUS`, nasc. `12/12`.
5. **Histórico Reprodutivo, Desmame e Movimentações:**
   - `2` partos (`#7992068A`, `#073732D1`) + `2` `crias_parto`;
   - `1` desmame oficial (`09ff44db-69f9-4c6f-b1da-e4856dac4a1d`, `#7616C0E7`, `2026-12-15`);
   - `2` operações / `3` registros em `public.movimentacoes` (`#83F18199` Matriz `965` + `#1AB4A02D`; `#5A05603C` `#94009FFE`);
   - `0` aplicações em `public.aplicacoes_vacina`.
6. **Auditoria (`31/31`) e Contador Global (`966`):**
   - Todos os `31` IDs oficiais (`6400e40f-...` até `f86fda2b-...`, último evento `2026-12-15 22:17:40.865429+00`) integralmente preservados, com `0` eventos extras.
   - `public.contador_matriz`: `chave = 'GLOBAL'`, `ultimo_numero = 966` (`updated_at = 2026-12-14T21:24:04.650976+00:00`, próximo `967`).

### 1.3. Integridade Estrutural, Segurança, Migrations e Advisors Pós-Limpeza
- **Migrations (`list_migrations`):** **`13/13`** sincronizadas (`20261211205229` .. `20261215223454`).
- **RLS (`pg_class`):** `relrowsecurity = true` em todas as `15` tabelas do schema `public`.
- **Políticas & RPCs SPEC-08:** `aplicacoes_vacina_select_authorized`, `animais_select_authorized` (política única incluindo `VACINACOES`), tela `VACINACOES` (`/vacinacoes`, `implementada = true`), `private.registrar_aplicacao_vacina`, `private.corrigir_aplicacao_vacina` e `public.ger_*_vacinacoes` verificadas íntegras no catálogo `pg_policies`/`pg_proc`.
- **Security Advisors (`get_advisors security`):** **`0` alertas nos objetos GER**; apenas os `3` `WARN` pré-existentes de plataforma/plano (`public.rls_auto_enable()` ×2 + `auth_leaked_password_protection`).
- **Performance Advisors (`get_advisors performance`):** **`0`** `unindexed_foreign_keys`, **`0`** `multiple_permissive_policies`, **`0`** `auth_rls_initplan` (`2` `INFO unused_index` pré-existentes sem impacto).

---

## 2. Checklist Numerado de Homologação Manual da SPEC-08 (Proprietário)

> **Pré-condição atendida:** banco reconduzido exatamente à linha de base oficial (`3` usuários, `3` pastos, `2` raças, `1` vacina `FEBRE AFTOSE AMARELA`, `6` animais, `0` aplicações, `contador_matriz = 966`).  
> **Nota normativa sobre aplicação coletiva:** conforme [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) (`GER_SPEC_08_Historico_Vacinacao.md`), o registro coletivo/em lote **não faz parte do escopo da SPEC-08** (que exige seleção individual inequívoca por ID e referência materna, além de excluir alertas, agenda e aplicação em massa); portanto consta abaixo apenas como item **`N/A`** documentado para clareza.

| ID | Objetivo | Pré-condições | Passo a passo | Resultado esperado | Evidência necessária | Altera registros oficiais? |
|---|---|---|---|---|---|---|
| **HM-08-01** | Validar entrada `SPEC-08`, menu e histórico inicial limpo | Usuário oficial `Paulo Tillmann` autenticado no navegador | 1. Acessar `/`. 2. Conferir badge da fase e menu superior. 3. Clicar no card **Histórico de Vacinação** (`/vacinacoes`). | Fase **`SPEC-08`**, `10` opções no menu em linha única sem corte, `6` cards de rebanho e `/vacinacoes` exibindo os `6` animais oficiais com `0` aplicações ativas. | Confirmação visual nas abas e contagem de `4` KPIs zerados (exceto `1` vacina no catálogo). | **Não** |
| **HM-08-02** | Validar registro individual separado de mãe e cria (`T08.01`) | `HM-08-01` concluído; vacina ativa `FEBRE AFTOSE AMARELA` | 1. Na aba **Animais do rebanho**, clicar em **Vacinar** na **Matriz `965`** (`#D0038D1E`), selecionar `FEBRE AFTOSE AMARELA`, informar a data de hoje e confirmar. 2. Clicar em **Vacinar** na cria ao pé **`#1AB4A02D`** (`Mãe: Matriz nº 965`) e registrar aplicação separada na data de hoje. 3. Recarregar a página (`F5`). | Mãe e cria recebem registros individuais distintos sem confusão de referência materna; contagem sobe para `2` aplicações ativas e `2` animais vacinados após `F5`. | Captura ou confirmação dos dois registros distintos em **Histórico de aplicações** após recarregamento. | **Sim** *(grava 2 aplicações oficiais em `aplicacoes_vacina` + 2 eventos `REGISTRO_VACINACAO`)* |
| **HM-08-N/A** | Registro de aplicação coletiva / em lote | N/A | N/A — não previsto no escopo da SPEC-08. | **`N/A (Fora do escopo oficial da SPEC-08)`**: especificação oficial exige seleção individual por animal (`RN01`/`RN02`) e exclui lote/massa. | N/A | **Não** |
| **HM-08-03** | Validar prevenção de duplicidade acidental e confirmação consciente (`T08.04`) | `Matriz 965` já possui dose ativa de `FEBRE AFTOSE AMARELA` na data de hoje | 1. Clicar em **Vacinar** na `Matriz 965` com a mesma vacina e mesma data. 2. Tentar salvar sem marcar confirmação. 3. Confirmar comportamento; opcionalmente marcar a caixa explícita apenas se desejar registrar 2ª dose real no mesmo dia. | Sistema bloqueia o envio automático, exibe o alerta **`Duplicidade aparente na mesma data detectada`** e exige marcação explícita para prosseguir (se não confirmar, não grava). | Confirmação do bloqueio e exibição do aviso na tela. | **Não** *(se cancelar após alerta)* / **Sim** *(se confirmar 2ª dose real)* |
| **HM-08-04** | Validar bloqueio de data futura e anterior ao nascimento (`T08.03`) | Cria `#1AB4A02D` nascida em `15/12/2026` | 1. Abrir modal **Vacinar** em qualquer animal e verificar calendário para datas posteriores a hoje. 2. Na cria `#1AB4A02D`, informar data anterior a `15/12/2026` (ex.: `14/12/2026`) e tentar salvar. | Calendário limita `max` à data atual e o backend bloqueia data futura ou anterior ao parto conhecido (`15/12/2026`) com mensagem clara. | Confirmação da rejeição sem criação de registro. | **Não** |
| **HM-08-05** | Validar retificação rastreável com substituição | Existir aplicação ativa de teste em `HM-08-02` (ex.: na cria `#1AB4A02D`) | 1. Localizar a aplicação ativa na aba **Histórico de aplicações** e clicar em **Corrigir**. 2. Escolher retificação com substituição, tentar motivo `< 5` chars e depois informar motivo válido (`>= 5` chars) alterando ou confirmando a data/vacina. 3. Recarregar (`F5`). | Tentativa sem motivo válido é bloqueada; com motivo válido, registro original passa para **`Retificada`** com link para substituto e novo registro **`Ativa`** aparece sem exclusão física. | Confirmação do status **`Retificada`** e do registro substituto após `F5`. | **Sim** *(atualiza status para `RETIFICADA`, cria substituta e grava `CORRECAO_VACINACAO`)* |
| **HM-08-06** | Validar estorno rastreável sem substituição (`append-only`) | Existir uma aplicação `Ativa` selecionada para estorno (opcional, caso deseje manter histórico limpo após teste) | 1. Clicar em **Corrigir** na aplicação ativa. 2. Selecionar opção de **estorno / invalidar registro** (sem substituição) e informar motivo obrigatório. 3. Conferir opção **Exibir retificações** no drawer/tabela. | O registro não desaparece fisicamente do banco: permanece auditável como **`Retificada`** e deixa de somar no KPI de aplicações ativas. | Confirmação visual do registro marcado como `Retificada` ao habilitar filtro de retificadas. | **Sim** *(marca aplicação como `RETIFICADA` + evento `CORRECAO_VACINACAO`)* |
| **HM-08-07** | Validar filtros, pesquisas e drawer cronológico individual | Aplicações registradas em `HM-08-02`..`06` | 1. Abrir drawer **Histórico** da `Matriz 965` e de `#1AB4A02D`. 2. Testar busca por `#XXXXXXXX` / número de matriz e filtros por vacina, categoria e status (`Ativas` / `Todas` / `Retificadas`). | Linha do tempo cronológica fiel por animal, **sem agenda, alertas ou previsão de próximas doses**, e filtros respondem corretamente sem N+1 ou corte visual. | Confirmação visual do drawer cronológico e dos filtros. | **Não** |
| **HM-08-08** | Validar preservação de vacina inativada no histórico (`T08.06`) | Opcional: existência de vacina secundária de teste (ou inativação temporária com reativação imediata em `/vacinas`) | 1. Se desejar validar manualmente sem criar vacina permanente: inativar temporariamente em `/vacinas`, abrir `/vacinacoes` e conferir histórico + bloqueio de nova seleção, e **reativar imediatamente** em seguida em `/vacinas`. | Aplicações históricas continuam exibindo o nome da vacina com selo **`Inativa`** (`ON DELETE RESTRICT`), mas vacina inativa não é aceita em nova aplicação. | Confirmação visual do nome preservado no histórico e reativação concluída em `/vacinas`. | **Sim** *(se inativar/reativar em `/vacinas`, gera eventos temporários de inativação/reativação na auditoria)* |
| **HM-08-09** | Validar permissões de acesso na governança de perfis (`T08.05`) | Usuário `Paulo Tillmann` com acesso a `/perfis` e `/usuarios` | 1. Acessar `/perfis` e conferir a tela **`Vacinações` (`/vacinacoes`)** disponível na matriz de permissões para perfis operacionais (sem alterar o status dos usuários oficiais `Rogerio` e `Kelly Tillmann`). *(Bloqueios HTTP/RLS/API de `anon`, `PENDENTE`, `BLOQUEADO`, troca obrigatória e operador sem tela estão comprovados em `SEC-08-01`..`05`).* | Tela `Vacinações` listada como módulo independente configurável nos perfis personalizados; perfil protegido `Administrador` intacto. | Confirmação visual da opção `Vacinações` em `/perfis`. | **Não** *(sem criar perfil ou alterar usuários oficiais)* |
| **HM-08-10** | Validar auditoria de vacinação em `/usuarios` e persistência | Operações de `HM-08-02` / `HM-08-05` concluídas | 1. Acessar `/usuarios`, abrir o detalhe do usuário `Paulo Tillmann` → **Auditoria de Acesso**. 2. Conferir ordem cronológica e textos formatados. | Exibição dos eventos **`REGISTRO_VACINACAO`** e **`CORRECAO_VACINACAO`** com identificação de animal, vacina, data e motivo da correção, mantidos após recarregamento. | Confirmação visual dos eventos em `/usuarios`. | **Não** |
| **HM-08-11** | Validar preservação das SPECs 00–07 e contador `966` | Após concluir os testes da SPEC-08 | 1. Conferir `/matrizes` (`contador_matriz = 966`, matrizes `965` e `966`), `/movimentacoes` (`#83F18199` e `#5A05603C`), `/desmames` (`#7616C0E7` desmamada) e `/animais` (`6` animais). | Zero regressões nas telas anteriores; UUIDs, pastos atuais, vínculos maternos e **`contador_matriz = 966`** integralmente preservados. | Confirmação visual nas telas anteriores e contador `966`. | **Não** |

---

## 3. Parecer Final da Etapa

- **SPEC-07:** **HOMOLOGADA PELO PROPRIETÁRIO E FORMALMENTE ENCERRADA.**
- **SPEC-08:** **IMPLEMENTADA E TESTADA — LIMPEZA CIRÚRGICA CONCLUÍDA — AGUARDANDO HOMOLOGAÇÃO MANUAL DO PROPRIETÁRIO.**
- **DADOS OFICIAIS:** **INTEGRALMENTE PRESERVADOS.**
- **MASSA TEMPORÁRIA DA SPEC-08:** **ZERO RESÍDUOS.**
- **SPEC-09 E POSTERIORES:** **NÃO AUTORIZADAS.**
