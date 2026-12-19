# Arquivo: GER_SPECS/GER_MODELO_DE_DADOS.md

# Modelo lógico preliminar
Nomes ilustrativos, adaptar à estrutura existente. PKs internas estáveis; FKs indexadas; datas operacionais DATE e auditoria timestamptz. Restringir exclusões referenciadas. Campos de data parcial separados e validados.

| Entidade | Campos principais | SPEC |
|---|---|---|
| usuarios | id FK auth.users, nome, status, perfil_id, aprovado_por, aprovado_em | 00/01 |
| perfis | id, nome, indicador administrativo protegido | 00/01 |
| telas | código estável, nome, rota | 00/01 |
| perfil_telas | perfil_id, tela_codigo, PK composta | 01 |
| auditoria_acesso | id, ator, alvo, evento, timestamp | 01 |
| pastos | id, nome, fazenda | 02 |
| racas | id, nome | 02 |
| vacinas | id, nome | 02 |
| animais | id, sexo, categoria, raca_id, mae_id, pasto_id, dia_nasc, mes_nasc, numero_matriz, mes_matriz, ano_matriz | 03/04 |
| contador_matriz | chave única, ultimo_numero | 04 |
| partos | id, mae_id, data, origem | 05 |
| crias_parto | parto_id, cria_id único | 05 |
| desmames | id, cria_id único, data, operador | 06 |
| movimentacoes | id, operacao_id, animal_id, origem_id, destino_id, data, operador | 07 |
| aplicacoes_vacina | id, animal_id, vacina_id, data, operador | 08 |

Um perfil para muitos usuários; perfis e telas N:N. Mãe 1:N crias; animal 1:N movimentações e aplicações. Parto 1:N crias; cria 0:1 desmame. Pasto 1:N animais atuais. Número de matriz único quando não nulo. Categoria e sexo compatíveis; prevenir ciclos maternos. Status ao pé derivado de crias vinculadas em categoria BEZERRO_AO_PE. Eventos legados identificados sem datas fictícias. Operações de domínio atômicas e idempotentes.

## Autorização
Mapear cada tela a operações e projeções de dados; leitura mínima de seletores não concede acesso integral ao cadastro. Status ativo e perfil verificados no banco a cada operação. Administrador protegido; funções e views revisadas para não contornar RLS. Referência: https://supabase.com/docs/guides/database/postgres/row-level-security


---

# Arquivo: GER_SPECS/GER_REGRAS_DE_NEGOCIO.md

# Regras transversais do GER
- RN01: ID interno permanente por animal; número de matriz é identificador de negócio distinto. Machos não recebem número próprio de matriz. Crias usam referência da mãe, não chave única.
- RN02: vínculo materno preservado durante toda a vida; dados legados desconhecidos não inventados.
- RN03: cadastro inicial manual de matrizes, sem reconstruir partos passados; contador configurável, monotônico e único.
- RN04: primeira cria promove fêmea solteira a matriz, atomicamente, nunca prenhez.
- RN05: nascimento dia/mês; promoção mês/ano; eventos novos com data completa; dados legados parciais explicitados.
- RN06: bezerro ao pé acompanha mãe; status derivado; desmame muda cria para solteiro, não muda categoria da mãe.
- RN07: pasto possui nome e fazenda em texto; um pasto atual por animal; transferência individual com histórico.
- RN08: vacinação individual, data e vacina, sem previsão.
- RN09: cadastro público nasce com status PENDENTE, sem perfil atribuído e sem exigência de confirmação de e-mail nem de caixa postal existente (validação apenas de formato sintático e unicidade); somente administrador ativo aprova e atribui perfil; recuperação por e-mail substituída por redefinição administrativa com senha temporária e troca obrigatória no próximo acesso; primeiro admin na SPEC-01.
- RN10: acesso por tela, sem CRUD granular; backend deve aplicar status e autorização; frontend segue skill instalada.

## Decisões técnicas propostas a validar
Contador global; cadastro de crias legadas sem data inventada; suporte a gêmeos; bloqueio de exclusões referenciadas; registro auditável de correções; tratamento de retroatividade; catálogos de raças e vacinas; consultas com contagens. Não ampliar escopo sem aprovação.


---

# Arquivo: GER_SPECS/GER_STATUS_ATUAL.md

# Status inicial

Todas as SPECs estão especificadas, nenhuma executada ou homologada.

| SPEC | Estado | Testes |
|---|---|---|
| 00 | Liberada para iniciar | NOT RUN |
| 01 | Aguardando dependência | NOT RUN |
| 02 | Aguardando dependência | NOT RUN |
| 03 | Aguardando dependência | NOT RUN |
| 04 | Aguardando dependência | NOT RUN |
| 05 | Aguardando dependência | NOT RUN |
| 06 | Aguardando dependência | NOT RUN |
| 07 | Aguardando dependência | NOT RUN |
| 08 | Aguardando dependência | NOT RUN |
| 09 | Aguardando dependência | NOT RUN |


---

# Arquivo: GER_SPECS/PROMPT_INICIAL.md

# Prompt para Antigravity — Projeto GER
Leia integralmente GER_SPECS/README.md, GER_REGRAS_DE_NEGOCIO.md, GER_MODELO_DE_DADOS.md, GER_STATUS_ATUAL.md e specs/GER_SPEC_00_Fundacao_Arquitetura_Autenticacao.md dentro de GER_SPECS. Execute exclusivamente a SPEC-00. Antes de alterar o frontend, localize, leia e siga a skill já instalada no projeto. Audite o código e confirme o projeto Supabase de destino; preserve configurações existentes. Não crie administrador nesta etapa, não avance para SPEC-01 e não execute migrations remotas em ambiente não confirmado. Implemente, teste e entregue relatório com evidências, pendências e instruções de homologação. Se a SPEC-00 já estiver em andamento, compare o estado atual e continue sem duplicar trabalho. Aguarde autorização para avançar.


---

# Arquivo: GER_SPECS/README.md

# GER — Gestão de Rebanho de Gado | TECHNOCODE
Pacote v1.0 — 11/12/2026. Base: proposta comercial de Rogério (08/11/2026) e decisões posteriores de autenticação e acesso.

## Instalação
Extraia a pasta GER_SPECS na raiz do projeto GER no Antigravity. Não substitua arquivos existentes sem comparar. Envie o conteúdo de PROMPT_INICIAL.md ao agente. Leia as SPECs na ordem abaixo. Não execute todas de uma vez.

## Roadmap
- SPEC-00: Fundação, arquitetura e autenticação
- SPEC-01: Usuários, perfis e permissões
- SPEC-02: Cadastros básicos
- SPEC-03: Cadastro e identificação de animais
- SPEC-04: Matrizes e numeração sequencial
- SPEC-05: Nascimento e bezerro ao pé
- SPEC-06: Desmame e gado solteiro
- SPEC-07: Movimentação entre pastos
- SPEC-08: Histórico de vacinação
- SPEC-09: Consultas e rastreabilidade

## Escopo excluído
Financeiro, vendas, mortalidade, baixas, prenhez, previsão/alertas de vacina, transferências em lote, interfaces mobile/smartphone/tablet (projeto **Desktop Only**, conforme `GER_ALTERACAO_ESCOPO_DESKTOP_ONLY.md`). Prazo comercial: 20 dias; 30 dias de ajustes dentro do escopo após entrega.

## Decisões de Governança e Execução (11/12/2026 e Revisão 13/12/2026)
- **SPEC-00 (11/12/2026):** autorização condicionada para continuidade do desenvolvimento.
- **SPEC-01 (11/12/2026):** autorizada para implementação e criação controlada do primeiro administrador oficial.
- **Escopo de interface (Desktop Only — 11/12/2026):** todas as SPECs (`00` a `09`) destinam-se exclusivamente a computadores e notebooks (`1280×720`, `1366×768`, `1440×900`, `1920×1080`, `2560×1440`).
- **Brasa Design System:** obrigatório para toda a arquitetura visual desktop, excluídas apenas diretrizes exclusivamente mobile.
- **Revisão de Autenticação e Gestão de Usuários (13/12/2026 — expressamente autorizada pelo proprietário):** por se tratar de sistema interno Desktop Only com acesso controlado administrativamente, o projeto Supabase (`fkyfeattdaixdwizigbg`) passou a operar com `Confirm Email` **DESATIVADO** e `Allow new users to sign up` **ATIVADO**. Foram descontinuados confirmação de e-mail, reenvio de confirmação e recuperação/redefinição por link de e-mail; o cadastro valida apenas formato sintático e unicidade, nasce `PENDENTE` sem perfil e sem acesso interno; a recuperação de senha passou a ser exclusivamente administrativa via senha temporária gerada no servidor e troca obrigatória no próximo login.

## Limitações
Documentação preparada sem acesso ao código local, skill instalada ou projeto Supabase GER. Nenhuma implementação ou teste real foi executado. Nomes físicos e decisões técnicas propostas devem ser validados na auditoria inicial.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_00_Fundacao_Arquitetura_Autenticacao.md

# GER — SPEC-00 — Fundação, arquitetura e autenticação

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** Nenhuma

## Objetivo e implementação
Integrar Supabase e preparar a base React/TypeScript sem substituir estrutura existente. Configurar cliente, variáveis públicas, .env.example, gitignore, lockfile, rotas, layout, tratamento de erros e sessões. Planejar todo o modelo de dados, mas criar apenas estruturas de segurança necessárias nesta etapa. Criar perfil de aplicação associado a auth.users por mecanismo seguro, status PENDENTE por padrão, sem perfil administrativo atribuível pelo cliente. Preparar tabelas de perfis, telas e permissões se necessárias à fundação; nenhuma conta administradora nesta etapa.

Telas: login (e-mail, senha, mostrar senha e orientação para contatar o administrador em caso de esquecimento), solicitar cadastro (nome, e-mail, senha e confirmação — validando formato sintático e unicidade, sem exigir caixa postal real nem enviar e-mail), redefinição/alteração de senha autenticada, pendência de aprovação, bloqueio, acesso negado e rota inexistente. Validar configuração de segurança de sessão e rotas; sessão autenticada não equivale a autorização. Usuário pendente pode consultar apenas o mínimo de seu próprio status; nenhum acesso operacional. Logout disponível. Não permitir autoaprovação nem escolha de perfil no cadastro.

Documentar arquitetura, modelo lógico completo, estratégia RLS, migrations, ambiente e riscos. Não criar tabelas operacionais nem administrador antes da SPEC-01.

## Critérios de aceite e testes específicos (revisão 13/12/2026)
- T00.01: Cadastro gera PENDENTE
- T00.02: cadastro válido sem caixa postal real não envia e-mail, permanece PENDENTE sem perfil e bloqueado de módulos internos mesmo com sessão ativa *(critério revisado em 13/12/2026; critério anterior preservado em histórico)*
- T00.03: login válido/inválido
- T00.04: recuperação por e-mail removida da interface (fluxo substituído por orientação ao administrador e alteração/redefinição autenticada de senha) *(critério revisado em 13/12/2026; critério anterior preservado em histórico)*
- T00.05: logout
- T00.06: rota privada bloqueada
- T00.07: tentativa de alterar status/perfil via API negada
- T00.08: ausência de segredos no bundle
- T00.09: migration reproduzível
- T00.10: skill aplicada
- T00.11: build e typecheck.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_01_Usuarios_Perfis_Permissoes.md

# GER — SPEC-01 — Usuários, perfis e permissões

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 00 (homologada)

## Objetivo e implementação
Criar primeiro administrador por procedimento privilegiado, único, auditável, sem senha fixa ou segredo no frontend e exigindo troca obrigatória de senha no primeiro acesso (quando aplicável). Criar telas Usuários e Perfis; listar e filtrar pendentes, ativos e bloqueados. Administrador aprova solicitações pendentes atribuindo perfil na mesma transação (sem exigir confirmação de e-mail e sem apresentar confirmação automática do Supabase como prova de titularidade), registra quem e quando, bloqueia, reativa e executa redefinição administrativa de senha no servidor (gerando senha temporária segura exibida uma única vez, sem persistência em tabelas ou logs, invalidando sessões anteriores e impondo troca obrigatória no próximo acesso). Somente administradores gerenciam perfis, usuários e redefinições. Impedir remoção/bloqueio/rebaixamento do último administrador ativo, inclusive concorrência. Documentar procedimento seguro de contingência para perda de acesso pelo único administrador.

Perfil personalizado possui nome e conjunto de códigos estáveis de telas. Cada usuário ativo possui um perfil. Permissões são exclusivamente por tela, sem matriz CRUD. Administrador tem acesso integral; usuários comuns recebem apenas telas concedidas. Menu dinâmico, guard de rota e verificação de operação no backend. Definir catálogo das telas previstas, mas não exibir módulos ainda não implementados. Dependências de leitura para seletores devem retornar apenas dados mínimos necessários, sem liberar telas adicionais. Alterações de perfil e bloqueio devem surtir efeito no banco mesmo com JWT antigo; atualizar interface ao detectar revogação. Não permitir exclusão física de usuários com histórico.

## Critérios de aceite e testes específicos
- T01.01: Primeiro admin criado com segurança
- T01.02: aprovação com perfil
- T01.03: usuário pendente não se aprova
- T01.04: operador não gerencia usuários
- T01.05: menu e URL coerentes
- T01.06: API direta negada
- T01.07: bloqueio com sessão antiga
- T01.08: último admin protegido
- T01.09: mudança de perfil efetiva
- T01.10: perfil em uso não removido.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_02_Cadastros_Basicos.md

# GER — SPEC-02 — Cadastros básicos

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 01 (homologada)

## Objetivo e implementação
Criar tabelas e telas de pastos, raças e vacinas. Pasto contém nome do pasto e nome da fazenda como texto; não criar tabela de fazendas. Raça e vacina têm nome. Listagem, pesquisa, inclusão e edição com validação de texto não vazio e duplicidade normalizada; pasto único por combinação fazenda/nome, permitindo nomes iguais em fazendas distintas. Não excluir registro referenciado; preferir impedir exclusão ou inativação controlada sem perder histórico. Seletores futuros devem mostrar registros válidos e preservar referências antigas. Registrar permissões separadas para cada tela. Não incluir calendário de vacinação.

## Critérios de aceite e testes específicos
- T02.01: Pasto homônimo em outra fazenda aceito
- T02.02: duplicidade na mesma fazenda rejeitada
- T02.03: nomes vazios rejeitados
- T02.04: raça/vacina duplicada rejeitada
- T02.05: usuário sem tela não altera via API
- T02.06: referências preservadas.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_03_Cadastro_Animais.md

# GER — SPEC-03 — Cadastro e identificação de animais

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 02 (homologada)

## Objetivo e implementação
Criar entidade única de animais com ID interno imutável, sexo, raça, dia e mês de nascimento, mãe (FK para animal), pasto atual e categoria. Categorias: MATRIZ, BEZERRO_AO_PE, SOLTEIRO. Número de matriz próprio é opcional até SPEC-04; machos não recebem número de matriz. Número materno é referência de exibição, nunca chave única do animal. Permitir consulta e cadastro inicial de solteiros existentes, sem fabricar mãe ou nascimento desconhecido. Vínculo materno obrigatório para crias novas; dados legados desconhecidos explicitamente ausentes. Validar dia/mês (29/02 permitido sem ano), impedir autorreferência e ciclos, mãe deve ser fêmea. Não permitir alterar diretamente categoria, pasto, número ou vínculo de animal já cadastrado por CRUD genérico; mudanças por fluxos de domínio. Cadastro de matriz existente será habilitado na SPEC-04 e nascimento na SPEC-05. Exibir ficha e filtros por sexo, categoria, raça e pasto.

## Critérios de aceite e testes específicos
- T03.01: Dois animais com mesma referência materna têm IDs distintos
- T03.02: macho não tem número próprio de matriz
- T03.03: data inválida rejeitada
- T03.04: 29/02 aceito
- T03.05: ciclo materno rejeitado
- T03.06: FK válida
- T03.07: tentativa de mudança direta de categoria/pasto negada.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_04_Matrizes_Numeracao.md

# GER — SPEC-04 — Matrizes e numeração sequencial

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 03 (homologada)

## Objetivo e implementação
Criar cadastro inicial manual de matrizes existentes, com número próprio positivo único, raça, pasto, dia/mês de nascimento e mês/ano em que virou matriz quando conhecidos. Não exigir partos anteriores nem inventar datas. Permitir registrar cria já ao pé pela SPEC-05 sem fabricar evento histórico. Criar configuração administrativa do último número usado, global para o GER (proposta técnica), nunca abaixo do maior número cadastrado ou já reservado. Cadastro manual acima do contador eleva-o atomicamente. Cadastro fora de ordem é permitido. Criar rotina interna de alocação do próximo número com lock de contador e constraint UNIQUE; sem max+1 desprotegido. Preparar rotina de promoção para uso exclusivo no registro de primeira cria da SPEC-05, não disponibilizar botão de promoção manual. Preservar ID, mãe e históricos. Não promover por prenhez.

## Critérios de aceite e testes específicos
- T04.01: Contador 850 gera 851 em teste isolado
- T04.02: cadastro 900 eleva contador
- T04.03: cadastro 125 não reduz
- T04.04: duplicidade rejeitada
- T04.05: concorrência gera números distintos
- T04.06: rollback não deixa promoção parcial
- T04.07: macho não pode ser matriz
- T04.08: promoção direta não autorizada.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_05_Nascimento_Bezerro_ao_Pe.md

# GER — SPEC-05 — Nascimento e bezerro ao pé

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 04 (homologada)

## Objetivo e implementação
Criar registro de parto/nascimento com data completa, mãe, cria, sexo e raça da cria; dia/mês derivados da data. Cria recebe ID próprio, referência materna e mesmo pasto da mãe, categoria BEZERRO_AO_PE. Se mãe é fêmea solteira em primeiro parto, promover e atribuir número na mesma transação, registrar mês/ano do parto; se já matriz, manter número. Não aceitar macho como mãe. Impedir duplicação por reenvio; permitir múltiplas crias no mesmo parto (proposta para gêmeos) sem promover duas vezes. Derivar status com/sem bezerro ao pé da existência de cria não desmamada. Cadastro inicial de cria já ao pé deve distinguir origem LEGADO, aceitar data completa desconhecida sem inventar parto; preservar vínculo e pasto. Não permitir novo parto incompatível com histórico sem validação do responsável; política de correção de eventos retroativos deve ser homologada antes de liberar. Não controlar prenhez.

## Critérios de aceite e testes específicos
- T05.01: Primeiro parto promove mãe e cria vínculo
- T05.02: parto posterior mantém número
- T05.03: gêmeos não duplicam promoção
- T05.04: erro no registro da cria reverte tudo
- T05.05: reenvio não duplica
- T05.06: cria legada sem data fictícia
- T05.07: status derivado correto.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_06_Desmame_Gado_Solteiro.md

# GER — SPEC-06 — Desmame e gado solteiro

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 05 (homologada)

## Objetivo e implementação
Criar evento de desmame com data completa e referência da cria, mãe e operador. Somente cria ao pé pode ser desmamada. Em transação, registrar evento único e mudar categoria para SOLTEIRO; preservar ID, vínculo materno, pasto e históricos. A matriz permanece matriz; status derivado passa a sem cria ao pé apenas quando nenhuma cria dependente restar. Desmame não implica transferência automática: movimentação posterior pela SPEC-07. Validar data não anterior ao nascimento conhecido nem futura; não inventar ano legado. Não permitir desmame duplicado nem alteração direta por CRUD. Exibir lista de crias ao pé e solteiros com identificação materna.

## Critérios de aceite e testes específicos
- T06.01: Desmame mantém ID e mãe
- T06.02: pasto não muda
- T06.03: matriz continua matriz
- T06.04: segundo desmame rejeitado
- T06.05: data inválida rejeitada
- T06.06: gêmeo restante mantém status ao pé
- T06.07: rollback e concorrência preservam consistência.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_07_Movimentacao_Pastos.md

# GER — SPEC-07 — Movimentação entre pastos

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 06 (homologada)

## Objetivo e implementação
Criar histórico de transferências com ID do evento, animal, origem, destino, data completa, operador e identificador de operação comum. Tela seleciona um animal e destino; mostra origem e crias acompanhantes antes de confirmar. Matriz com crias ao pé transfere todas elas automaticamente na mesma transação, gerando histórico individual. Matriz sem cria e solteiro transferem individualmente. Bloquear transferência isolada de cria ao pé. Desmame permite movimentação independente. Validar destino diferente, pasto válido, origem atual no servidor; bloquear concorrência com parto/desmame e transferência usando locks em ordem consistente. Não permitir movimentação em lote nem editar pasto diretamente. Proposta técnica: registrar transferências na data atual; lançamentos retroativos exigem regra de reconciliação homologada, não reescrever histórico silenciosamente.

## Critérios de aceite e testes específicos
- T07.01: Matriz 125 A→B leva cria e dois históricos
- T07.02: após desmame cria B→C sem mãe
- T07.03: matriz sem cria move sozinha
- T07.04: cria ao pé isolada rejeitada
- T07.05: origem=destino rejeitada
- T07.06: falha parcial reverte
- T07.07: reenvio e concorrência não duplicam.

## Evolução v1.1 (18/12/2026) — Movimentação visual entre pastos (Drag and Drop)
Adicionar ao módulo `/movimentacoes` a aba **Movimentação visual entre pastos** (preservando integralmente a listagem tabular, o formulário tradicional `Nova movimentação` e o histórico existente), com interface em duas colunas lado a lado estilo Kanban em total conformidade com a skill **Brasa Design System**:
- **Seletores independentes pesquisáveis (`Searchable Combobox`):** exibição inequívoca `FAZENDA — PASTO` por ID interno (evitando ambiguidade entre fazendas com pastos homônimos), carregamento eficiente restrito ao pasto selecionado (com paginação incremental acima de `1.000` animais e busca em lote de referências maternas sem consultas N+1), inversão rápida entre colunas e bloqueio quando origem e destino forem iguais ou destino inativo.
- **Cartões de alta densidade visual com agrupamento de crias ao pé:** cartões compactos de duas linhas (`~47px` de altura) exibindo identificação operacional curta, raça, categoria, sexo, badge de crias ao pé com expansão discreta e alternativa acessível por botão/teclado ao Drag and Drop; diferenciação por faixas + badges textuais (sem depender exclusivamente de cor); contadores por coluna em `--f-numeros` (`tabular-nums`) incluindo todas as crias agrupadas.
- **Arraste bidirecional, confirmação obrigatória e reconciliação segura:** arraste permitido nos dois sentidos com destaque da zona de soltura e rolagem automática nas bordas; modal compacto de confirmação prévia (animal, origem, destino, data atual, total envolvido e crias acompanhantes) sem qualquer escrita prévia; reutilização estrita da RPC `ger_registrar_movimentacao` (atomicidade, locks, RLS, idempotência e bloqueio de cria ao pé isolada) e verificação automática de estado por `chave_idempotencia` em caso de timeout ou falha de comunicação.
- **Escalabilidade e homologação (`T01`–`T32`):** lista virtualizada compatível com Drag and Drop validada até `5.000` animais por pasto, pesquisa independente por coluna com debounce (incluindo localização de crias agrupadas) e relatório consolidado em [`GER_SPEC07_MOVIMENTACAO_VISUAL_REPORT.md`](./GER_SPEC07_MOVIMENTACAO_VISUAL_REPORT.md).

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_08_Historico_Vacinacao.md

# GER — SPEC-08 — Histórico de vacinação

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 07 (homologada)

## Objetivo e implementação
Criar tabela de aplicações com animal_id, vacina_id, data completa, operador e timestamp de registro. Tela permite selecionar qualquer animal pelo ID e identificação de campo, inclusive macho, cria, solteiro e matriz; selecionar vacina cadastrada e data de aplicação. Listar histórico individual em ordem cronológica. Validar data não futura e não anterior ao nascimento completo conhecido; permitir aplicações repetidas legítimas em datas distintas. Proteger contra reenvio acidental sem impedir doses legítimas no mesmo dia (confirmar duplicidade aparente). Não confundir mãe e cria que compartilham número de referência. Histórico permanece após desmame, promoção e transferência. Não criar alertas, agenda ou previsão. Correções de histórico devem ser rastreáveis; não apagar silenciosamente.

## Critérios de aceite e testes específicos
- T08.01: Vacinar mãe e cria separadamente
- T08.02: histórico preservado após promoção e movimento
- T08.03: data futura rejeitada
- T08.04: reenvio não duplica
- T08.05: usuário sem permissão não registra via API
- T08.06: vacina referenciada não perde identificação.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.


---

# Arquivo: GER_SPECS/specs/GER_SPEC_09_Consultas_Rastreabilidade.md

# GER — SPEC-09 — Consultas e rastreabilidade

Versão 1.0 | 11/12/2026 | Estado: especificada, não executada

**Dependência:** 08 (homologada)

## Objetivo e implementação
Criar tela de consulta consolidada com pesquisa por número de matriz, referência materna, ID, sexo, categoria, raça, pasto e fazenda. Exibir ficha individual, mãe e crias, status com/sem bezerro ao pé, localização atual, nascimentos, desmames, movimentações e vacinações. Distinguir datas parciais e eventos legados; não inferir idade quando ano ausente. Contagens por pasto e categoria sem duplicar animais (matriz com cria conta como uma matriz e uma cria). Consulta é somente leitura; não concede permissões de alteração nos módulos de origem. Definir projeções autorizadas para a tela, sem expor dados administrativos. Paginação e filtros no servidor, índices adequados, evitar N+1. Validar jornada completa e documentação de implantação, backup e restauração em ambiente de teste; preparar roteiro de homologação do Rogério.

## Critérios de aceite e testes específicos
- T09.01: Busca por número materno retorna animais distintos
- T09.02: contagens conferem com banco
- T09.03: histórico completo após promoção
- T09.04: filtros e paginação corretos
- T09.05: consulta não permite escrita
- T09.06: usuário sem tela não acessa API
- T09.07: regressão de todas as SPECs
- T09.08: jornada cadastro→parto→desmame→transferência→vacina validada.

## Protocolo obrigatório de execução
- Ler README, regras, modelo de dados e status do GER; auditar o código e migrations existentes. Preservar trabalho válido.
- Localizar e ler integralmente a skill de frontend instalada no Antigravity antes de criar ou alterar qualquer interface. Se ausente, bloquear trabalho visual. Não impor estilo paralelo. Documentar evidência de conformidade.
- React + TypeScript, Supabase Auth/PostgreSQL. Usar dados reais, validação cliente e servidor, estados de carregamento, vazio e erro, acessibilidade e adaptação às resoluções desktop (Desktop Only).
- Confirmar projeto Supabase de desenvolvimento antes de alterações remotas. Não executar mudanças destrutivas ou produção sem autorização. Consultar documentação atual do Supabase e CLI antes de implementar. Migrations versionadas, tipagem regenerada, constraints e índices de FK; testar em ambiente isolado.
- RLS e grants mínimos em toda tabela exposta; negar por padrão. Autorizar pelo status ATIVO e permissão de tela consultados no banco, não por metadados editáveis nem somente pelo JWT. Proteger rotas, RPCs e consultas; nunca expor service_role. Funções privilegiadas somente quando necessárias, com autorização explícita, search_path fixo e grants restritos. Views não devem contornar RLS.
- Operações compostas em transação curta, com locks consistentes e proteção contra reenvio; não confiar em múltiplas chamadas do browser para manter integridade. Não apagar históricos.
- Executar apenas esta SPEC. Testar build, TypeScript, regressão, RLS com usuários reais de teste e acesso direto à API, além dos cenários específicos. Não declarar PASS sem evidência.
- Entregar relatório com arquivos, migrations, ambiente, testes PASS/FAIL/BLOCKED/NOT RUN, evidências, riscos e instruções de homologação. Atualizar GER_STATUS_ATUAL.md. Não avançar sem autorização expressa; falhas críticas e testes obrigatórios pendentes bloqueiam homologação.
