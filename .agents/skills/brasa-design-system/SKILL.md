---
name: brasa-design-system
description: >-
  Complete design system skill for this project combining the Tendra application
  layout architecture (app shell, 35-route page blueprints, 11 button models,
  7 menu types, and 13 box/card patterns), the Brasa 60/30/10 color palette
  (Areia Fina #EFE8DC, Verde Pinho #1E4A3D, Abóbora Viva #F07A2E), and the
  Politicômetro 4-role typographic hierarchy (Display, Body, Condensed Numbers
  with tabular-nums, and Monospace metadata). Use this skill whenever designing,
  scaffolding, styling, or updating any screen, page layout, navigation menu,
  button, card/box component, or CSS theme in this project.
---

# Brasa Design System (Tendra Layout + Brasa 60/30/10 + Politicômetro Typography)

Use this skill as the single source of truth for all UI architecture, visual styling, component variants, and typographic rules in this workspace.

## Core Design Pillars

1. **Color Palette — Brasa (60 / 30 / 10 Rule)**
   * **60% Principal — Areia Fina (`#EFE8DC`)**: Page canvas, light bento cards, mobile surfaces, form wells, and light text on dark pine surfaces.
   * **30% Secundária — Verde Pinho (`#1E4A3D`)**: Primary typography, brand/anchor cards, left vertical icon dock, active pills/tabs, structural buttons, occupied chart/calendar segments, and dark emphasis rows.
   * **10% Destaque — Abóbora Viva (`#F07A2E`)**: Primary conversion CTAs, active icons/badges, unread notification dots, active focus rings, selected/peak data highlights, and toggle switches.
   * Full palette tokens, derived surfaces, and contrast rules: [references/color-palette-brasa.md](./references/color-palette-brasa.md).

2. **Layout & Navigation — Tendra App Shell**
   * **Desktop**: Top floating pill navbar (`4` primary pills + left quick popovers + right utility icons & `⌘K` search), left floating vertical dark Verde Pinho icon dock (`7` tools), underline section sub-tabs (`<nav aria-label="Sections">`), generous rounded bento cards (`24px` radius), right slide-over detail drawers, and centered dialogs. No traditional `<footer>`.
   * **Mobile (`≤659px`)**: Compact top bar with `All pages` slide drawer + fixed 5-tab bottom bar.
   * Full 35-route blueprint & all 7 menu types: [references/layouts-and-navigation.md](./references/layouts-and-navigation.md).

3. **Components — 11 Button Models & 13 Box/Card Types**
   * Full-pill CTAs (`9999px`), circular icon buttons (`42px` / `36px`), toggle filter chips with count pills, inline `→` arrow link buttons, amber-orange toggle switches, white/sand bento cards, soft tinted KPI/project tiles, dashed upload dropzones, interactive map containers, and highlighted dark active rows.
   * Complete component catalog mapped to Brasa colors: [references/components-buttons-boxes.md](./references/components-buttons-boxes.md).

4. **Typography — Politicômetro 4-Role Functional Split**
   * **Number-first hierarchy**: Hero metrics and KPIs use tight condensed extrabold figures (`--f-numeros`, weight `800`, line-height `0.85–0.86`, `font-variant-numeric: tabular-nums`), while headings (`h1`/`h2`/`h3`), nav, buttons, and body copy use clean geometric/humanist sans (`--f-body`), brand/display marks use `--f-display` (`800`, `-0.02em`), and provenance/codes/tags use `--f-mono` (`12px`).
   * Full typographic scale and font setup: [references/typography-politicometro.md](./references/typography-politicometro.md).

## Ready-to-Use Tokens

Import [resources/tokens.css](./resources/tokens.css) at the root of the application stylesheet before component styles so all `--brasa-*`, `--f-*`, radius, shadow, and shell custom properties are globally available.

## Implementation Procedure

When building or updating any screen in this project:

1. **Load base tokens**: Ensure [resources/tokens.css](./resources/tokens.css) is imported and the 4 font families (`--f-display`, `--f-body`, `--f-numeros`, `--f-mono`) are loaded (via Google Fonts drop-in or local `.woff2` files).
2. **Choose the page layout archetype**: Match the screen to one of the Tendra blueprints in [references/layouts-and-navigation.md](./references/layouts-and-navigation.md) (Bento Dashboard, Kanban/List/Timeline, KPI+Chart+Table, Split 2-Pane Inbox, Month/Agenda Calendar, Storage+Dropzone, 3-Column Library Grid, Split Map+List, 2-Column Settings, or FAQ+Contact).
3. **Apply the Brasa 60/30/10 color map**:
   * Keep ~60% of the viewport in Areia Fina (`#EFE8DC`) and crisp elevated white/sand cards (`#FAF7F1` / `#FFFFFF`).
   * Anchor navigation, text, headers, brand blocks, and secondary controls in Verde Pinho (`#1E4A3D`) (~30%).
   * Restrict Abóbora Viva (`#F07A2E`) strictly to ~10% high-intent focal points (primary CTA, active indicator/dot, peak chart bar, active switch, focus ring). Never flood large card backgrounds with `#F07A2E`.
4. **Use exact component primitives**: Follow the button and box specifications in [references/components-buttons-boxes.md](./references/components-buttons-boxes.md) (pill radii `9999px` on buttons/chips/docks, `24px` on primary `.card` containers, `18–20px` on inner tiles).
5. **Enforce Politicômetro typography**:
   * Apply `font-variant-numeric: tabular-nums` and `--f-numeros` to every KPI figure, counter, currency total, and progress percentage.
   * Use `12px / 700 / uppercase / 0.06em` for section eyebrows, `15px / 1.5` for body copy, and `--f-mono` (`12px`) for timestamps, IDs, codes, and source footnotes.

## Verification Checklist

Before considering a screen complete, verify:

* [ ] **60/30/10 Balance**: Canvas & cards are predominantly Areia Fina (`#EFE8DC`) + clean elevated surfaces; structure/text/dock are Verde Pinho (`#1E4A3D`); Abóbora Viva (`#F07A2E`) is reserved for CTAs and active/peak accents.
* [ ] **Contrast**: Text on `#EFE8DC` uses `#1E4A3D` (ratio ~8.5:1) or muted pine (`#3F6257`); text on `#1E4A3D` uses `#EFE8DC` or `#FFFFFF`; primary CTA text on `#F07A2E` uses `#FFFFFF` bold (`≥14px`) or `#1E4A3D` dark pine for high legibility.
* [ ] **Typography**: All numbers use `tabular-nums` + `--f-numeros`; uppercase eyebrows use `letter-spacing: 0.06em`; metadata/codes use `--f-mono`.
* [ ] **Navigation & Responsive**: Desktop displays top floating pill navbar + left vertical Verde Pinho dock; viewports `≤659px` switch cleanly to the compact header (`All pages` drawer) + fixed 5-tab bottom bar without horizontal overflow.
