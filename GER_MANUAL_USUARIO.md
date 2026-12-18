# GER — Manual do Usuário Final

**Sistema:** GER — Gestão de Rebanho de Gado  
**Versão:** `1.0.0-rc.1` · **Plataforma:** Exclusivamente **Desktop / Notebook** (`1280×720` a `2560×1440`)

---

## 1. Acesso ao Sistema

1. Abra o endereço oficial do GER no navegador desktop (Chrome ou Edge recomendados).
2. **Solicitar cadastro (novo usuário):** clique em **Solicitar cadastro**, informe nome, e-mail e senha (com confirmação). Não há envio de e-mail de confirmação: a conta nasce como **Pendente** até aprovação do administrador.
3. **Entrar (`/login`):** informe e-mail e senha cadastrados. Caso esqueça sua senha, **procure o administrador do sistema** para redefinição por senha temporária.
4. **Primeiro acesso após redefinição administrativa:** ao entrar com a senha temporária fornecida pelo administrador, você será direcionado automaticamente para **`/redefinir-senha`** para definir sua senha pessoal definitiva.
5. **Sair:** utilize o botão **Sair** no canto superior direito do menu.

> **Importante:** o menu superior e as telas acessíveis dependem exclusivamente do perfil atribuído pelo administrador ao seu usuário.

---

## 2. Navegação Principal

- **Barra superior (pills):** acesso rápido às telas liberadas para o seu perfil (`Início`, `Pastos`, `Raças`, `Vacinas`, `Animais`, `Matrizes`, `Nascimentos`, `Desmames`, `Movimentações`, `Vacinações`, `Consultas`, `Usuários`, `Perfis`).
- **Menu lateral esquerdo (dock):** atalhos compactos com os mesmos módulos autorizados.
- **Painel inicial (`/`):** resumo rápido do rebanho e atalhos para os módulos operacionais.

---

## 3. Cadastros Básicos

### 3.1. Pastos (`/pastos`)
- Cada pasto possui **Nome do pasto** e **Fazenda** (em texto).
- Não é permitido cadastrar dois pastos com o mesmo nome dentro da mesma fazenda; nomes iguais em fazendas diferentes são permitidos.
- Pastos não são excluídos fisicamente: utilize **Inativar** / **Reativar** para preservar todo o histórico do rebanho.

### 3.2. Raças (`/racas`) e Vacinas (`/vacinas`)
- Cadastro simples com bloqueio de duplicidades (ignorando maiúsculas/minúsculas e espaços extras).
- Raças e vacinas utilizadas pelo rebanho nunca são excluídas fisicamente — utilize **Inativar** / **Reativar**.
- Vacinas inativas continuam visíveis no histórico antigo, mas ficam bloqueadas para novas aplicações.

---

## 4. Gestão do Rebanho

### 4.1. Animais (`/animais`)
- Todo animal recebe um **ID interno permanente** (UUID, exibido de forma resumida como `#XXXXXXXX`).
- Cadastro inicial de **gado solteiro** (macho ou fêmea), informando sexo, raça, pasto atual e, se conhecidos, dia/mês de nascimento (`29/02` é aceito quando o ano não é informado).
- **Proteção de integridade:** após o cadastro, apenas **raça**, **dia** e **mês de nascimento** podem ser editados nos dados básicos. Sexo, categoria, pasto, mãe e número de matriz só mudam pelos fluxos próprios (`Nascimentos`, `Desmames`, `Movimentações`).

### 4.2. Matrizes (`/matrizes`)
- Cadastro inicial de matrizes já existentes com **número próprio positivo e único**, raça, pasto e, quando conhecidos, dia/mês de nascimento e **mês/ano** em que virou matriz.
- Machos **nunca** recebem número próprio de matriz.
- O **contador global** é controlado exclusivamente pelo administrador; cadastrar uma matriz com número acima do contador eleva-o automaticamente.

### 4.3. Nascimentos e Bezerro ao Pé (`/nascimentos`)
- Registre o parto informando mãe, data completa do parto e dados da(s) cria(s) (sexo e raça; suporta gêmeos no mesmo parto).
- A cria nasce automaticamente na categoria **Bezerro ao pé**, no mesmo pasto da mãe e com vínculo materno permanente.
- **Promoção automática:** se a mãe for uma **fêmea solteira**, o sistema promove a mãe para **Matriz** e atribui automaticamente o próximo número do contador global na mesma operação. Se já for matriz, mantém seu número.
- **Crias legadas ao pé:** utilize a opção específica para registrar cria já ao pé sem inventar data de parto fictícia.
- O status **`COM BEZERRO AO PÉ`** / **`SEM BEZERRO AO PÉ`** é sempre derivado automaticamente das crias vinculadas.

### 4.4. Desmames (`/desmames`)
- Apenas animais na categoria **Bezerro ao pé** podem ser desmamados.
- Informe a data completa do desmame (não futura e não anterior ao nascimento conhecido).
- Ao confirmar, a cria passa para **Solteiro**, mantendo **ID**, **vínculo materno** e **pasto atual**. A matriz permanece matriz e passa a **`SEM BEZERRO AO PÉ`** somente quando nenhuma cria dependente restar.

### 4.5. Movimentações entre Pastos (`/movimentacoes`)
- Selecione um animal e o pasto de destino (diferente do atual).
- **Regra mãe + cria ao pé:** ao movimentar uma matriz com bezerro(s) ao pé, **todas as crias dependentes acompanham a mãe automaticamente**, gerando registro individual para cada animal sob a mesma operação.
- **Cria ao pé isolada:** não pode ser transferida sozinha — movimente a mãe ou realize o desmame antes.
- O histórico de transferências é imutável e não permite edição direta do pasto.

### 4.6. Histórico de Vacinação (`/vacinacoes`)
- Permite vacinar qualquer animal individualmente (matriz, bezerro ao pé, solteiro, macho ou fêmea) escolhendo vacina **ativa** e data não futura (e não anterior ao nascimento completo conhecido).
- Doses no mesmo dia exigem confirmação explícita para evitar reenvio acidental.
- **Correções rastreáveis:** aplicações nunca são apagadas silenciosamente. Use **Retificar** (para substituir por novo lançamento) ou **Estornar** (para cancelar o efeito mantendo justificativa, operador, data/hora e histórico completo).

---

## 5. Consultas e Rastreabilidade (`/consultas`)

A tela **Consultas** é **100% somente leitura** (não permite alterar nenhum registro):

1. **Indicadores (KPIs):** clique em **Total do Rebanho**, **Matrizes**, **Bezerros ao Pé** ou **Gado Solteiro** para filtrar automaticamente a listagem.
2. **Filtros combinados:** pesquise por **ID parcial**, **número da matriz**, **referência materna**, **categoria**, **sexo**, **fazenda**, **pasto**, **raça** e **status ao pé**, além de escolher a ordenação desejada.
3. **Aba Contagens por pasto e categoria:** apresenta o quantitativo exato sem duplicar animais (uma matriz com cria ao pé conta como **1 Matriz** + **1 Bezerro ao pé** = **2 animais físicos**).
4. **Ficha de rastreabilidade (botão `Rastrear`):**
   - **Linha do tempo:** dividida em duas seções claras:
     - **Eventos cronológicos:** ordenados do **mais recente para o mais antigo**, respeitando datas completas (`DD/MM/AAAA`) e competência mês/ano (`MM/AAAA`, sem inventar dia) e a sequência causal na mesma data (ex.: Vacinação → Transferência → Desmame → Promoção → Parto → Nascimento).
     - **Registros legados sem ano / sem data completa:** exibidos **separadamente**, preservando a data parcial (ex.: `29/02 (sem ano)` ou `10/12 (sem ano)`) sem inferir idade ou posição cronológica falsa.
   - **Mãe & Crias:** navegue facilmente entre mãe e crias usando **Abrir mãe** / **Rastrear** e retorne pelo botão **Voltar para #XXXXXXXX**.
   - **Partos & Desmames**, **Movimentações** e **Vacinações:** histórico completo, incluindo opção **Exibir retificadas** na aba de vacinações.

---

## 6. Boas Práticas de Uso
- Confira sempre o **ID curto (`#XXXXXXXX`)** e o **número da matriz** ao registrar vacinas ou movimentações, pois crias compartilham a referência materna da mãe.
- Use datas reais dos eventos operacionais; nunca preencha datas fictícias para registros antigos.
- Em caso de dúvida ou necessidade de senha/permissão, contate o administrador do GER.
