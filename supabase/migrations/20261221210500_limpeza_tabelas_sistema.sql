-- GER — Tela de Limpeza de Dados em Configurações (Somente Administradores)
-- Permite selecionar quais tabelas de cadastros e operacionais terão todos os registros excluídos,
-- preservando integralmente usuários, perfis, telas, permissões e auditoria.

-- 1. Cadastrar tela LIMPEZA_DADOS no catálogo (somente_admin = true)
insert into public.telas (codigo, nome, rota, descricao, implementada, somente_admin, ordem)
values (
  'LIMPEZA_DADOS',
  'Limpeza de dados',
  '/configuracoes/limpeza-dados',
  'Exclusão seletiva e auditada de registros de tabelas de cadastros e operacionais (exclusivo para administradores).',
  true,
  true,
  35
)
on conflict (codigo) do update
  set nome = excluded.nome,
      rota = excluded.rota,
      descricao = excluded.descricao,
      implementada = excluded.implementada,
      somente_admin = excluded.somente_admin,
      ordem = excluded.ordem;

-- 2. Expandir eventos auditáveis em public.auditoria_acesso
do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'auditoria_acesso_evento_check'
      and conrelid = 'public.auditoria_acesso'::regclass
  ) then
    alter table public.auditoria_acesso
      drop constraint auditoria_acesso_evento_check;
  end if;
end $$;

alter table public.auditoria_acesso
  add constraint auditoria_acesso_evento_check check (
    evento in (
      'BOOTSTRAP_ADMIN',
      'APROVACAO_USUARIO',
      'ATUALIZACAO_USUARIO',
      'BLOQUEIO_USUARIO',
      'REATIVACAO_USUARIO',
      'CRIACAO_PERFIL',
      'EDICAO_PERFIL',
      'EXCLUSAO_PERFIL',
      'TROCA_SENHA_OBRIGATORIA',
      'CRIACAO_PASTO',
      'EDICAO_PASTO',
      'INATIVACAO_PASTO',
      'REATIVACAO_PASTO',
      'CRIACAO_RACA',
      'EDICAO_RACA',
      'INATIVACAO_RACA',
      'REATIVACAO_RACA',
      'CRIACAO_VACINA',
      'EDICAO_VACINA',
      'INATIVACAO_VACINA',
      'REATIVACAO_VACINA',
      'CRIACAO_ANIMAL',
      'EDICAO_ANIMAL',
      'CRIACAO_MATRIZ',
      'PROMOCAO_MATRIZ',
      'CONFIGURACAO_CONTADOR_MATRIZ',
      'BAIXA_MATRIZ',
      'REVERSAO_BAIXA_MATRIZ',
      'BAIXA_SOLTEIRO',
      'REVERSAO_BAIXA_SOLTEIRO',
      'REGISTRO_NASCIMENTO',
      'CRIACAO_CRIA_LEGADA',
      'REGISTRO_DESMAME',
      'REGISTRO_MOVIMENTACAO',
      'REGISTRO_VACINACAO',
      'CORRECAO_VACINACAO',
      'LIMPEZA_TABELAS_SISTEMA'
    )
  );

-- 3. RPC de leitura das contagens atuais das tabelas permitidas (exclusiva para admins)
create or replace function private.listar_resumo_limpeza_dados()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_contadores jsonb;
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso negado: apenas administradores podem consultar o resumo de limpeza de dados.'
      using errcode = '42501';
  end if;

  select jsonb_build_object(
    'pastos', (select count(*)::bigint from public.pastos),
    'racas', (select count(*)::bigint from public.racas),
    'vacinas', (select count(*)::bigint from public.vacinas),
    'animais', (select count(*)::bigint from public.animais),
    'partos', (select count(*)::bigint from public.partos),
    'crias_parto', (select count(*)::bigint from public.crias_parto),
    'desmames', (select count(*)::bigint from public.desmames),
    'movimentacoes', (select count(*)::bigint from public.movimentacoes),
    'aplicacoes_vacina', (select count(*)::bigint from public.aplicacoes_vacina),
    'contador_matriz', coalesce((select ultimo_numero from public.contador_matriz where chave = 'GLOBAL'), 0),
    'contador_animal', coalesce((select ultimo_numero from private.contador_animal where chave = 'GLOBAL'), 0)
  )
    into v_contadores;

  return v_contadores;
end;
$$;

create or replace function public.ger_listar_resumo_limpeza_dados()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.listar_resumo_limpeza_dados();
$$;

revoke all on function private.listar_resumo_limpeza_dados() from public, anon, authenticated;
grant execute on function private.listar_resumo_limpeza_dados() to authenticated;
revoke all on function public.ger_listar_resumo_limpeza_dados() from public, anon;
grant execute on function public.ger_listar_resumo_limpeza_dados() to authenticated;

-- 4. RPC transacional de exclusão seletiva de tabelas de cadastros e operacionais (exclusiva para admins)
create or replace function private.limpar_tabelas_sistema(
  p_tabelas text[],
  p_confirmacao text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_permitidas constant text[] := array[
    'pastos',
    'racas',
    'vacinas',
    'animais',
    'partos',
    'desmames',
    'movimentacoes',
    'aplicacoes_vacina'
  ];
  v_tabelas text[];
  v_invalida text;
  v_excluidos jsonb := '{}'::jsonb;
  v_truncate_targets text[] := array[]::text[];
  v_count bigint := 0;
  v_crias_parto_count bigint := 0;
  v_total_excluido bigint := 0;
  v_contadores_zerados boolean := false;
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso negado: apenas administradores podem executar a limpeza de dados do sistema.'
      using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Usuário autenticado obrigatório para executar esta operação.'
      using errcode = '42501';
  end if;

  if pg_catalog.upper(pg_catalog.btrim(coalesce(p_confirmacao, ''))) <> 'EXCLUIR' then
    raise exception 'Confirmação inválida. Digite EXCLUIR exatamente para confirmar a exclusão definitiva.'
      using errcode = '22023';
  end if;

  select array_agg(distinct pg_catalog.lower(pg_catalog.btrim(t)) order by pg_catalog.lower(pg_catalog.btrim(t)))
    into v_tabelas
    from unnest(coalesce(p_tabelas, array[]::text[])) as t
   where pg_catalog.btrim(coalesce(t, '')) <> '';

  if v_tabelas is null or array_length(v_tabelas, 1) is null then
    raise exception 'Selecione ao menos uma tabela para limpeza.'
      using errcode = '22023';
  end if;

  select t
    into v_invalida
    from unnest(v_tabelas) as t
   where not (t = any(v_permitidas))
   limit 1;

  if v_invalida is not null then
    raise exception 'A tabela "%" não é permitida na rotina de limpeza (tabelas de usuários, permissões e auditoria são protegidas).',
      v_invalida
      using errcode = '22023';
  end if;

  -- Validar dependências obrigatórias (ON DELETE RESTRICT)
  if ('pastos' = any(v_tabelas)) and not ('animais' = any(v_tabelas) and 'movimentacoes' = any(v_tabelas)) then
    raise exception 'Para excluir Pastos, selecione também Animais e Movimentações (e seus dependentes).'
      using errcode = '23514';
  end if;

  if ('racas' = any(v_tabelas)) and not ('animais' = any(v_tabelas)) then
    raise exception 'Para excluir Raças, selecione também Animais (e seus dependentes).'
      using errcode = '23514';
  end if;

  if ('vacinas' = any(v_tabelas)) and not ('aplicacoes_vacina' = any(v_tabelas)) then
    raise exception 'Para excluir Vacinas, selecione também Vacinações.'
      using errcode = '23514';
  end if;

  if ('animais' = any(v_tabelas)) and not (
    'partos' = any(v_tabelas)
    and 'desmames' = any(v_tabelas)
    and 'movimentacoes' = any(v_tabelas)
    and 'aplicacoes_vacina' = any(v_tabelas)
  ) then
    raise exception 'Para excluir Animais, selecione também Nascimentos (Partos), Desmames, Movimentações e Vacinações.'
      using errcode = '23514';
  end if;

  -- Serializar operações concorrentes de limpeza
  perform pg_advisory_xact_lock(hashtext('ger_limpeza_tabelas_sistema'));

  -- Contar registros antes e montar lista explícita de TRUNCATE (sem CASCADE).
  -- TRUNCATE evita o bloqueio de pg_safeupdate ("DELETE requires a WHERE clause")
  -- e remove FKs autorreferenciadas (animais.mae_id) de forma atômica.
  if 'aplicacoes_vacina' = any(v_tabelas) then
    select count(*)::bigint into v_count from public.aplicacoes_vacina;
    v_excluidos := v_excluidos || jsonb_build_object('aplicacoes_vacina', v_count);
    v_total_excluido := v_total_excluido + v_count;
    v_truncate_targets := array_append(v_truncate_targets, 'public.aplicacoes_vacina');
  end if;

  if 'movimentacoes' = any(v_tabelas) then
    select count(*)::bigint into v_count from public.movimentacoes;
    v_excluidos := v_excluidos || jsonb_build_object('movimentacoes', v_count);
    v_total_excluido := v_total_excluido + v_count;
    v_truncate_targets := array_append(v_truncate_targets, 'public.movimentacoes');
  end if;

  if 'desmames' = any(v_tabelas) then
    select count(*)::bigint into v_count from public.desmames;
    v_excluidos := v_excluidos || jsonb_build_object('desmames', v_count);
    v_total_excluido := v_total_excluido + v_count;
    v_truncate_targets := array_append(v_truncate_targets, 'public.desmames');
  end if;

  if 'partos' = any(v_tabelas) then
    select count(*)::bigint into v_crias_parto_count from public.crias_parto;
    select count(*)::bigint into v_count from public.partos;
    v_excluidos := v_excluidos || jsonb_build_object(
      'partos', v_count,
      'crias_parto', v_crias_parto_count
    );
    v_total_excluido := v_total_excluido + v_count + v_crias_parto_count;
    v_truncate_targets := array_append(v_truncate_targets, 'public.crias_parto');
    v_truncate_targets := array_append(v_truncate_targets, 'public.partos');
  end if;

  if 'animais' = any(v_tabelas) then
    select count(*)::bigint into v_count from public.animais;
    v_excluidos := v_excluidos || jsonb_build_object('animais', v_count);
    v_total_excluido := v_total_excluido + v_count;
    v_truncate_targets := array_append(v_truncate_targets, 'public.animais');
  end if;

  if 'vacinas' = any(v_tabelas) then
    select count(*)::bigint into v_count from public.vacinas;
    v_excluidos := v_excluidos || jsonb_build_object('vacinas', v_count);
    v_total_excluido := v_total_excluido + v_count;
    v_truncate_targets := array_append(v_truncate_targets, 'public.vacinas');
  end if;

  if 'racas' = any(v_tabelas) then
    select count(*)::bigint into v_count from public.racas;
    v_excluidos := v_excluidos || jsonb_build_object('racas', v_count);
    v_total_excluido := v_total_excluido + v_count;
    v_truncate_targets := array_append(v_truncate_targets, 'public.racas');
  end if;

  if 'pastos' = any(v_tabelas) then
    select count(*)::bigint into v_count from public.pastos;
    v_excluidos := v_excluidos || jsonb_build_object('pastos', v_count);
    v_total_excluido := v_total_excluido + v_count;
    v_truncate_targets := array_append(v_truncate_targets, 'public.pastos');
  end if;

  if array_length(v_truncate_targets, 1) > 0 then
    execute 'truncate table ' || array_to_string(v_truncate_targets, ', ');
  end if;

  if 'animais' = any(v_tabelas) then
    -- Zerar automaticamente os contadores sequenciais de Animais e Matrizes
    update public.contador_matriz
       set ultimo_numero = 0,
           updated_by = v_uid,
           updated_at = pg_catalog.now()
     where chave = 'GLOBAL';

    update private.contador_animal
       set ultimo_numero = 0,
           updated_at = pg_catalog.now()
     where chave = 'GLOBAL';

    v_contadores_zerados := true;
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    'ADMIN_UI',
    'LIMPEZA_TABELAS_SISTEMA',
    jsonb_build_object(
      'entidade', 'SISTEMA',
      'tabelas', to_jsonb(v_tabelas),
      'excluidos', v_excluidos,
      'total_excluido', v_total_excluido,
      'contadores_zerados', v_contadores_zerados
    )
  );

  return jsonb_build_object(
    'tabelas', to_jsonb(v_tabelas),
    'excluidos', v_excluidos,
    'total_excluido', v_total_excluido,
    'contadores_zerados', v_contadores_zerados
  );
end;
$$;

create or replace function public.ger_limpar_tabelas_sistema(
  p_tabelas text[],
  p_confirmacao text
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.limpar_tabelas_sistema(p_tabelas, p_confirmacao);
$$;

revoke all on function private.limpar_tabelas_sistema(text[], text) from public, anon, authenticated;
grant execute on function private.limpar_tabelas_sistema(text[], text) to authenticated;
revoke all on function public.ger_limpar_tabelas_sistema(text[], text) from public, anon;
grant execute on function public.ger_limpar_tabelas_sistema(text[], text) to authenticated;

notify pgrst, 'reload schema';
