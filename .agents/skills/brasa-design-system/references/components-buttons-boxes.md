# Modelos de Botões (11) e Tipos de Boxes/Cards (13)

Todos os componentes catalogados no Tendra adaptados para a paleta **Brasa (60% `#EFE8DC` / 30% `#1E4A3D` / 10% `#F07A2E`)** e tipografia **Politicômetro**.

---

## Parte 1 — Os 11 Modelos de Botões

| # | Modelo | Classe / Referência | Formato & Dimensão | Estilo Brasa | Onde Usar |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **CTA Primário Sólido (Pill)** | `.btn.btn--primary` / `.btn--sm` | Pill (`9999px`), `h: 40px` (`32px` sm), ícone `+`/`✓` opcional | Fundo `#F07A2E`, texto `#FFFFFF` (`14px / 700`), hover `#D9681F` | Ação principal do banner (`+ Novo`), submissão de modal/formulário, conversão (`Reservar`, `Aceitar`) |
| **2** | **Botão Estrutural Sólido / Dropdown Pill** | `.pinepill` (ex-`.blackpill`) | Pill (`9999px`), `h: 40px`, chevron `▾` à direita | Fundo `#1E4A3D`, texto `#EFE8DC` (`14px / 700`), hover `#16372D` | Seletor principal dentro de cards (`Projetos ativos ▾`), ações secundárias de forte peso |
| **3** | **Secundário Outline (Pill)** | `.btn` / `.btn.btn--sm` | Pill (`9999px`), `h: 40px` (`30–32px` sm), borda `1px` | Fundo `#FFFFFF` ou transparente, borda `rgba(30,74,61,.2)`, texto `#1E4A3D` (`600`) | `Export`, `CSV`, `Hoje`, `Transformar em fatura`, `Sign out`, `Download` |
| **4** | **Botão Ghost (Texto)** | `.btn--ghost` / `.btn--sm.btn--ghost` | Pill (`9999px`), sem borda em repouso | Texto `#3E6358`, hover fundo `#E6DDD0` + texto `#1E4A3D` | `Cancelar` em modais, `Recusar`, `Reabrir` |
| **5** | **Botão Destrutivo (Danger)** | `.btn.btn--danger` | Pill (`9999px`), `h: 40px` | Fundo `#B84233` (ou outline `#F7DFDC` / texto `#B84233`) | `Reset`, exclusões irreversíveis em Configurações/Dados |
| **6** | **Botão Circular de Ícone** | `.rbtn` / `.rbtn--sm` | Círculo (`42×42px` / `36×36px`), borda sutil + sombra leve | Fundo `#FFFFFF`, ícone `#1E4A3D`; ativo `.is-on`: fundo `#1E4A3D` (ou `#F07A2E` para destaque) com ícone `#FFFFFF`; ponto não-lido `#F07A2E` | Header utilitário, ações de card (`+`, filtro, favoritos), setas `< >` de calendário/timeline |
| **7** | **Botão Ícone Sutil / Flat** | `.ibtn` / `.ibtn--sm` / `.ibtn--flat` | Quadrado arredondado ou círculo (`32×32px` / `38×38px`) | Superfície translúcida `rgba(30,74,61,.07)`, ícone `#1E4A3D` | Menu `⋮` no canto dos `.ptile`, ações em linha de arquivo, bookmark `.ref__mark` |
| **8** | **Chips de Filtro & Status** | `.chip`, `.chip.cap`, `.chip.status` | Pill (`9999px`), `h: 32px`, contador inline opcional (`Todos 9`) | Repouso: fundo `#FFFFFF`, borda `--border-subtle`, texto `#1E4A3D` (`13px / 600`); ativo (`aria-pressed="true"`): fundo `#1E4A3D` + texto `#EFE8DC`; chip de status com ponto verde/abóbora | Barras de filtro de etapa, status, categoria, agenda, disponibilidade no header |
| **9** | **Link-Botão Inline com Seta** | `.linkbtn` | Transparente, sem borda, `h: 18px`, seta `→` opcional | Texto `#1E4A3D` ou `#D9681F` (`13.5–14px / 600`), sublinhado suave no hover | `Ver todos no quadro →`, `Abrir calendário →`, links clicáveis em tabelas |
| **10** | **Toggle Switch** | `.switch` | Trilha pill (`44×24px`) + polegar circular branco | Desligado: `#D4CBBF`; Ligado: `#F07A2E` (`--accent-primary`) | Segurança, Notificações, `Somente salvos`, alternador de tema |
| **11** | **Badge / Pill Flutuante de Aviso** | `.floating-badge` (opcional) | Retangular ou pill fixa no canto inferior direito (`h: 40–44px`) | Usar apenas se o produto exigir CTA persistente; estilizar em `#1E4A3D` com borda `#EFE8DC` ou `#F07A2E` | Avisos de demonstração, suporte rápido ou feedback flutuante |

---

## Parte 2 — Os 13 Tipos de Boxes / Cards

1. **Card Bento Principal (`.card`):**
   * Fundo `#FAF7F2` (ou `#FFFFFF`), `border-radius: 24px`, `padding: 20–24px`, `border: 1px solid rgba(30,74,61,.08)`, `--shadow-card`. Contêiner padrão de painéis, calendários, gráficos, tabelas e formulários.
2. **Tile de Projeto / Registro (`.ptile`):**
   * `border-radius: 18–20px`, sem sombra, fundo suave harmonizado (`--tile-sand`, `--tile-mint`, `--tile-peach`, `--tile-butter`, `--tile-sky`, `--tile-blush`).
   * **Anatomia interna:** Topo (`chip branco de data` + botão `⋮`) → Meio-topo (`título` + ícone favorito opcional) → Meio-base (`etapa` + `%` em `--f-numeros` + badge + barra de progresso) → Rodapé (`pilha de avatares` + pill de prazo em `#1E4A3D` ou `#F07A2E` se urgente).
3. **Card KPI Clicável (`.ikpi`):**
   * Tile arredondado (`18px`) em 4 colunas atuando como filtro + resumo: rótulo eyebrow (`12px`), valor principal grande em `--f-numeros` (`36px / 800 / tabular-nums`) e legenda de contagem em `--f-body`.
4. **Card de Marca / Âncora Escura (Brasa Hero Card):**
   * Fundo sólido **Verde Pinho (`#1E4A3D`)**, `border-radius: 24px`, ícone central em **Abóbora Viva (`#F07A2E`)**, wordmark em `--f-display` (`#EFE8DC`) e subtítulo em `12px` uppercase.
5. **Card de Orçamento / Ação (Estimates):**
   * Card interno aninhado (`#FFFFFF` sobre `.card` `#FAF7F2`, borda `1px`, `border-radius: 16px`) com avatar, título, código em `--f-mono`, pill de status com ponto colorido, valor grande em `--f-numeros`, data e ações no rodapé (`Ghost` + `Primary`/`Outline`).
6. **Card de Biblioteca / Referência (`.ref`):**
   * Grid 3 colunas, `border-radius: 18px`, thumbnail de foto ou swatch no topo com botão bookmark (`.ibtn--sm`) flutuante no canto, título, tags `.chip` compactas e vínculo inferior.
7. **Card de Tópico de Ajuda (`.htopic.card`):**
   * Grid 4 colunas clicável com ícone em `#1E4A3D`, título, descrição curta e badge de contagem.
8. **Box Acordeão FAQ (`.faq__q`):**
   * Pilha vertical de linhas expansíveis (`border-radius: 16px`, fundo `#FAF7F2`, borda sutil) com tag de tópico, pergunta em `600/700`, chevron animado e resposta em `15px / 1.5`.
9. **Box Dropzone de Upload (`.fdrop__zone`):**
   * Contêiner com `border: 2px dashed rgba(30,74,61,.28)`, `border-radius: 20px`, fundo `#F3ECDF`, ícone central `#1E4A3D`, instrução e formatos permitidos em `--f-mono`; no estado drag-over destaca borda e fundo suave em `#F07A2E` / `#FCE5D5`.
10. **Box de Mapa Interativo + Pins:**
    * Canvas estilizado em tons Areia/Pinho (`border-radius: 20px`), pins circulares em `#1E4A3D` e pin selecionado em `#F07A2E` com etiqueta flutuante escura (`#1E4A3D` + texto `#EFE8DC`), pareado com card lateral de detalhes.
11. **Box de Preset Visual (`.preset`):**
    * Opção selecionável (`border-radius: 16px`) com mini-preview de cores/tema e borda ativa `2px solid #F07A2E`.
12. **Dialogs Modais & Gaveta Slide-Over (`<dialog>`):**
    * *Modal Central:* `border-radius: 24px`, fundo `#FAF7F2`, cabeçalho com título + subtítulo + botão `×`, campos suaves e rodapé `Cancelar` (ghost) + CTA `#F07A2E`.
    * *Modal de Atalhos:* Lista de ações à esquerda + badges `.kbd` à direita em `--f-mono`.
    * *Drawer Lateral Direito:* Altura total (`100%`), fundo `#FAF7F2`, hero no topo, stepper horizontal de 5 etapas, checklist, medidor financeiro, grid de metadados e barra fixa inferior.
13. **Box de Linha em Destaque (`Inbox` ativo) & Controles de Formulário:**
    * *Linha Ativa:* Bloco pill arredondado (`16px`) em `#1E4A3D` com texto `#EFE8DC` e indicador não-lido `#F07A2E`, contrastando com as linhas separadas por divisor abaixo.
    * *Inputs & Keycaps:* Poços arredondados/pill em `#E6DDD0`, texto `#1E4A3D`, foco em anel duplo `#F07A2E` (`--accent-ring`); atalhos `.kbd` com borda `1px` e fonte `--f-mono`.
