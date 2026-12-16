# GER — Alteração de Escopo: Desktop Only

**Data:** 11/12/2026  
**Decisão:** Determinação expressa do responsável pelo projeto GER — Gestão de Rebanho de Gado.  
**Abrangência:** Global e definitiva, aplicada a todas as SPECs (`SPEC-00` a `SPEC-09`).

---

## 1. Diretriz Definitiva

O sistema **GER** é exclusivamente uma aplicação web destinada a **computadores e notebooks (Desktop Only)**.

Fica definitivamente retirado do escopo do projeto:
- Desenvolvimento de frontend mobile ou específico para smartphones e tablets.
- Menus mobile, gavetas de navegação mobile (`All pages` / hamburger drawer) e barras inferiores fixas mobile.
- Testes de responsividade mobile e homologação visual mobile.

## 2. Padrões Mantidos e Resoluções de Referência

- A skill **Brasa Design System** (`.agents/skills/brasa-design-system/`) permanece obrigatória em todas as SPECs para paleta **Brasa 60/30/10** (`#EFE8DC`, `#1E4A3D`, `#F07A2E`), tipografia **Politicômetro** (4 papéis com `tabular-nums`) e arquitetura **Tendra desktop** (header flutuante em pills, dock vertical esquerdo Verde Pinho, cards Bento `24px`, tiles `18px`, botões pill e ausência de `<footer>`).
- Todas as interfaces devem adaptar-se com fluidez, acessibilidade e navegação por teclado às resoluções desktop de referência:
  - `1280 × 720`
  - `1366 × 768`
  - `1440 × 900`
  - `1920 × 1080`
  - `2560 × 1440`

## 3. Impacto nos Documentos e Testes

- O desenvolvimento mobile **não é pendência técnica**, tratando-se de retirada definitiva de escopo.
- `T00.10` (conformidade visual com a skill instalada) passa a ser avaliada exclusivamente nas resoluções desktop.
- O documento `GER_SPECS_COMPLETO.md` foi ajustado apenas para registrar a diretriz Desktop Only, a autorização condicionada da SPEC-00, a autorização da SPEC-01 e o adiamento da configuração SMTP como gate obrigatório antes da entrada em produção.
