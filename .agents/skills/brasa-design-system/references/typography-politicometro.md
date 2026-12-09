# Sistema Tipográfico (Referência Politicômetro)

Extraído diretamente dos estilos servidos e DOM renderizado de `https://www.politicometro.org/br`.

## 1. Arquitetura Funcional de 4 Papéis (Sem Serifa + Monospace)

O Politicômetro utiliza uma divisão tipográfica **orientada a números** com 4 variáveis CSS globais (`--f-display`, `--f-body`, `--f-numeros`, `--f-mono`) e nenhum uso de serifa:

| Variável CSS | Nome Declarado no Site | Pesos | Papel na Interface |
| :--- | :--- | :--- | :--- |
| `--f-display` | `fonteDisplay` (variable) | `600–800` | Wordmark da marca, títulos de destaque e chamadas de impacto (`-0.02em`) |
| `--f-body` | `fonteCorpo` (variable) | `400–700` | Todo texto de interface, parágrafos, navegação, botões, chips e cabeçalhos `h1`/`h2`/`h3` |
| `--f-numeros` | `fonteNumeros` (variable, condensada) | `700–800` | KPIs, contadores grandes, percentuais, valores financeiros e iniciais de destaque (`line-height: 0.85–0.86`, `tabular-nums`) |
| `--f-mono` | `fonteMono` (static) | `400`, `500` | Códigos (UFs, IDs de faturas, extensões), citações de fonte, timestamps técnicos e atalhos `.kbd` |

> **Nota de Licenciamento / Carregamento:** No site original, as 4 fontes são auto-hospedadas via Next.js (`next/font/local` em `/_next/static/media/*.woff2`) sob aliases customizados (`fonteDisplay`, `fonteCorpo`, `fonteNumeros`, `fonteMono`), sem `<link>` externo de Google Fonts.

## 2. Equivalente Pronto para Uso (Google Fonts Drop-In)

Para iniciar projetos imediatamente sem depender dos `.woff2` proprietários do Politicômetro, use o pareamento aberto equivalente abaixo (que reproduz a mesma geometria, contraste condensado nos números e métricas `1025/-275` no mono):

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
  rel="stylesheet"
/>
```

* **`--f-display`** → `"Plus Jakarta Sans", system-ui, sans-serif`
* **`--f-body`** → `"Inter", system-ui, sans-serif`
* **`--f-numeros`** → `"Barlow Condensed", var(--f-display)`
* **`--f-mono`** → `"IBM Plex Mono", ui-monospace, monospace`

*(Caso o projeto possua arquivos `.woff2` locais próprios, basta declarar `@font-face` com `font-family: "fonteDisplay" / "fonteCorpo" / "fonteNumeros" / "fonteMono"` — o `resources/tokens.css` já prioriza esses nomes antes dos fallbacks.)*

## 3. Escala Tipográfica Completa

| Papel | Família | Tamanho | Peso | Line-Height | Letter-Spacing | Extras |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Hero Stat (Número Principal)** | `--f-numeros` | `clamp(76px, 13vw, 150px)` | `800` | `0.86` | `-0.01em` | `tabular-nums` |
| **Letra / Inicial Monumental** | `--f-numeros` | `96px` | `800` | `0.85` | `-0.04em` | — |
| **KPI Grande (Card / Painel)** | `--f-numeros` | `clamp(36px, 6vw, 52px)` | `800` | `0.86` | `-0.01em` | `tabular-nums` |
| **Contador de Card / Métrica** | `--f-numeros` | `36px` (`28px` mobile) | `800` | `0.86` | `-0.01em` | `tabular-nums` |
| **Número Inline / Total** | `--f-numeros` | `22px – 24px` | `800` | `1.35` | `-0.005em` | `tabular-nums` |
| **Wordmark / Título Promo** | `--f-display` | `21px – 22px` | `800` | `1.0 – 1.1` | `-0.02em` | — |
| **H1 de Página (Banner Tendra)** | `--f-display` / `--f-body` | `clamp(28px, 3.2vw, 36px)` | `800` | `1.08 – 1.15` | `-0.02em` | — |
| **H1 Rótulo de Hero Numérico** | `--f-body` | `17px` | `600` | `1.35` | `-0.02em` | Quando o número domina o hero |
| **H2 de Seção** | `--f-body` | `17px – 20px` | `700 – 800` | `1.35 – 1.5` | `-0.01em` | — |
| **H3 / Subtítulo de Card** | `--f-body` | `15px` | `700` | `1.4 – 1.5` | `normal` | — |
| **Corpo Padrão (`body`, `<p>`)** | `--f-body` | `15px` (`14px` secundário) | `400` | `1.5` | `normal` | — |
| **Input de Busca** | `--f-body` | `14px – 16px` | `500` | `1.5` | `normal` | — |
| **Navegação Principal** | `--f-body` | `14px` (`13px` tablet) | `600` | `1.5` | `normal` | — |
| **Botões / CTAs** | `--f-body` | `14px` | `700` (CTA) / `600` (sec.) | `1.5` | `normal` | — |
| **Chips / Filtros** | `--f-body` | `13px – 13.5px` | `600` | `1.3` | `0` | — |
| **Eyebrow / Rótulo de Seção** | `--f-body` | `12px` | `700` | `1.3` | `0.06em` | `text-transform: uppercase` |
| **Card Pessoa / Entidade** | `--f-body` | `13px` (nome) / `11.5px` (meta) | `700` / `400` | `1.2 – 1.25` | `normal` | — |
| **Fonte / Código / Sigla / ID** | `--f-mono` | `11.5px – 12px` | `400 – 600` | `1.4 – 1.5` | `0.02em – 0.04em` | Provas, IDs (`INV-2050`), UFs |

## 4. Regras Práticas de Aplicação

1. **Hierarquia orientada a números:** Sempre dê protagonismo visual às métricas (valores monetários, prazos, percentuais, contadores) usando `--f-numeros` (`800`, `line-height: 0.86`) acompanhadas de rótulos curtos e limpos em `--f-body` (`13–17px`).
2. **Alinhamento tabular obrigatório:** Aplique `font-variant-numeric: tabular-nums` em **todos** os números (KPIs, tabelas, datas, horários, contagens de chips e barras de progresso) para evitar desalinhamento ou tremor em atualizações dinâmicas.
3. **Uso disciplinado de Monospace:** Reserve `--f-mono` para metadados técnicos (códigos de faturas, timestamps, siglas de estado/região, formatos de arquivo aceitos, teclas de atalho `.kbd` e citações de origem).
4. **Rótulos de seção:** Sempre use `12px / 700 / uppercase / letter-spacing: 0.06em` para sobrancelhas (eyebrows) acima de títulos e grupos de filtros.
