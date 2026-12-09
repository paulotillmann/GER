# Layouts de Telas e Tipos de Menu (Arquitetura Tendra)

Baseado no levantamento completo das **35 rotas/visões** (28 rotas canônicas + 6 aliases de seção + 1 rota dinâmica de drawer lateral) de `https://demo.codeandchill.store/tendra/home` nos viewports desktop (`1440×900`) e mobile (`≤659px`).

---

## 1. Shell Global da Aplicação

* **Desktop (`>659px`):**
  * **Header Superior (`<header>`, altura `~68px`):**
    * Esquerda: 2 botões circulares de popover rápido (`Filtro global`, `Agenda do dia`).
    * Centro: Navbar principal em pills independentes (`Home`, `Projects`, `Invoices`, `Settings`).
    * Direita: Cluster de ícones circulares (`Messages` com ponto `#F07A2E`, `Notifications` com ponto `#F07A2E`, `Search ⌘K`, alternador de tema e `Account` avatar dropdown).
  * **Dock Vertical Esquerdo (`<nav aria-label="Tools">`):** Cápsula vertical flutuante em **Verde Pinho (`#1E4A3D`)** (`border-radius: 9999px`) com 7 ícones circulares (`Home`, `Messages`, `Calendar`, `Files`, `Saved`, `Sites`, `Favourites`); item ativo destacado em círculo **Abóbora Viva (`#F07A2E`)**.
  * **Rodapé (`<footer>`):** Ausente. A navegação vive inteiramente no header, dock e sub-tabs.
* **Mobile (`≤659px`):**
  * Header compacto com acionador de gaveta `All pages` (lista completa das seções e sub-rotas).
  * Barra inferior fixa de **5 abas** (`Home`, `Projects`, `Invoices`, `Messages`, `More`).

---

## 2. Os 7 Tipos de Menu Catalogados

1. **Navbar Superior em Pills Flutuantes (`<nav aria-label="Main">`):** 4 pills horizontais independentes (`height: 44px`, ícone + label). Ativa em `#1E4A3D` com texto `#EFE8DC`; inativas em `#FFFFFF` com texto `#1E4A3D` e sombra suave.
2. **Dock Vertical Flutuante de Ícones (`<nav aria-label="Tools">`):** Exclusivo desktop, cápsula `#1E4A3D` à esquerda com 7 atalhos de ferramentas e ponto de não lido `#F07A2E`.
3. **Sub-Tabs de Seção com Sublinhado (`<nav aria-label="Sections">`):** Faixa horizontal com linha inferior `1px` (`--border-subtle`); aba ativa em negrito `#1E4A3D` com barra inferior de `2px` e badge de contagem opcional (`Board 8`, `Estimates 2`, `Plants 8`, `Visits 4`).
4. **Menus Popover Ancorados no Header:** Cards flutuantes (`border-radius: 20–24px`, `--shadow-popover`) para:
   * *Filtro global* (lista radio com contadores + legenda).
   * *Mini-agenda do dia* (`TODAY`, `TOMORROW`, próximos dias + rodapé com link `→` e CTA compacto).
   * *Notificações* (cabeçalho com `Mark all read`, itens com ícone + ponto `#F07A2E`, rodapé com link `→`).
   * *Menu de conta* (atalhos de perfil, seletor inline de tema `Light / Dark / System`, `New...`, `Keyboard shortcuts`, `Help`, `Sign out`).
5. **Paleta de Comandos / Busca Global (`<dialog aria-label="Search">`, `⌘K` ou `/`):** Modal centralizado com campo de busca + badge `esc`, `<listbox>` agrupada por domínio (`REGISTROS`, `PESSOAS`, `IR PARA`, `CRIAR`) e rodapé com dicas de teclado (`↑↓ mover · ↵ abrir`).
6. **Navegação Mobile (`≤659px`):** Drawer completo `All pages` + tabbar inferior fixa de 5 slots.
7. **Menus de Filtro em Linha (Chips & Segmented Controls):** Fileira horizontal de chips selecionáveis (`aria-pressed="true"`) combinada com campo de busca, `<select>` de escopo ou seletor de mês (`< Dez >`).

---

## 3. Catálogo de Arquétipos de Layout de Tela (11 Seções / 35 Rotas)

### A. Dashboard Bento (`Home` — `/home`)
* **Cabeçalho de Banner:** Eyebrow de data (`12px` uppercase ou metadata), `<h1>`, linha resumo com métricas tabulares (`--f-numeros`), cluster de ações à direita (chip de status + botão outline `Export` + CTA principal `#F07A2E`).
* **Linha 1 — Painel Full-Width (`.card`):** Cabeçalho com pill dropdown `#1E4A3D`, contador, 3 botões circulares de ação (`+`, filtro, favoritos); grid `3×2` de 6 tiles coloridos (`.ptile`); link inferior com seta `→`.
* **Linha 2 — Grid Assimétrico 2 Colunas (~40% / 60%):**
  * Esquerda: Card de Perfil (avatar circular com anel `#F07A2E`, 4 botões circulares de contato, seletor mensal `< Dez >`, badges de resumo e gráfico de barras verticais `M–S`).
  * Direita: Mini-calendário mensal (grid `7` colunas de tiles quadrados codificados por cor + legenda de 5 pontos).
* **Linha 3 — Grid Simétrico 2 Colunas (50% / 50%):**
  * Esquerda: Card `Inbox` (badge numérico + botão compor + lista de mensagens com 1º item não lido destacado em bloco sólido `#1E4A3D`).
  * Direita: Card `Informações Detalhadas` (lista de 5 linhas selecionáveis com ícone circular à esquerda e indicador radio à direita).

### B. Gestão de Projetos (`Projects` — `Board`, `List`, `Timeline` + `Drawer`)
* **Banner + Sub-tabs (`Board`, `List`, `Timeline`).**
* **Board (Kanban 5 Colunas):** Colunas suaves arredondadas (`Survey`, `Concept`, `Planting plan`, `Build`, `Handover`) com título, contador e pilha vertical de `.ptile`.
* **Slide-Over Detail Drawer (ex.: `/projects/board/:id`):** Gaveta lateral direita em altura total (`<dialog>`) com imagem hero, título/cliente/prazo, `%` + passos restantes, stepper horizontal de 5 etapas, checklist interativo, medidor financeiro (`Faturado` vs `Orçamento`), lista de pessoas, grid de atributos do local, notas e barra de ações fixa no rodapé.
* **List (Tabela Filtrável):** Card único com barra superior (chips de etapa à esquerda; busca + botão `CSV` à direita) e tabela ordenável de 7 colunas com barra de progresso, pilha de avatares e menu `⋮`.
* **Timeline (Gantt 2 Painéis):** Cabeçalho com período, controles `< Today >`, legenda de 5 cores e grade Gantt (coluna fixa de projetos à esquerda; grade semanal com marcador vertical de hoje e barras pill posicionadas por data).

### C. Financeiro (`Invoices` — `Invoices`, `Estimates`, `Expenses`)
* **Invoices:** Grid superior de 4 KPIs clicáveis (`.ikpi`) → Card de gráfico comparativo mensal (`Entrada` vs `Saída`) → Card de tabela com chips de status, busca e seletor de mês.
* **Estimates:** Chips de status + grid de 3 colunas de cards de orçamento (avatar, título, ID mono, status pill, valor em `--f-numeros`, data e ações contextuais no rodapé).
* **Expenses:** Pilha vertical com card de distribuição por categoria no topo + filtros e tabela de lançamentos embaixo.

### D. Mensagens (`Messages` — Split 2 Painéis)
* Container dividido: coluna esquerda com abas de pasta (`Inbox`, `Pinned`, `Archive`), busca e lista rolável de threads (avatar, subtítulo, prévia, horário, ponto `#F07A2E`); coluna direita com a conversa ativa ou estado vazio com CTA.

### E. Calendário (`Calendar` — `Month`, `Agenda`)
* **Month:** Card full-width com cabeçalho mensal, controles `< Today >` e grade 7 colunas com pills de agendamento coloridos por tipo.
* **Agenda:** Chips de tipo de evento + lista cronológica agrupada por dia (`Hoje`, próximos dias).

### F. Arquivos (`Files` — Split Storage + Dropzone + Lista)
* Topo assimétrico 2 colunas: card de armazenamento (barra de progresso + detalhamento por tipo) à esquerda + zona tracejada drag-and-drop (`.fdrop__zone`) à direita.
* Base: card com chips de tipo, `<select>` de escopo, busca e linhas de arquivo com botões `.ibtn--sm`.

### G. Biblioteca / Salvos (`Saved` — 3 Sub-tabs + Grid 3 Colunas)
* Sub-tabs com contadores → barra de chips multi-tag + switch `Somente salvos` → grid de 3 colunas de cards de referência (`.ref`) com mídia/swatch, botão bookmark no canto, título, tags e vínculo.

### H. Locais / Mapa (`Sites` — `Map`, `Visits`)
* **Map:** Split mapa estilizado à esquerda (pins clicáveis com tooltip escuro `#1E4A3D` no pin ativo) + card de detalhes e lista à direita.
* **Visits:** Chips temporais (`Próximas` / `Concluídas`) + lista vertical de visitas com data/hora, endereço e botão `.btn--sm`.

### I. Favoritos (`Favourites` — `People`, `Projects`, `Threads`)
* Sub-tabs com contadores → grade superior de itens favoritados com ação direta e coração ativo `#F07A2E` + seção inferior de itens sugeridos com alternador outline.

### J. Configurações (`Settings` — `Profile`, `Security`, `Notifications`, `Appearance`, `Data`)
* **Profile:** Card/grid 2 colunas de formulário com inputs pill/suaves e CTA salvar.
* **Security:** 2 cards lado a lado — esquerda com switches de proteção + lista de dispositivos conectados (`Sign out`); direita com formulário de troca de senha e botão full-width.
* **Notifications:** Card com linhas de preferência em switch.
* **Appearance:** Seletor de modo (`Light`, `Dark`, `System`) + cards visuais de presets de paleta (`.preset`).
* **Data:** Linhas de ação para exportação (`Download` outline) e ação destrutiva (`Reset` `.btn--danger`).

### K. Ajuda (`Help` — `Guides`, `Contact us`)
* **Guides:** Grid 4 colunas de cards de tópico (`.htopic.card`) + barra de busca + pilha de acordeões FAQ (`.faq__q`).
* **Contact us:** Card único de formulário (`Topic` select, `Subject`, `Message` textarea e botão enviar).
