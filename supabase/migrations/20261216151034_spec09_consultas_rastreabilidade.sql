-- GER — SPEC-09 — Consultas e Rastreabilidade (somente leitura)

-- 1. Ativar tela CONSULTAS no catálogo existente (sem ampliar políticas de escrita nem leitura direta de tabelas brutas)
update public.telas
   set implementada = true,
       descricao = 'Consulta consolidada somente leitura com filtros, contagens por pasto e categoria e rastreabilidade integral do rebanho (SPEC-09).'
 where codigo = 'CONSULTAS';

-- 2. Projeção de filtros disponíveis para a tela CONSULTAS
create or replace function private.listar_filtros_consultas()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_pastos jsonb;
  v_fazendas jsonb;
  v_racas jsonb;
begin
  if not private.usuario_tem_tela('CONSULTAS') then
    raise exception 'Acesso negado aos filtros de consulta consolidada.' using errcode = '42501';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'nome', p.nome,
        'fazenda', p.fazenda,
        'ativo', p.ativo
      )
      order by p.ativo desc, p.fazenda asc, p.nome asc
    ),
    '[]'::jsonb
  )
    into v_pastos
    from public.pastos p;

  select coalesce(
    jsonb_agg(f.fazenda order by f.fazenda asc),
    '[]'::jsonb
  )
    into v_fazendas
    from (
      select distinct p.fazenda
        from public.pastos p
       where btrim(p.fazenda) <> ''
    ) f;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'nome', r.nome,
        'ativo', r.ativo
      )
      order by r.ativo desc, r.nome asc
    ),
    '[]'::jsonb
  )
    into v_racas
    from public.racas r;

  return jsonb_build_object(
    'pastos', v_pastos,
    'fazendas', v_fazendas,
    'racas', v_racas
  );
end;
$$;

-- 3. Projeção agregada por rebanho, pasto e fazenda (sem duplicar animais nem expor dados administrativos)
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

-- 4. Consulta consolidada paginada e filtrada no servidor (zero N+1 e zero duplicação)
create or replace function private.consultar_rebanho(
  p_busca text default null,
  p_numero_matriz integer default null,
  p_ref_materna integer default null,
  p_sexo text default null,
  p_categoria text default null,
  p_raca_id uuid default null,
  p_pasto_id uuid default null,
  p_fazenda text default null,
  p_status_ao_pe text default null,
  p_ordenacao text default 'padrao',
  p_pagina integer default 1,
  p_por_pagina integer default 10
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_busca text := nullif(btrim(coalesce(p_busca, '')), '');
  v_busca_clean text;
  v_sexo text := nullif(upper(btrim(coalesce(p_sexo, ''))), '');
  v_categoria text := nullif(upper(btrim(coalesce(p_categoria, ''))), '');
  v_fazenda text := nullif(lower(btrim(coalesce(p_fazenda, ''))), '');
  v_status_ao_pe text := nullif(upper(btrim(coalesce(p_status_ao_pe, ''))), '');
  v_ordenacao text := coalesce(nullif(lower(btrim(coalesce(p_ordenacao, ''))), ''), 'padrao');
  v_pagina integer := greatest(coalesce(p_pagina, 1), 1);
  v_por_pagina integer := least(greatest(coalesce(p_por_pagina, 10), 1), 50);
  v_offset integer := (v_pagina - 1) * v_por_pagina;
  v_total integer := 0;
  v_total_paginas integer := 1;
  v_itens jsonb := '[]'::jsonb;
begin
  if not private.usuario_tem_tela('CONSULTAS') then
    raise exception 'Acesso negado à consulta consolidada do rebanho.' using errcode = '42501';
  end if;

  if v_busca is not null then
    v_busca_clean := lower(regexp_replace(v_busca, '^#', ''));
  else
    v_busca_clean := null;
  end if;

  if v_sexo is not null and v_sexo not in ('F', 'M') then
    raise exception 'Filtro de sexo inválido na consulta.' using errcode = '22023';
  end if;

  if v_categoria is not null and v_categoria not in ('MATRIZ', 'BEZERRO_AO_PE', 'SOLTEIRO') then
    raise exception 'Filtro de categoria inválido na consulta.' using errcode = '22023';
  end if;

  if v_status_ao_pe is not null and v_status_ao_pe not in ('COM_BEZERRO_AO_PE', 'SEM_BEZERRO_AO_PE') then
    raise exception 'Filtro de status ao pé inválido na consulta.' using errcode = '22023';
  end if;

  with crias_agg as (
    select
      c.mae_id,
      count(*) filter (where c.categoria = 'BEZERRO_AO_PE')::integer as crias_ao_pe_count,
      count(*) filter (where c.categoria <> 'BEZERRO_AO_PE' and c.origem_cadastro = 'NASCIMENTO')::integer as crias_desmamadas_count,
      count(*) filter (where c.categoria <> 'BEZERRO_AO_PE' and c.origem_cadastro = 'LEGADO')::integer as crias_legadas_count,
      count(*)::integer as total_crias_count
    from public.animais c
    where c.mae_id is not null
    group by c.mae_id
  ),
  partos_agg as (
    select
      pt.mae_id,
      count(*)::integer as total_partos_count
    from public.partos pt
    group by pt.mae_id
  ),
  mov_agg as (
    select
      mv.animal_id,
      count(*)::integer as total_movimentacoes_count
    from public.movimentacoes mv
    group by mv.animal_id
  ),
  vac_agg as (
    select
      av.animal_id,
      count(*) filter (where av.status = 'ATIVA')::integer as vacinas_ativas_count,
      count(*) filter (where av.status = 'RETIFICADA')::integer as vacinas_retificadas_count
    from public.aplicacoes_vacina av
    group by av.animal_id
  ),
  nasc_proprio as (
    select
      cp.cria_id,
      pt.id as parto_id,
      pt.data_parto
    from public.crias_parto cp
    join public.partos pt on pt.id = cp.parto_id
  ),
  desm_proprio as (
    select
      d.cria_id,
      d.id as desmame_id,
      d.data_desmame
    from public.desmames d
  ),
  base as (
    select
      a.id,
      a.sexo,
      a.categoria,
      a.origem_cadastro,
      a.numero_matriz,
      a.mes_matriz,
      a.ano_matriz,
      a.dia_nascimento,
      a.mes_nascimento,
      a.mae_id,
      a.raca_id,
      a.pasto_id,
      a.created_at,
      r.nome as raca_nome,
      r.ativo as raca_ativo,
      p.nome as pasto_nome,
      p.fazenda as pasto_fazenda,
      p.ativo as pasto_ativo,
      mae.numero_matriz as mae_numero_matriz,
      mae.categoria as mae_categoria,
      np.parto_id as nascimento_parto_id,
      np.data_parto as data_nascimento_completa,
      case
        when np.data_parto is not null then 'COMPLETA_PARTO'
        when a.dia_nascimento is not null and a.mes_nascimento is not null then 'PARCIAL_DIA_MES'
        else 'DESCONHECIDA_LEGADO'
      end as nascimento_precisao,
      dp.desmame_id,
      dp.data_desmame,
      coalesce(ca.crias_ao_pe_count, 0) as crias_ao_pe_count,
      coalesce(ca.crias_desmamadas_count, 0) as crias_desmamadas_count,
      coalesce(ca.crias_legadas_count, 0) as crias_legadas_count,
      coalesce(ca.total_crias_count, 0) as total_crias_count,
      coalesce(pa.total_partos_count, 0) as total_partos_count,
      coalesce(ma.total_movimentacoes_count, 0) as total_movimentacoes_count,
      coalesce(va.vacinas_ativas_count, 0) as vacinas_ativas_count,
      coalesce(va.vacinas_retificadas_count, 0) as vacinas_retificadas_count
    from public.animais a
    join public.racas r on r.id = a.raca_id
    join public.pastos p on p.id = a.pasto_id
    left join public.animais mae on mae.id = a.mae_id
    left join crias_agg ca on ca.mae_id = a.id
    left join partos_agg pa on pa.mae_id = a.id
    left join mov_agg ma on ma.animal_id = a.id
    left join vac_agg va on va.animal_id = a.id
    left join nasc_proprio np on np.cria_id = a.id
    left join desm_proprio dp on dp.cria_id = a.id
  ),
  filtrados as (
    select b.*
    from base b
    where (p_numero_matriz is null or b.numero_matriz = p_numero_matriz)
      and (p_ref_materna is null or b.mae_numero_matriz = p_ref_materna)
      and (v_sexo is null or b.sexo = v_sexo)
      and (v_categoria is null or b.categoria = v_categoria)
      and (p_raca_id is null or b.raca_id = p_raca_id)
      and (p_pasto_id is null or b.pasto_id = p_pasto_id)
      and (v_fazenda is null or lower(b.pasto_fazenda) = v_fazenda)
      and (
        v_status_ao_pe is null
        or (v_status_ao_pe = 'COM_BEZERRO_AO_PE' and b.categoria = 'MATRIZ' and b.crias_ao_pe_count > 0)
        or (v_status_ao_pe = 'SEM_BEZERRO_AO_PE' and b.categoria = 'MATRIZ' and b.crias_ao_pe_count = 0)
      )
      and (
        v_busca_clean is null
        or lower(b.id::text) like '%' || v_busca_clean || '%'
        or lower(left(b.id::text, 8)) like '%' || v_busca_clean || '%'
        or coalesce(b.numero_matriz::text, '') like '%' || v_busca_clean || '%'
        or coalesce(b.mae_numero_matriz::text, '') like '%' || v_busca_clean || '%'
        or lower(coalesce(b.mae_id::text, '')) like '%' || v_busca_clean || '%'
        or lower(coalesce(left(b.mae_id::text, 8), '')) like '%' || v_busca_clean || '%'
        or lower(b.raca_nome) like '%' || lower(v_busca) || '%'
        or lower(b.pasto_nome) like '%' || lower(v_busca) || '%'
        or lower(b.pasto_fazenda) like '%' || lower(v_busca) || '%'
      )
  )
  select count(*)::integer into v_total from filtrados;

  v_total_paginas := greatest(ceil(v_total::numeric / v_por_pagina::numeric)::integer, 1);
  if v_pagina > v_total_paginas then
    v_pagina := v_total_paginas;
    v_offset := (v_pagina - 1) * v_por_pagina;
  end if;

  with crias_agg as (
    select
      c.mae_id,
      count(*) filter (where c.categoria = 'BEZERRO_AO_PE')::integer as crias_ao_pe_count,
      count(*) filter (where c.categoria <> 'BEZERRO_AO_PE' and c.origem_cadastro = 'NASCIMENTO')::integer as crias_desmamadas_count,
      count(*) filter (where c.categoria <> 'BEZERRO_AO_PE' and c.origem_cadastro = 'LEGADO')::integer as crias_legadas_count,
      count(*)::integer as total_crias_count
    from public.animais c
    where c.mae_id is not null
    group by c.mae_id
  ),
  partos_agg as (
    select
      pt.mae_id,
      count(*)::integer as total_partos_count
    from public.partos pt
    group by pt.mae_id
  ),
  mov_agg as (
    select
      mv.animal_id,
      count(*)::integer as total_movimentacoes_count
    from public.movimentacoes mv
    group by mv.animal_id
  ),
  vac_agg as (
    select
      av.animal_id,
      count(*) filter (where av.status = 'ATIVA')::integer as vacinas_ativas_count,
      count(*) filter (where av.status = 'RETIFICADA')::integer as vacinas_retificadas_count
    from public.aplicacoes_vacina av
    group by av.animal_id
  ),
  nasc_proprio as (
    select
      cp.cria_id,
      pt.id as parto_id,
      pt.data_parto
    from public.crias_parto cp
    join public.partos pt on pt.id = cp.parto_id
  ),
  desm_proprio as (
    select
      d.cria_id,
      d.id as desmame_id,
      d.data_desmame
    from public.desmames d
  ),
  base as (
    select
      a.id,
      a.sexo,
      a.categoria,
      a.origem_cadastro,
      a.numero_matriz,
      a.mes_matriz,
      a.ano_matriz,
      a.dia_nascimento,
      a.mes_nascimento,
      a.mae_id,
      a.raca_id,
      a.pasto_id,
      a.created_at,
      r.nome as raca_nome,
      r.ativo as raca_ativo,
      p.nome as pasto_nome,
      p.fazenda as pasto_fazenda,
      p.ativo as pasto_ativo,
      mae.numero_matriz as mae_numero_matriz,
      mae.categoria as mae_categoria,
      np.parto_id as nascimento_parto_id,
      np.data_parto as data_nascimento_completa,
      case
        when np.data_parto is not null then 'COMPLETA_PARTO'
        when a.dia_nascimento is not null and a.mes_nascimento is not null then 'PARCIAL_DIA_MES'
        else 'DESCONHECIDA_LEGADO'
      end as nascimento_precisao,
      dp.desmame_id,
      dp.data_desmame,
      coalesce(ca.crias_ao_pe_count, 0) as crias_ao_pe_count,
      coalesce(ca.crias_desmamadas_count, 0) as crias_desmamadas_count,
      coalesce(ca.crias_legadas_count, 0) as crias_legadas_count,
      coalesce(ca.total_crias_count, 0) as total_crias_count,
      coalesce(pa.total_partos_count, 0) as total_partos_count,
      coalesce(ma.total_movimentacoes_count, 0) as total_movimentacoes_count,
      coalesce(va.vacinas_ativas_count, 0) as vacinas_ativas_count,
      coalesce(va.vacinas_retificadas_count, 0) as vacinas_retificadas_count
    from public.animais a
    join public.racas r on r.id = a.raca_id
    join public.pastos p on p.id = a.pasto_id
    left join public.animais mae on mae.id = a.mae_id
    left join crias_agg ca on ca.mae_id = a.id
    left join partos_agg pa on pa.mae_id = a.id
    left join mov_agg ma on ma.animal_id = a.id
    left join vac_agg va on va.animal_id = a.id
    left join nasc_proprio np on np.cria_id = a.id
    left join desm_proprio dp on dp.cria_id = a.id
  ),
  filtrados as (
    select b.*
    from base b
    where (p_numero_matriz is null or b.numero_matriz = p_numero_matriz)
      and (p_ref_materna is null or b.mae_numero_matriz = p_ref_materna)
      and (v_sexo is null or b.sexo = v_sexo)
      and (v_categoria is null or b.categoria = v_categoria)
      and (p_raca_id is null or b.raca_id = p_raca_id)
      and (p_pasto_id is null or b.pasto_id = p_pasto_id)
      and (v_fazenda is null or lower(b.pasto_fazenda) = v_fazenda)
      and (
        v_status_ao_pe is null
        or (v_status_ao_pe = 'COM_BEZERRO_AO_PE' and b.categoria = 'MATRIZ' and b.crias_ao_pe_count > 0)
        or (v_status_ao_pe = 'SEM_BEZERRO_AO_PE' and b.categoria = 'MATRIZ' and b.crias_ao_pe_count = 0)
      )
      and (
        v_busca_clean is null
        or lower(b.id::text) like '%' || v_busca_clean || '%'
        or lower(left(b.id::text, 8)) like '%' || v_busca_clean || '%'
        or coalesce(b.numero_matriz::text, '') like '%' || v_busca_clean || '%'
        or coalesce(b.mae_numero_matriz::text, '') like '%' || v_busca_clean || '%'
        or lower(coalesce(b.mae_id::text, '')) like '%' || v_busca_clean || '%'
        or lower(coalesce(left(b.mae_id::text, 8), '')) like '%' || v_busca_clean || '%'
        or lower(b.raca_nome) like '%' || lower(v_busca) || '%'
        or lower(b.pasto_nome) like '%' || lower(v_busca) || '%'
        or lower(b.pasto_fazenda) like '%' || lower(v_busca) || '%'
      )
  ),
  paginados as (
    select *
    from filtrados f
    order by
      case when v_ordenacao = 'matriz_asc' then (f.numero_matriz is null)::integer end asc,
      case when v_ordenacao = 'matriz_asc' then f.numero_matriz end asc,
      case when v_ordenacao = 'matriz_desc' then (f.numero_matriz is null)::integer end asc,
      case when v_ordenacao = 'matriz_desc' then f.numero_matriz end desc,
      case when v_ordenacao = 'pasto_asc' then f.pasto_fazenda end asc,
      case when v_ordenacao = 'pasto_asc' then f.pasto_nome end asc,
      case when v_ordenacao = 'recentes' then f.created_at end desc,
      case when v_ordenacao = 'padrao' then (f.categoria = 'MATRIZ')::integer end desc,
      case when v_ordenacao = 'padrao' then f.numero_matriz end asc nulls last,
      f.created_at desc,
      f.id asc
    limit v_por_pagina
    offset v_offset
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', pg.id,
        'sexo', pg.sexo,
        'categoria', pg.categoria,
        'origem_cadastro', pg.origem_cadastro,
        'numero_matriz', pg.numero_matriz,
        'mes_matriz', pg.mes_matriz,
        'ano_matriz', pg.ano_matriz,
        'dia_nascimento', pg.dia_nascimento,
        'mes_nascimento', pg.mes_nascimento,
        'data_nascimento_completa', pg.data_nascimento_completa,
        'nascimento_precisao', pg.nascimento_precisao,
        'nascimento_parto_id', pg.nascimento_parto_id,
        'desmame_id', pg.desmame_id,
        'data_desmame', pg.data_desmame,
        'mae_id', pg.mae_id,
        'mae_numero_matriz', pg.mae_numero_matriz,
        'mae_categoria', pg.mae_categoria,
        'raca_id', pg.raca_id,
        'raca_nome', pg.raca_nome,
        'raca_ativo', pg.raca_ativo,
        'pasto_id', pg.pasto_id,
        'pasto_nome', pg.pasto_nome,
        'pasto_fazenda', pg.pasto_fazenda,
        'pasto_ativo', pg.pasto_ativo,
        'com_bezerro_ao_pe', (pg.categoria = 'MATRIZ' and pg.crias_ao_pe_count > 0),
        'crias_ao_pe_count', pg.crias_ao_pe_count,
        'crias_desmamadas_count', pg.crias_desmamadas_count,
        'crias_legadas_count', pg.crias_legadas_count,
        'total_crias_count', pg.total_crias_count,
        'total_partos_count', pg.total_partos_count,
        'total_movimentacoes_count', pg.total_movimentacoes_count,
        'vacinas_ativas_count', pg.vacinas_ativas_count,
        'vacinas_retificadas_count', pg.vacinas_retificadas_count,
        'created_at', pg.created_at
      )
    ),
    '[]'::jsonb
  )
    into v_itens
    from paginados pg;

  return jsonb_build_object(
    'total', v_total,
    'pagina', v_pagina,
    'por_pagina', v_por_pagina,
    'total_paginas', v_total_paginas,
    'itens', v_itens
  );
end;
$$;

-- 5. Ficha completa de rastreabilidade individual (1 chamada RPC, zero N+1, zero dados administrativos)
create or replace function private.obter_rastreabilidade_animal(p_animal_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_animal jsonb;
  v_mae_id uuid;
  v_mae jsonb := null;
  v_nascimento_proprio jsonb := null;
  v_desmame_proprio jsonb := null;
  v_crias jsonb := '[]'::jsonb;
  v_partos_como_mae jsonb := '[]'::jsonb;
  v_desmames_das_crias jsonb := '[]'::jsonb;
  v_movimentacoes jsonb := '[]'::jsonb;
  v_vacinacoes jsonb := '[]'::jsonb;
begin
  if not private.usuario_tem_tela('CONSULTAS') then
    raise exception 'Acesso negado à rastreabilidade individual.' using errcode = '42501';
  end if;

  if p_animal_id is null then
    raise exception 'Informe o identificador do animal para rastreabilidade.' using errcode = '22023';
  end if;

  select
    a.mae_id,
    jsonb_build_object(
      'id', a.id,
      'sexo', a.sexo,
      'categoria', a.categoria,
      'origem_cadastro', a.origem_cadastro,
      'numero_matriz', a.numero_matriz,
      'mes_matriz', a.mes_matriz,
      'ano_matriz', a.ano_matriz,
      'dia_nascimento', a.dia_nascimento,
      'mes_nascimento', a.mes_nascimento,
      'data_nascimento_completa', np.data_parto,
      'nascimento_precisao', case
        when np.data_parto is not null then 'COMPLETA_PARTO'
        when a.dia_nascimento is not null and a.mes_nascimento is not null then 'PARCIAL_DIA_MES'
        else 'DESCONHECIDA_LEGADO'
      end,
      'raca_id', a.raca_id,
      'raca_nome', r.nome,
      'raca_ativo', r.ativo,
      'pasto_id', a.pasto_id,
      'pasto_nome', p.nome,
      'pasto_fazenda', p.fazenda,
      'pasto_ativo', p.ativo,
      'mae_id', a.mae_id,
      'com_bezerro_ao_pe', (
        a.categoria = 'MATRIZ' and exists (
          select 1 from public.animais c where c.mae_id = a.id and c.categoria = 'BEZERRO_AO_PE'
        )
      ),
      'crias_ao_pe_count', (select count(*)::integer from public.animais c where c.mae_id = a.id and c.categoria = 'BEZERRO_AO_PE'),
      'crias_desmamadas_count', (select count(*)::integer from public.animais c where c.mae_id = a.id and c.categoria <> 'BEZERRO_AO_PE' and c.origem_cadastro = 'NASCIMENTO'),
      'crias_legadas_count', (select count(*)::integer from public.animais c where c.mae_id = a.id and c.categoria <> 'BEZERRO_AO_PE' and c.origem_cadastro = 'LEGADO'),
      'total_crias_count', (select count(*)::integer from public.animais c where c.mae_id = a.id),
      'created_at', a.created_at,
      'updated_at', a.updated_at
    )
    into v_mae_id, v_animal
    from public.animais a
    join public.racas r on r.id = a.raca_id
    join public.pastos p on p.id = a.pasto_id
    left join public.crias_parto cp on cp.cria_id = a.id
    left join public.partos np on np.id = cp.parto_id
   where a.id = p_animal_id;

  if v_animal is null then
    raise exception 'Animal não encontrado para rastreabilidade.' using errcode = 'P0002';
  end if;

  if v_mae_id is not null then
    select jsonb_build_object(
      'id', m.id,
      'sexo', m.sexo,
      'categoria', m.categoria,
      'origem_cadastro', m.origem_cadastro,
      'numero_matriz', m.numero_matriz,
      'raca_nome', mr.nome,
      'pasto_nome', mp.nome,
      'pasto_fazenda', mp.fazenda
    )
      into v_mae
      from public.animais m
      join public.racas mr on mr.id = m.raca_id
      join public.pastos mp on mp.id = m.pasto_id
     where m.id = v_mae_id;
  end if;

  select jsonb_build_object(
    'parto_id', pt.id,
    'mae_id', pt.mae_id,
    'data_parto', pt.data_parto,
    'origem', pt.origem,
    'promoveu_mae', pt.promoveu_mae,
    'numero_matriz_atribuido', pt.numero_matriz_atribuido,
    'operador_nome', u.nome,
    'created_at', pt.created_at
  )
    into v_nascimento_proprio
    from public.crias_parto cp
    join public.partos pt on pt.id = cp.parto_id
    left join public.usuarios u on u.id = pt.operador_id
   where cp.cria_id = p_animal_id;

  select jsonb_build_object(
    'id', d.id,
    'cria_id', d.cria_id,
    'mae_id', d.mae_id,
    'data_desmame', d.data_desmame,
    'operador_nome', u.nome,
    'created_at', d.created_at
  )
    into v_desmame_proprio
    from public.desmames d
    left join public.usuarios u on u.id = d.operador_id
   where d.cria_id = p_animal_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'sexo', c.sexo,
        'categoria', c.categoria,
        'origem_cadastro', c.origem_cadastro,
        'numero_matriz', c.numero_matriz,
        'raca_nome', cr.nome,
        'pasto_nome', cp_pasto.nome,
        'pasto_fazenda', cp_pasto.fazenda,
        'dia_nascimento', c.dia_nascimento,
        'mes_nascimento', c.mes_nascimento,
        'data_nascimento_completa', np.data_parto,
        'nascimento_precisao', case
          when np.data_parto is not null then 'COMPLETA_PARTO'
          when c.dia_nascimento is not null and c.mes_nascimento is not null then 'PARCIAL_DIA_MES'
          else 'DESCONHECIDA_LEGADO'
        end,
        'parto_id', np.id,
        'desmame_id', dm.id,
        'data_desmame', dm.data_desmame,
        'tipo_vinculo', case
          when c.categoria = 'BEZERRO_AO_PE' then 'AO_PE'
          when c.categoria = 'MATRIZ' then 'MATRIZ_FILHA'
          when dm.id is not null or c.origem_cadastro = 'NASCIMENTO' then 'DESMAMADA'
          else 'SOLTEIRO_LEGADO'
        end,
        'created_at', c.created_at
      )
      order by coalesce(np.data_parto, c.created_at::date) desc, c.created_at desc, c.id asc
    ),
    '[]'::jsonb
  )
    into v_crias
    from public.animais c
    join public.racas cr on cr.id = c.raca_id
    join public.pastos cp_pasto on cp_pasto.id = c.pasto_id
    left join public.crias_parto cparto on cparto.cria_id = c.id
    left join public.partos np on np.id = cparto.parto_id
    left join public.desmames dm on dm.cria_id = c.id
   where c.mae_id = p_animal_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', pt.id,
        'data_parto', pt.data_parto,
        'origem', pt.origem,
        'promoveu_mae', pt.promoveu_mae,
        'numero_matriz_atribuido', pt.numero_matriz_atribuido,
        'operador_nome', u.nome,
        'created_at', pt.created_at,
        'crias', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', ca.id,
              'sexo', ca.sexo,
              'categoria', ca.categoria,
              'raca_nome', car.nome
            )
            order by ca.created_at asc, ca.id asc
          )
          from public.crias_parto cpr
          join public.animais ca on ca.id = cpr.cria_id
          join public.racas car on car.id = ca.raca_id
          where cpr.parto_id = pt.id
        ), '[]'::jsonb)
      )
      order by pt.data_parto desc, pt.created_at desc
    ),
    '[]'::jsonb
  )
    into v_partos_como_mae
    from public.partos pt
    left join public.usuarios u on u.id = pt.operador_id
   where pt.mae_id = p_animal_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'cria_id', d.cria_id,
        'cria_sexo', ca.sexo,
        'cria_categoria', ca.categoria,
        'data_desmame', d.data_desmame,
        'operador_nome', u.nome,
        'created_at', d.created_at
      )
      order by d.data_desmame desc, d.created_at desc
    ),
    '[]'::jsonb
  )
    into v_desmames_das_crias
    from public.desmames d
    join public.animais ca on ca.id = d.cria_id
    left join public.usuarios u on u.id = d.operador_id
   where d.mae_id = p_animal_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', mv.id,
        'operacao_id', mv.operacao_id,
        'pasto_origem_id', mv.pasto_origem_id,
        'pasto_origem_nome', po.nome,
        'fazenda_origem', po.fazenda,
        'pasto_destino_id', mv.pasto_destino_id,
        'pasto_destino_nome', pd.nome,
        'fazenda_destino', pd.fazenda,
        'data_movimentacao', mv.data_movimentacao,
        'acompanhando_mae_id', mv.acompanhando_mae_id,
        'acompanhando_mae_numero_matriz', mae_mov.numero_matriz,
        'operador_nome', u.nome,
        'created_at', mv.created_at
      )
      order by mv.data_movimentacao desc, mv.created_at desc
    ),
    '[]'::jsonb
  )
    into v_movimentacoes
    from public.movimentacoes mv
    join public.pastos po on po.id = mv.pasto_origem_id
    join public.pastos pd on pd.id = mv.pasto_destino_id
    left join public.animais mae_mov on mae_mov.id = mv.acompanhando_mae_id
    left join public.usuarios u on u.id = mv.operador_id
   where mv.animal_id = p_animal_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', av.id,
        'vacina_id', av.vacina_id,
        'vacina_nome', v.nome,
        'vacina_ativo', v.ativo,
        'data_aplicacao', av.data_aplicacao,
        'status', av.status,
        'confirmou_duplicidade_mesmo_dia', av.confirmou_duplicidade_mesmo_dia,
        'motivo_correcao', av.motivo_correcao,
        'corrigido_em', av.corrigido_em,
        'corrigido_por_nome', uc.nome,
        'substituida_por_id', av.substituida_por_id,
        'operador_nome', uo.nome,
        'created_at', av.created_at
      )
      order by av.data_aplicacao desc, av.created_at desc
    ),
    '[]'::jsonb
  )
    into v_vacinacoes
    from public.aplicacoes_vacina av
    join public.vacinas v on v.id = av.vacina_id
    left join public.usuarios uo on uo.id = av.operador_id
    left join public.usuarios uc on uc.id = av.corrigido_por
   where av.animal_id = p_animal_id;

  return jsonb_build_object(
    'animal', v_animal,
    'mae', v_mae,
    'nascimento_proprio', v_nascimento_proprio,
    'desmame_proprio', v_desmame_proprio,
    'crias', v_crias,
    'partos_como_mae', v_partos_como_mae,
    'desmames_das_crias', v_desmames_das_crias,
    'movimentacoes', v_movimentacoes,
    'vacinacoes', v_vacinacoes
  );
end;
$$;

revoke all on function private.listar_filtros_consultas() from public, anon, authenticated;
grant execute on function private.listar_filtros_consultas() to authenticated;

revoke all on function private.resumo_consultas_rebanho() from public, anon, authenticated;
grant execute on function private.resumo_consultas_rebanho() to authenticated;

revoke all on function private.consultar_rebanho(text, integer, integer, text, text, uuid, uuid, text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function private.consultar_rebanho(text, integer, integer, text, text, uuid, uuid, text, text, text, integer, integer) to authenticated;

revoke all on function private.obter_rastreabilidade_animal(uuid) from public, anon, authenticated;
grant execute on function private.obter_rastreabilidade_animal(uuid) to authenticated;

-- 6. Wrappers SECURITY INVOKER em public
create or replace function public.ger_listar_filtros_consultas()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.listar_filtros_consultas();
$$;

create or replace function public.ger_resumo_consultas_rebanho()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.resumo_consultas_rebanho();
$$;

create or replace function public.ger_consultar_rebanho(
  p_busca text default null,
  p_numero_matriz integer default null,
  p_ref_materna integer default null,
  p_sexo text default null,
  p_categoria text default null,
  p_raca_id uuid default null,
  p_pasto_id uuid default null,
  p_fazenda text default null,
  p_status_ao_pe text default null,
  p_ordenacao text default 'padrao',
  p_pagina integer default 1,
  p_por_pagina integer default 10
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.consultar_rebanho(
    p_busca,
    p_numero_matriz,
    p_ref_materna,
    p_sexo,
    p_categoria,
    p_raca_id,
    p_pasto_id,
    p_fazenda,
    p_status_ao_pe,
    p_ordenacao,
    p_pagina,
    p_por_pagina
  );
$$;

create or replace function public.ger_obter_rastreabilidade_animal(p_animal_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.obter_rastreabilidade_animal(p_animal_id);
$$;

revoke all on function public.ger_listar_filtros_consultas() from public, anon;
grant execute on function public.ger_listar_filtros_consultas() to authenticated;

revoke all on function public.ger_resumo_consultas_rebanho() from public, anon;
grant execute on function public.ger_resumo_consultas_rebanho() to authenticated;

revoke all on function public.ger_consultar_rebanho(text, integer, integer, text, text, uuid, uuid, text, text, text, integer, integer) from public, anon;
grant execute on function public.ger_consultar_rebanho(text, integer, integer, text, text, uuid, uuid, text, text, text, integer, integer) to authenticated;

revoke all on function public.ger_obter_rastreabilidade_animal(uuid) from public, anon;
grant execute on function public.ger_obter_rastreabilidade_animal(uuid) to authenticated;