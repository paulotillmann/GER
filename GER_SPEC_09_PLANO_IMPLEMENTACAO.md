# GER — SPEC-09 — Plano Técnico de Implementação (Consultas e Rastreabilidade)

**Data:** 16/12/2026  
**Módulo:** **SPEC-09 — Consultas e Rastreabilidade** (`CONSULTAS` → `/consultas`)  
**Fonte Normativa Oficial:** [`GER_SPECS_COMPLETO.md`](./GER_SPECS_COMPLETO.md) (`GER_SPEC_09_Consultas_Rastreabilidade.md` e `GER_MODELO_DE_DADOS.md` / `GER_REGRAS_DE_NEGOCIO.md`)  
**Projeto Supabase:** `ger-gestao-rebanho` (`fkyfeattdaixdwizigbg`, região `sa-east-1`, PostgreSQL `17.12.0.002`, plano `free`)  
**Plataforma & Design System:** Exclusivamente **Desktop Only** (`1280×720` a `2560×1440`) · **Brasa Design System**

---

## 1. Requisitos Oficiais e Regras de Negócio da SPEC-09

1. **Pesquisa consolidada e filtros no servidor:** permitir pesquisa por número de matriz, referência materna (número da mãe), ID (`UUID` ou `#XXXXXXXX`), sexo, categoria (`MATRIZ`, `BEZERRO_AO_PE`, `SOLTEIRO`), raça, pasto, fazenda e status ao pé, com ordenação e paginação executadas integralmente no servidor (PostgreSQL) sem N+1.
2. **Rastreabilidade completa por animal (`T09.03`, `T09.08`):** exibir ficha individual completa, referência da mãe, todas as crias vinculadas, status derivado `COM BEZERRO AO PÉ` / `SEM BEZERRO AO PÉ`, localização atual (pasto e fazenda), partos registrados (próprio e como mãe, incluindo promoções), desmame (próprio e das crias), movimentações entre pastos (com `operacao_id` e vínculo `acompanhando_mae_id`) e histórico individual de vacinações (ativas e retificadas, sem alertas/previsões).
3. **Datas parciais, eventos legados e proibição de inferência de idade (`RN05`):** distinguir explicitamente datas completas de nascimento (`partos.data_parto`), datas parciais (`dia/mês` sem ano) e registros legados; **nunca inferir ou calcular idade quando o ano de nascimento estiver ausente**.
4. **Aprimoramento visual herdado da `GER-SPEC05-DIV-01`:** distinguir claramente o total histórico de crias de uma matriz entre **crias ao pé atuais**, **crias nascidas por parto e já desmamadas** e **crias solteiras/matrizes de cadastro legado**.
5. **Contagens exatas por pasto e categoria sem duplicação (`T09.02`):** matriz com bezerro ao pé no mesmo pasto conta exatamente como `1` matriz e `1` bezerro ao pé (`2` animais no total), nunca duplicando linhas por JOINs `1:N`.
6. **Segurança e Projeções Somente Leitura (`T09.05`, `T09.06`):**
   - A tela `CONSULTAS` concede **exclusivamente** leitura por projeções seguras.
   - Um perfil que possua apenas a tela `CONSULTAS` **não ganha** permissão de leitura direta nem de escrita (`INSERT`/`UPDATE`/`DELETE`/RPCs mutadoras) sobre `animais`, `pastos`, `racas`, `vacinas`, `partos`, `crias_parto`, `desmames`, `movimentacoes`, `aplicacoes_vacina`, `contador_matriz`, `perfis` ou `auditoria_acesso`.
   - Projeções não expõem dados administrativos (`email` de usuários, `status` de contas, `perfis`, `auditoria_acesso` ou `chave_idempotencia`). Operadores de eventos são exibidos somente por nome legível quando necessário na linha do tempo do evento.

---

## 2. Arquitetura de Banco de Dados (14ª Migration Forward)

**Migration:** `spec09_consultas_rastreabilidade`

1. **Ativação no catálogo:** `UPDATE public.telas SET implementada = true ... WHERE codigo = 'CONSULTAS';`.
2. **Preservação de RLS nas tabelas:** nenhuma política permissiva é adicionada às tabelas operacionais para `CONSULTAS`; todo acesso passa pelas 4 projeções `private.*` (`SECURITY DEFINER`, `STABLE`, `SET search_path = ''`) com checagem obrigatória `private.usuario_tem_tela('CONSULTAS')`, expostas via wrappers `public.ger_*` (`SECURITY INVOKER`, `STABLE`, `SET search_path = ''`, `REVOKE ALL FROM public, anon`, `GRANT EXECUTE TO authenticated`):
   - `ger_listar_filtros_consultas()`: retorna `{ pastos, fazendas, racas }` mínimos para os `<select>`.
   - `ger_resumo_consultas_rebanho()`: retorna em CTEs pré-agregadas `{ totais_gerais, por_pasto, por_fazenda, eventos_totais }`, com zero multiplicação de linhas.
   - `ger_consultar_rebanho(...)`: filtros combinados, ordenação e paginação server-side em única consulta com CTEs agregadas (`crias_agg`, `partos_agg`, `mov_agg`, `vac_agg`, `nasc_proprio`, `desm_proprio`).
   - `ger_obter_rastreabilidade_animal(p_animal_id uuid)`: retorna em única chamada RPC a ficha integral + mãe + nascimento próprio + desmame próprio + lista de crias + partos como mãe + desmames das crias + movimentações + vacinações cronológicas.
3. **Índices:** verificar no plano de execução que todos os relacionamentos (`animais`, `partos`, `crias_parto`, `desmames`, `movimentacoes`, `aplicacoes_vacina`) já possuem índices de FK e ordenação e adicionar índice funcional apenas se estritamente necessário.
4. **Tipagem:** regenerar [`src/types/database.types.ts`](./src/types/database.types.ts) após aplicar a migration.

---

## 3. Arquitetura de Frontend (Brasa Design System · Desktop Only)

1. **Navegação & Permissões:**
   - [`src/lib/auth/permissions.ts`](./src/lib/auth/permissions.ts): adicionar `CONSULTAS` (`/consultas`).
   - [`src/lib/auth/validation.ts`](./src/lib/auth/validation.ts): adicionar `/consultas` em `ALLOWED_INTERNAL_PATHS`.
   - [`src/components/shell/AppShell.tsx`](./src/components/shell/AppShell.tsx): ícone `SearchCheck`, ajustar espaçamento de `11` pills em `1280×720` em linha única e garantir os `13` ícones do dock vertical sem corte na altura `720px`.
   - [`src/app/page.tsx`](./src/app/page.tsx): atualizar badge da fase para `SPEC-09` e incluir card dedicado **Consultas e Rastreabilidade** carregando a contagem via `ger_resumo_consultas_rebanho()` (respeitando perfil `CONSULTAS`-only).
2. **Módulo `/consultas`:**
   - [`src/lib/consultas/types.ts`](./src/lib/consultas/types.ts): tipos e formatadores de precisão temporal (sem inferência de idade quando ano ausente).
   - [`src/app/consultas/page.tsx`](./src/app/consultas/page.tsx): Server Component `force-dynamic` protegido por `requireActiveUser('CONSULTAS')`.
   - [`src/app/consultas/ConsultasClient.tsx`](./src/app/consultas/ConsultasClient.tsx):
     - Header Brasa com selo `SOMENTE LEITURA` + `Atualizar`.
     - 4 KPI tiles numéricos (`--f-numeros` `tabular-nums`) clicáveis.
     - Aba **Consulta de Animais** (filtros completos + paginação server-side + tabela de resultados + ação `Rastrear`).
     - Aba **Contagens por Pasto e Categoria** (quadro por pasto, quadro por fazenda, resumo histórico de eventos e atalho `Ver animais`).
     - Drawer lateral direito **Rastreabilidade Completa** (`max-w-[680px]`) com navegação recursiva mãe ↔ cria e 5 visões (Linha do tempo unificada, Mãe e crias, Partos e desmames, Movimentações, Vacinações).

---

## 4. Critérios de Aceite (`T09.01`..`T09.08`) e Plano de Validação

- **`T09.01`:** Busca por referência materna (`p_ref_materna = 966` e busca textual `'966'`) retorna animais distintos sem duplicidade.
- **`T09.02`:** Contagens gerais, por pasto e por fazenda conferem exatamente com os dados do PostgreSQL sem duplicar matriz com cria ao pé.
- **`T09.03`:** Histórico completo preservado após promoção a matriz (confirmado na Matriz `966` e em cenário com promoção transacional).
- **`T09.04`:** Filtros combinados, ordenação e paginação no servidor funcionando sem N+1.
- **`T09.05`:** Tela e operador somente `CONSULTAS` bloqueados de toda escrita ou consulta administrativa.
- **`T09.06`:** Usuários anônimos, pendentes, bloqueados, em troca obrigatória ou sem tela `CONSULTAS` negados em rota e API (`42501` / `307`).
- **`T09.07`:** Regressão integral de todas as SPECs (`00` a `08`) + `typecheck`, `lint`, `build`, Advisors e varredura de segredos.
- **`T09.08`:** Jornada completa `cadastro → 1º parto/promoção → vacina mãe e cria → transferência mãe+cria → desmame → transferência individual → rastreabilidade completa` validada em subtransação SQL com `ROLLBACK` (preservando `contador_matriz = 966`), além de validação E2E e visual em Chrome CDP nas 5 resoluções Desktop Only (`docs/evidencias-spec09/`).
- **Documentação Operacional:** criar [`docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md`](./docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md) e [`GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md`](./GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md).
