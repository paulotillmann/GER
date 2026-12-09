# Paleta de Cores Brasa (Regra 60 / 30 / 10)

Origem: Modelo 2 (**Brasa** — `brasa.glamping/cabanas`) capturado do vídeo de referência, aplicado sobre a arquitetura de interface do **Tendra**.

## 1. Cores Oficiais da Paleta Brasa

| Proporção | Papel | Nome | HEX | RGB | CMYK | Token CSS |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **60%** | Principal | **Areia Fina** | `#EFE8DC` | `239, 232, 220` | `0, 3, 8, 6` | `--brasa-areia-fina` |
| **30%** | Secundária | **Verde Pinho** | `#1E4A3D` | `30, 74, 61` | `59, 0, 18, 71` | `--brasa-verde-pinho` |
| **10%** | Destaque / Impacto | **Abóbora Viva** | `#F07A2E` | `240, 122, 46` | `0, 49, 82, 6` | `--brasa-abobora-viva` |

## 2. Posicionamento Original no Layout de Referência (Brasa)

* **60% — Areia Fina (`#EFE8DC`):** Fundo global do viewport desktop e mobile, superfície dos cards claros (`ROTEIRO DA CABANA`, `OCUPAÇÃO DA SEMANA`, `HÓSPEDES NA SERRA`), campos de formulário e texto claro sobre blocos escuros.
* **30% — Verde Pinho (`#1E4A3D`):** Card de marca (`brasa`), blocos estruturais e ocupados (`Ter` a `Sex`), tipografia principal, títulos, ícones estruturais e contornos de suporte.
* **10% — Abóbora Viva (`#F07A2E`):** Botão CTA principal (`Reservar`), ícone da marca sobre o bloco verde, marcador de evento prioritário (`19:00`), selos de urgência (`Última!`) e célula/barra de destaque (`Sáb`).

## 3. Mapeamento da Paleta Brasa sobre a Estrutura do Tendra

Para preservar a leveza orgânica do Tendra substituindo o preto puro e tons genéricos pela identidade Brasa:

| Camada do Tendra | Cor Original Tendra | Cor Brasa Aplicada | Proporção |
| :--- | :--- | :--- | :--- |
| Fundo da página (`body`) | Sage pálido | `#EFE8DC` (`--surface-canvas`) | 60% |
| Cards bento principais (`.card`) | `#FFFFFF` | `#FAF7F2` (`--surface-card`) ou `#FFFFFF` com sombra esverdeada suave | 60% |
| Campos de input / poços sutis | Cinza claro | `#E6DDD0` (`--surface-subtle`) | 60% |
| Dock vertical esquerdo (`Tools`) | Preto sólido | `#1E4A3D` (`--brasa-verde-pinho`) | 30% |
| Pill ativa da navbar superior (`Main`) | Preto sólido + texto branco | `#1E4A3D` + texto `#EFE8DC` | 30% |
| Sub-tab ativa (`Sections`) | Sublinhado preto `2px` | Texto `#1E4A3D` + sublinhado `#1E4A3D` (ou `#F07A2E` em foco) | 30% |
| Tipografia principal & títulos | Preto / carvão | `#1E4A3D` (`--ink-primary`) / `#3E6358` (`--ink-secondary`) | 30% |
| Linha destacada de Inbox / Dropdown escuro | Preto sólido | `#1E4A3D` com texto `#EFE8DC` e ponto de não lido `#F07A2E` | 30% + 10% |
| Botão CTA principal (`.btn--primary`) | Preto sólido | `#F07A2E` (`--accent-primary`) com texto `#FFFFFF` bold (`hover: #D9681F`) | 10% |
| Botão secundário sólido estrutural | Preto sólido | `#1E4A3D` (`--brasa-verde-pinho`) com texto `#EFE8DC` | 30% |
| Item ativo no dock esquerdo | Círculo âmbar | Círculo `#F07A2E` com ícone `#FFFFFF` | 10% |
| Pontos de notificação / badges urgentes | Ponto laranja | `#F07A2E` (`--accent-primary`) | 10% |
| Switches ligados (`.switch`) e anel de foco | Âmbar / laranja | `#F07A2E` + anel `rgba(240, 122, 46, 0.28)` | 10% |

## 4. Tons Derivados Harmonizados para Tiles Multi-Status (`.ptile` / `.ikpi`)

Quando uma tela exigir diferenciação categórica (como os cards de projeto ou os 4 KPIs de faturamento), use apenas versões dessaturadas e aquecidas que respeitem a base Areia Fina (`#EFE8DC`):

* **Areia Quente (`--tile-sand`):** `#F3ECDF` (padrão / rascunho)
* **Menta Pinho (`--tile-mint`):** `#DCEBE4` (concluído / pago / ativo)
* **Pêssego Brasa (`--tile-peach`):** `#FBE6D8` (em destaque / vencimento próximo)
* **Manteiga Quente (`--tile-butter`):** `#F6ECD2` (em planejamento / aguardando)
* **Névoa Verde-Água (`--tile-sky`):** `#DFEAEB` (estudo / visita / pesquisa)
* **Terracota Suave (`--tile-blush`):** `#F4E0DA` (atrasado / atenção — texto `#B84233`)

## 5. Regras de Contraste e Disciplina Visual

1. **Nunca use `#F07A2E` como fundo de página ou de cards grandes** — mantenha-o estritamente em ≤10% da área visível.
2. **Contraste de leitura:**
   * `#1E4A3D` sobre `#EFE8DC` → contraste elevado (~8.5:1, AAA).
   * `#EFE8DC` ou `#FFFFFF` sobre `#1E4A3D` → contraste elevado (~8.5:1 / ~9.9:1, AAA).
   * `#FFFFFF` bold (`≥14px`) sobre `#F07A2E` → usado em CTAs e badges de impacto.
3. **Bordas e sombras:** Prefira bordas sutis derivadas do Verde Pinho (`rgba(30, 74, 61, 0.12)`) em vez de cinza frio puro (`#e5e7eb`), garantindo coesão orgânica com Areia Fina.
