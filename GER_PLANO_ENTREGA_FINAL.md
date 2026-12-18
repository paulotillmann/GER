# GER — Plano de Implantação, Treinamento e Entrega Final ao Rogério

**Sistema:** GER — Gestão de Rebanho de Gado  
**Versão Candidata:** `1.0.0-rc.1` · **Data:** 18/12/2026  
**Destinatário / Cliente:** Rogério (`rogerio@gmail.com`)

---

## 1. Distinção Obrigatória dos Quatro Marcos do Projeto

> Estes quatro marcos **não são equivalentes** e devem ser acompanhados separadamente:

| Marco | Significado | Status em `18/12/2026` |
|---|---|---|
| **1. Conclusão do desenvolvimento funcional** | Todas as SPECs (`00`–`09`) implementadas, testadas e documentadas, sem defeitos funcionais impeditivos | **CONCLUÍDO (`GO`)** *(pós-correção da linha do tempo da SPEC-09)* |
| **2. Prontidão para produção** | Gates de segurança, domínio, Auth Hook, política de senhas e teste real de backup/restauração em ambiente isolado concluídos | **PENDENTE (`NO-GO`)** *(`PRE-01` a `PRE-04` em [`GER_CHECKLIST_PRE_PRODUCAO.md`](./GER_CHECKLIST_PRE_PRODUCAO.md))* |
| **3. Implantação efetiva** | Publicação autorizada da build em hospedagem HTTPS definitiva e apontamento para o projeto Supabase de produção | **NÃO REALIZADA** *(aguarda autorização expressa e conclusão do Marco 2)* |
| **4. Entrega e aceite definitivo pelo cliente** | Treinamento, homologação operacional final pelo Rogério e assinatura do [`GER_TERMO_ACEITE_FINAL.md`](./GER_TERMO_ACEITE_FINAL.md) | **NÃO REALIZADA** *(nenhuma assinatura ocorreu até esta data)* |

---

## 2. Etapas para Implantação e Entrega

### Fase A — Fechamento dos Gates Pré-Produção *(Proprietário / Infra)*
1. Definir domínio HTTPS definitivo e provedor de hospedagem (ex.: Vercel / servidor Node gerenciado).
2. Executar **`PRE-01` (`PEND-00-04`)**: configurar `NEXT_PUBLIC_SITE_URL` e `Site URL` / `Redirect URLs` no Supabase Auth.
3. Executar **`PRE-02`**: instalar e ativar o **Send Email Auth Hook** bloqueando `/auth/v1/recover` (`HTTP 403`).
4. Executar **`PRE-03`**: definir entre upgrade para **Supabase Pro** (`auth_leaked_password_protection`) ou controles compensatórios na aplicação.
5. Executar **`PRE-04`**: instalar `pg_dump`/`psql`/`supabase` CLI, gerar backup lógico real, restaurar em instância PostgreSQL isolada e validar o checklist SQL.
6. Definir política operacional dos backups periódicos (`OPS-01`) e destino criptografado fora do Git.

### Fase B — Decisões de Dados e Contas Iniciais *(Proprietário + Rogério)*
1. Decidir sobre os `3` registros históricos **retificados** de vacinação gerados na homologação manual da SPEC-08 (`OPS-04`).
2. Decidir sobre a conta `Kelly Tillmann` (`897e492d-...`, atualmente `PENDENTE` — `OPS-03`).
3. Reativar a conta `Rogerio` (`b222eae2-...`, atualmente `BLOQUEADO` — `OPS-02`), gerar senha temporária única via `/usuarios` e confirmar a troca obrigatória no primeiro acesso.

### Fase C — Implantação Efetiva *(após autorização expressa)*
1. Configurar variáveis de ambiente (`.env.example`, mantendo `SUPABASE_SECRET_KEY` **apenas** no servidor).
2. Confirmar `14/14` migrations aplicadas (`supabase migration list`).
3. Realizar deploy da versão validada (partindo de `1.0.0-rc.1` + ajustes pré-produção).
4. Executar smoke test autenticado em `1280×720` e `1366×768` e reexecutar Security/Performance Advisors.

### Fase D — Homologação Operacional e Treinamento do Rogério *(Sessão Desktop)*
1. Conduzir conferência guiada usando [`GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md`](./GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md) (`HM-09-01`..`HM-09-12`), dando atenção especial à **linha do tempo corrigida** nas matrizes `965` e `966`.
2. Entregar os manuais:
   - [`GER_MANUAL_USUARIO.md`](./GER_MANUAL_USUARIO.md)
   - [`GER_MANUAL_ADMINISTRADOR.md`](./GER_MANUAL_ADMINISTRADOR.md)
   - [`docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md`](./docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md)
3. Demonstrar na prática:
   - Aprovação de novo usuário, atribuição de perfil por tela e redefinição de senha administrativa.
   - Cadastro de pasto/raça/vacina e animal solteiro.
   - Registro de parto (com promoção automática), desmame, movimentação conjunta e vacinação com retificação/estorno.
   - Uso de `/consultas` (filtros, contagens sem duplicação, navegação mãe ↔ cria e interpretação da seção separada de registros legados sem ano).

### Fase E — Aceite Formal e Pós-Entrega
1. Coletar validação final e assinatura do [`GER_TERMO_ACEITE_FINAL.md`](./GER_TERMO_ACEITE_FINAL.md).
2. Iniciar período de **30 dias corridos** de ajustes dentro do escopo contratado, conforme proposta comercial.

---

## 3. Conteúdo do Pacote de Entrega (`1.0.0-rc.1`)

- **Código-fonte consolidado:** `src/`, `scripts/`, `supabase/migrations/` (`14` arquivos), `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `eslint.config.mjs`, `next.config.ts`, `.env.example` *(sem `.env.local` nem credenciais reais)*.
- **Documentação técnica:** `README.md`, `CHANGELOG.md`, `docs/GER_ARQUITETURA_E_MODELO_DADOS.md`, `docs/GER_IMPLANTACAO_BACKUP_RESTAURACAO.md`, `GER_ALTERACAO_ESCOPO_DESKTOP_ONLY.md`, `GER_PENDENCIAS_TECNICAS.md`.
- **Manuais operacionais:** `GER_MANUAL_USUARIO.md`, `GER_MANUAL_ADMINISTRADOR.md`, `GER_ROTEIRO_HOMOLOGACAO_ROGERIO.md`.
- **Governança, auditoria e evidências:** `GER_AUDITORIA_FINAL_SPECS.md`, `GER_RELATORIO_FINAL_TESTES.md`, `GER_RELATORIO_FINAL_SEGURANCA.md`, `GER_RELATORIO_FINAL_INTEGRIDADE.md`, `GER_CHECKLIST_PRE_PRODUCAO.md`, `GER_PLANO_ENTREGA_FINAL.md`, `GER_TERMO_ACEITE_FINAL.md`, `GER_ENCERRAMENTO_DESENVOLVIMENTO.md`, `GER_SPEC_00`..`09` e `docs/evidencias-spec00/`..`09/`.
