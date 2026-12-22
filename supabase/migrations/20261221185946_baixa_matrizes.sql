-- GER — Baixa de Matrizes (Abate, Morte, Descarte) com preservação histórica e reversão

-- 1. Colunas de baixa/situação em public.animais
alter table public.animais
  add column if not exists ativo boolean not null default true,
  add column if not exists tipo_baixa text null,
  add column if not exists data_baixa date null,
  add column if not exists observacao_baixa text null,
  add column if not exists baixa_registrada_por uuid null references public.usuarios(id) on delete restrict,
  add column if not exists baixa_registrada_em timestamptz null;

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'animais_tipo_baixa_check'
      and conrelid = 'public.animais'::regclass
  ) then
    alter table public.animais drop constraint animais_tipo_baixa_check;
  end if;

  if exists (
    select 1
    from pg_constraint
    where conname = 'animais_baixa_consistencia_check'
      and conrelid = 'public.animais'::regclass
  ) then
    alter table public.animais drop constraint animais_baixa_consistencia_check;
  end if;
end $$;

alter table public.animais
  add constraint animais_tipo_baixa_check
    check (tipo_baixa is null or tipo_baixa in ('ABATE', 'MORTE', 'DESCARTE'));

alter table public.animais
  add constraint animais_baixa_consistencia_check
    check (
      (
        ativo = true
        and tipo_baixa is null
        and data_baixa is null
        and observacao_baixa is null
        and baixa_registrada_por is null
        and baixa_registrada_em is null
      )
      or (
        ativo = false
        and tipo_baixa is not null
        and data_baixa is not null
      )
    );

create index if not exists idx_animais_categoria_ativo
  on public.animais (categoria, ativo);

create index if not exists idx_animais_baixa_registrada_por
  on public.animais (baixa_registrada_por)
  where baixa_registrada_por is not null;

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
      'REGISTRO_NASCIMENTO',
      'CRIACAO_CRIA_LEGADA',
      'REGISTRO_DESMAME',
      'REGISTRO_MOVIMENTACAO',
      'REGISTRO_VACINACAO',
      'CORRECAO_VACINACAO'
    )
  );

-- 3. RPC para registrar baixa de matriz (ABATE, MORTE, DESCARTE)
create or replace function private.registrar_baixa_matriz(
  p_animal_id uuid,
  p_tipo_baixa text,
  p_data_baixa date,
  p_observacao text default null
)
returns public.animais
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_hoje date := (pg_catalog.now() at time zone 'America/Sao_Paulo')::date;
  v_tipo text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_tipo_baixa, '')));
  v_obs text := nullif(pg_catalog.btrim(coalesce(p_observacao, '')), '');
  v_animal public.animais;
begin
  if not private.usuario_tem_tela('MATRIZES') then
    raise exception 'Acesso negado para registrar baixa de matriz.' using errcode = '42501';
  end if;

  if p_animal_id is null then
    raise exception 'Informe a matriz que será baixada.' using errcode = '22023';
  end if;

  if v_tipo not in ('ABATE', 'MORTE', 'DESCARTE') then
    raise exception 'Tipo de baixa inválido. Informe Abate, Morte ou Descarte.' using errcode = '22023';
  end if;

  if p_data_baixa is null then
    raise exception 'Informe a data da ocorrência.' using errcode = '22023';
  end if;

  if p_data_baixa > v_hoje then
    raise exception 'A data da baixa não pode ser futura (referência atual: %).',
      pg_catalog.to_char(v_hoje, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  select *
    into v_animal
    from public.animais
   where id = p_animal_id
   for update;

  if not found then
    raise exception 'Matriz não encontrada.' using errcode = 'P0002';
  end if;

  if v_animal.categoria <> 'MATRIZ' then
    raise exception 'Apenas animais da categoria Matriz podem receber baixa nesta tela.' using errcode = '23514';
  end if;

  if not v_animal.ativo then
    raise exception 'Esta matriz já está baixada (%). Reverta a baixa antes de registrar outra.',
      v_animal.tipo_baixa
      using errcode = '23514';
  end if;

  update public.animais
     set ativo = false,
         tipo_baixa = v_tipo,
         data_baixa = p_data_baixa,
         observacao_baixa = v_obs,
         baixa_registrada_por = v_uid,
         baixa_registrada_em = pg_catalog.now(),
         updated_by = v_uid,
         updated_at = pg_catalog.now()
   where id = p_animal_id
   returning * into v_animal;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    case when v_uid is null then 'SISTEMA' else 'ADMIN_UI' end,
    'BAIXA_MATRIZ',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'ANIMAL',
      'registro_id', v_animal.id,
      'numero_matriz', v_animal.numero_matriz,
      'codigo_identificacao', v_animal.codigo_identificacao,
      'tipo_baixa', v_tipo,
      'data_baixa', p_data_baixa,
      'observacao', v_obs
    ))
  );

  return v_animal;
end;
$$;

create or replace function public.ger_registrar_baixa_matriz(
  p_animal_id uuid,
  p_tipo_baixa text,
  p_data_baixa date,
  p_observacao text default null
)
returns public.animais
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return private.registrar_baixa_matriz(
    p_animal_id,
    p_tipo_baixa,
    p_data_baixa,
    p_observacao
  );
end;
$$;

revoke all on function private.registrar_baixa_matriz(uuid, text, date, text) from public, anon;
grant execute on function private.registrar_baixa_matriz(uuid, text, date, text) to authenticated;
revoke all on function public.ger_registrar_baixa_matriz(uuid, text, date, text) from public, anon;
grant execute on function public.ger_registrar_baixa_matriz(uuid, text, date, text) to authenticated;

-- 4. RPC para reverter baixa de matriz (qualquer usuário com acesso a MATRIZES)
create or replace function private.reverter_baixa_matriz(
  p_animal_id uuid,
  p_observacao text default null
)
returns public.animais
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_obs text := nullif(pg_catalog.btrim(coalesce(p_observacao, '')), '');
  v_animal public.animais;
  v_tipo_anterior text;
  v_data_anterior date;
  v_obs_anterior text;
begin
  if not private.usuario_tem_tela('MATRIZES') then
    raise exception 'Acesso negado para reverter baixa de matriz.' using errcode = '42501';
  end if;

  if p_animal_id is null then
    raise exception 'Informe a matriz que será reativada.' using errcode = '22023';
  end if;

  select *
    into v_animal
    from public.animais
   where id = p_animal_id
   for update;

  if not found then
    raise exception 'Matriz não encontrada.' using errcode = 'P0002';
  end if;

  if v_animal.categoria <> 'MATRIZ' then
    raise exception 'Apenas animais da categoria Matriz podem ter baixa revertida nesta tela.' using errcode = '23514';
  end if;

  if v_animal.ativo then
    raise exception 'Esta matriz já está ativa.' using errcode = '23514';
  end if;

  v_tipo_anterior := v_animal.tipo_baixa;
  v_data_anterior := v_animal.data_baixa;
  v_obs_anterior := v_animal.observacao_baixa;

  update public.animais
     set ativo = true,
         tipo_baixa = null,
         data_baixa = null,
         observacao_baixa = null,
         baixa_registrada_por = null,
         baixa_registrada_em = null,
         updated_by = v_uid,
         updated_at = pg_catalog.now()
   where id = p_animal_id
   returning * into v_animal;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    case when v_uid is null then 'SISTEMA' else 'ADMIN_UI' end,
    'REVERSAO_BAIXA_MATRIZ',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'ANIMAL',
      'registro_id', v_animal.id,
      'numero_matriz', v_animal.numero_matriz,
      'codigo_identificacao', v_animal.codigo_identificacao,
      'tipo_baixa_anterior', v_tipo_anterior,
      'data_baixa_anterior', v_data_anterior,
      'observacao_baixa_anterior', v_obs_anterior,
      'observacao_reversao', v_obs
    ))
  );

  return v_animal;
end;
$$;

create or replace function public.ger_reverter_baixa_matriz(
  p_animal_id uuid,
  p_observacao text default null
)
returns public.animais
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return private.reverter_baixa_matriz(
    p_animal_id,
    p_observacao
  );
end;
$$;

revoke all on function private.reverter_baixa_matriz(uuid, text) from public, anon;
grant execute on function private.reverter_baixa_matriz(uuid, text) to authenticated;
revoke all on function public.ger_reverter_baixa_matriz(uuid, text) from public, anon;
grant execute on function public.ger_reverter_baixa_matriz(uuid, text) to authenticated;

-- 5. Excluir matrizes baixadas do seletor de mães em Nascimentos
create or replace function private.listar_maes_seletor_nascimentos()
returns table (
  id uuid,
  codigo_identificacao text,
  categoria text,
  numero_matriz integer,
  mes_matriz smallint,
  ano_matriz smallint,
  raca_id uuid,
  pasto_id uuid,
  dia_nascimento smallint,
  mes_nascimento smallint,
  crias_ao_pe_count bigint,
  total_crias_count bigint,
  com_bezerro_ao_pe boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.usuario_tem_tela('NASCIMENTOS') then
    raise exception 'Acesso negado ao seletor de mães de nascimentos.' using errcode = '42501';
  end if;

  return query
  with contagens as (
    select
      c.mae_id,
      count(*) filter (where c.categoria = 'BEZERRO_AO_PE') as crias_ao_pe_count,
      count(*) as total_crias_count
    from public.animais c
    where c.mae_id is not null
    group by c.mae_id
  )
  select
    m.id,
    m.codigo_identificacao,
    m.categoria,
    m.numero_matriz,
    m.mes_matriz,
    m.ano_matriz,
    m.raca_id,
    m.pasto_id,
    m.dia_nascimento,
    m.mes_nascimento,
    coalesce(ct.crias_ao_pe_count, 0)::bigint as crias_ao_pe_count,
    coalesce(ct.total_crias_count, 0)::bigint as total_crias_count,
    (coalesce(ct.crias_ao_pe_count, 0) > 0) as com_bezerro_ao_pe
  from public.animais m
  left join contagens ct on ct.mae_id = m.id
  where m.sexo = 'F'
    and m.categoria in ('MATRIZ', 'SOLTEIRO')
    and m.ativo = true
  order by
    case when m.categoria = 'MATRIZ' then 0 else 1 end asc,
    m.numero_matriz asc nulls last,
    m.created_at desc;
end;
$$;

-- 6. Atualizar resumo consolidado de Consultas para contar apenas animais ativos nos totais do rebanho
create or replace function private.resumo_consultas_rebanho()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_totais jsonb;
  v_por_pasto jsonb;
  v_por_fazenda jsonb;
  v_eventos jsonb;
begin
  if not private.usuario_tem_tela('CONSULTAS') then
    raise exception 'Acesso negado ao resumo consolidado do rebanho.' using errcode = '42501';
  end if;

  with crias_ao_pe_por_mae as (
    select
      c.mae_id,
      count(*)::integer as crias_ao_pe_count
    from public.animais c
    where c.mae_id is not null
      and c.categoria = 'BEZERRO_AO_PE'
      and c.ativo = true
    group by c.mae_id
  ),
  animais_base as (
    select
      a.id,
      a.categoria,
      a.sexo,
      a.pasto_id,
      coalesce(cap.crias_ao_pe_count, 0) as crias_ao_pe_count
    from public.animais a
    left join crias_ao_pe_por_mae cap on cap.mae_id = a.id
    where a.ativo = true
  )
  select jsonb_build_object(
    'total_animais', count(*)::integer,
    'matrizes', count(*) filter (where categoria = 'MATRIZ')::integer,
    'matrizes_com_bezerro_ao_pe', count(*) filter (where categoria = 'MATRIZ' and crias_ao_pe_count > 0)::integer,
    'matrizes_sem_bezerro_ao_pe', count(*) filter (where categoria = 'MATRIZ' and crias_ao_pe_count = 0)::integer,
    'bezerros_ao_pe', count(*) filter (where categoria = 'BEZERRO_AO_PE')::integer,
    'solteiros', count(*) filter (where categoria = 'SOLTEIRO')::integer,
    'femeas', count(*) filter (where sexo = 'F')::integer,
    'machos', count(*) filter (where sexo = 'M')::integer
  )
    into v_totais
    from animais_base;

  with crias_ao_pe_por_mae as (
    select
      c.mae_id,
      count(*)::integer as crias_ao_pe_count
    from public.animais c
    where c.mae_id is not null
      and c.categoria = 'BEZERRO_AO_PE'
      and c.ativo = true
    group by c.mae_id
  ),
  animais_base as (
    select
      a.id,
      a.categoria,
      a.sexo,
      a.pasto_id,
      coalesce(cap.crias_ao_pe_count, 0) as crias_ao_pe_count
    from public.animais a
    left join crias_ao_pe_por_mae cap on cap.mae_id = a.id
    where a.ativo = true
  ),
  por_pasto_agg as (
    select
      p.id as pasto_id,
      p.nome as pasto_nome,
      p.fazenda,
      p.ativo as pasto_ativo,
      count(ab.id)::integer as total_animais,
      count(ab.id) filter (where ab.categoria = 'MATRIZ')::integer as matrizes,
      count(ab.id) filter (where ab.categoria = 'MATRIZ' and ab.crias_ao_pe_count > 0)::integer as matrizes_com_bezerro_ao_pe,
      count(ab.id) filter (where ab.categoria = 'BEZERRO_AO_PE')::integer as bezerros_ao_pe,
      count(ab.id) filter (where ab.categoria = 'SOLTEIRO')::integer as solteiros
    from public.pastos p
    left join animais_base ab on ab.pasto_id = p.id
    group by p.id, p.nome, p.fazenda, p.ativo
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'pasto_id', pp.pasto_id,
        'pasto_nome', pp.pasto_nome,
        'fazenda', pp.fazenda,
        'pasto_ativo', pp.pasto_ativo,
        'total_animais', pp.total_animais,
        'matrizes', pp.matrizes,
        'matrizes_com_bezerro_ao_pe', pp.matrizes_com_bezerro_ao_pe,
        'bezerros_ao_pe', pp.bezerros_ao_pe,
        'solteiros', pp.solteiros
      )
      order by pp.pasto_ativo desc, pp.fazenda asc, pp.pasto_nome asc
    ),
    '[]'::jsonb
  )
    into v_por_pasto
    from por_pasto_agg pp;

  with crias_ao_pe_por_mae as (
    select
      c.mae_id,
      count(*)::integer as crias_ao_pe_count
    from public.animais c
    where c.mae_id is not null
      and c.categoria = 'BEZERRO_AO_PE'
      and c.ativo = true
    group by c.mae_id
  ),
  animais_base as (
    select
      a.id,
      a.categoria,
      a.pasto_id,
      coalesce(cap.crias_ao_pe_count, 0) as crias_ao_pe_count
    from public.animais a
    left join crias_ao_pe_por_mae cap on cap.mae_id = a.id
    where a.ativo = true
  ),
  por_fazenda_agg as (
    select
      p.fazenda,
      count(distinct p.id)::integer as total_pastos,
      count(ab.id)::integer as total_animais,
      count(ab.id) filter (where ab.categoria = 'MATRIZ')::integer as matrizes,
      count(ab.id) filter (where ab.categoria = 'MATRIZ' and ab.crias_ao_pe_count > 0)::integer as matrizes_com_bezerro_ao_pe,
      count(ab.id) filter (where ab.categoria = 'BEZERRO_AO_PE')::integer as bezerros_ao_pe,
      count(ab.id) filter (where ab.categoria = 'SOLTEIRO')::integer as solteiros
    from public.pastos p
    left join animais_base ab on ab.pasto_id = p.id
    group by p.fazenda
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'fazenda', pf.fazenda,
        'total_pastos', pf.total_pastos,
        'total_animais', pf.total_animais,
        'matrizes', pf.matrizes,
        'matrizes_com_bezerro_ao_pe', pf.matrizes_com_bezerro_ao_pe,
        'bezerros_ao_pe', pf.bezerros_ao_pe,
        'solteiros', pf.solteiros
      )
      order by pf.fazenda asc
    ),
    '[]'::jsonb
  )
    into v_por_fazenda
    from por_fazenda_agg pf;

  select jsonb_build_object(
    'partos', (select count(*)::integer from public.partos),
    'desmames', (select count(*)::integer from public.desmames),
    'movimentacoes_operacoes', (select count(distinct operacao_id)::integer from public.movimentacoes),
    'movimentacoes_registros', (select count(*)::integer from public.movimentacoes),
    'aplicacoes_vacina_ativas', (select count(*)::integer from public.aplicacoes_vacina where status = 'ATIVA'),
    'aplicacoes_vacina_retificadas', (select count(*)::integer from public.aplicacoes_vacina where status = 'RETIFICADA')
  )
    into v_eventos;

  return jsonb_build_object(
    'totais_gerais', v_totais,
    'por_pasto', v_por_pasto,
    'por_fazenda', v_por_fazenda,
    'eventos_totais', v_eventos
  );
end;
$$;
