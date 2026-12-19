-- GER — Identificação sequencial permanente de animais (#M00001 / #F00002)

-- 1. Contador global monotônico e sem lacunas em schema privado
create table if not exists private.contador_animal (
  chave text primary key default 'GLOBAL'
    constraint contador_animal_chave_check check (chave = 'GLOBAL'),
  ultimo_numero bigint not null default 0
    constraint contador_animal_ultimo_numero_check check (ultimo_numero >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into private.contador_animal (chave, ultimo_numero)
values ('GLOBAL', 0)
on conflict (chave) do nothing;

revoke all on table private.contador_animal from public, anon, authenticated;
alter table private.contador_animal enable row level security;

-- 2. Alocador interno seguro (executável apenas dentro de trigger)
create or replace function private.alocar_proximo_codigo_animal(p_sexo text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sexo text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_sexo, '')));
  v_seq bigint;
begin
  if pg_catalog.pg_trigger_depth() = 0 then
    raise exception 'Função interna restrita ao trigger de cadastro de animais.' using errcode = '42501';
  end if;

  if v_sexo not in ('M', 'F') then
    raise exception 'Sexo inválido para geração de código de identificação.' using errcode = '22023';
  end if;

  update private.contador_animal
     set ultimo_numero = ultimo_numero + 1,
         updated_at = pg_catalog.now()
   where chave = 'GLOBAL'
  returning ultimo_numero into v_seq;

  if not found or v_seq is null then
    raise exception 'Contador global de animais não inicializado.' using errcode = 'P0002';
  end if;

  return '#' || v_sexo || case
    when v_seq < 100000 then pg_catalog.lpad(v_seq::text, 5, '0')
    else v_seq::text
  end;
end;
$$;

revoke all on function private.alocar_proximo_codigo_animal(text) from public, anon, authenticated;
grant execute on function private.alocar_proximo_codigo_animal(text) to authenticated;

-- 3. Coluna, constraints e índices únicos em public.animais
alter table public.animais
  add column if not exists codigo_identificacao text;

do $$
declare
  v_rec record;
  v_seq bigint;
begin
  for v_rec in
    select id, sexo
      from public.animais
     where codigo_identificacao is null
     order by created_at asc, id asc
  loop
    update private.contador_animal
       set ultimo_numero = ultimo_numero + 1,
           updated_at = pg_catalog.now()
     where chave = 'GLOBAL'
    returning ultimo_numero into v_seq;

    update public.animais
       set codigo_identificacao = '#' || v_rec.sexo || case
             when v_seq < 100000 then pg_catalog.lpad(v_seq::text, 5, '0')
             else v_seq::text
           end
     where id = v_rec.id;
  end loop;
end $$;

alter table public.animais
  alter column codigo_identificacao set not null;

do $$
begin
  if exists (
    select 1 from pg_constraint
     where conname = 'animais_codigo_identificacao_format_check'
       and conrelid = 'public.animais'::regclass
  ) then
    alter table public.animais drop constraint animais_codigo_identificacao_format_check;
  end if;

  if exists (
    select 1 from pg_constraint
     where conname = 'animais_codigo_identificacao_sexo_check'
       and conrelid = 'public.animais'::regclass
  ) then
    alter table public.animais drop constraint animais_codigo_identificacao_sexo_check;
  end if;
end $$;

alter table public.animais
  add constraint animais_codigo_identificacao_format_check
    check (codigo_identificacao ~ '^#[MF][0-9]{5,}$'),
  add constraint animais_codigo_identificacao_sexo_check
    check (substr(codigo_identificacao, 2, 1) = sexo);

create unique index if not exists idx_animais_codigo_identificacao_unique
  on public.animais (codigo_identificacao);

create unique index if not exists idx_animais_codigo_sequencial_unique
  on public.animais (substr(codigo_identificacao, 3));

-- 4. Atualizar trigger private.prepare_animal para gerar e proteger codigo_identificacao
create or replace function private.prepare_animal()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mae record;
  v_raca_status text;
  v_pasto_status text;
  v_max_dias integer;
  v_ciclo boolean;
  v_ano_atual integer := extract(year from (pg_catalog.now() at time zone 'America/Sao_Paulo'))::integer;
  v_mes_atual integer := extract(month from (pg_catalog.now() at time zone 'America/Sao_Paulo'))::integer;
begin
  new.sexo := pg_catalog.upper(pg_catalog.btrim(coalesce(new.sexo, '')));
  new.categoria := pg_catalog.upper(pg_catalog.btrim(coalesce(new.categoria, '')));
  new.origem_cadastro := pg_catalog.upper(pg_catalog.btrim(coalesce(new.origem_cadastro, 'LEGADO')));

  if new.sexo not in ('M', 'F') then
    raise exception 'Sexo do animal inválido. Informe M ou F.' using errcode = '22023';
  end if;

  if new.categoria not in ('MATRIZ', 'BEZERRO_AO_PE', 'SOLTEIRO') then
    raise exception 'Categoria do animal inválida.' using errcode = '22023';
  end if;

  if new.origem_cadastro not in ('LEGADO', 'NASCIMENTO') then
    raise exception 'Origem de cadastro do animal inválida.' using errcode = '22023';
  end if;

  if new.sexo = 'M' and (
    new.categoria = 'MATRIZ'
    or new.numero_matriz is not null
    or new.mes_matriz is not null
    or new.ano_matriz is not null
  ) then
    raise exception 'Animais machos não podem ser matrizes nem possuir número próprio de matriz.'
      using errcode = '23514';
  end if;

  if new.categoria = 'MATRIZ' then
    if new.numero_matriz is null or new.numero_matriz <= 0 then
      raise exception 'Toda matriz deve possuir número próprio inteiro positivo.'
        using errcode = '23514';
    end if;
  elsif new.numero_matriz is not null or new.mes_matriz is not null or new.ano_matriz is not null then
    raise exception 'Apenas animais na categoria MATRIZ podem possuir numeração ou data de matriz.'
      using errcode = '23514';
  end if;

  if new.categoria = 'BEZERRO_AO_PE' and new.mae_id is null then
    raise exception 'Todo bezerro ao pé deve estar vinculado a uma mãe.'
      using errcode = '23514';
  end if;

  if new.mes_matriz is not null or new.ano_matriz is not null then
    if new.mes_matriz is null or new.ano_matriz is null then
      raise exception 'Informe mês e ano completos em que a matriz foi registrada ou deixe ambos em branco.'
        using errcode = '23514';
    end if;

    if new.mes_matriz < 1 or new.mes_matriz > 12 or new.ano_matriz < 1900 or new.ano_matriz > 2100 then
      raise exception 'Mês/ano em que virou matriz fora do intervalo permitido.'
        using errcode = '23514';
    end if;

    if new.ano_matriz > v_ano_atual or (new.ano_matriz = v_ano_atual and new.mes_matriz > v_mes_atual) then
      raise exception 'Mês/ano em que virou matriz não pode ser futuro (referência atual: %/%).',
        lpad(v_mes_atual::text, 2, '0'), v_ano_atual
        using errcode = '23514';
    end if;
  end if;

  if new.dia_nascimento is not null or new.mes_nascimento is not null then
    if new.dia_nascimento is null or new.mes_nascimento is null then
      raise exception 'Informe dia e mês completos de nascimento ou deixe ambos em branco.'
        using errcode = '23514';
    end if;

    if new.mes_nascimento < 1 or new.mes_nascimento > 12 or new.dia_nascimento < 1 then
      raise exception 'Data de nascimento (dia/mês) inválida.' using errcode = '23514';
    end if;

    v_max_dias := case new.mes_nascimento
      when 2 then 29
      when 4 then 30
      when 6 then 30
      when 9 then 30
      when 11 then 30
      else 31
    end;

    if new.dia_nascimento > v_max_dias then
      raise exception 'Data de nascimento (dia/mês) inválida para o mês informado.'
        using errcode = '23514';
    end if;
  end if;

  if new.mae_id is not null then
    if new.mae_id = new.id then
      raise exception 'Ciclo materno detectado: um animal não pode ser mãe de si mesmo.'
        using errcode = '23514';
    end if;

    select id, sexo, categoria
      into v_mae
      from public.animais
     where id = new.mae_id;

    if not found then
      raise exception 'Mãe informada não foi encontrada no cadastro de animais.'
        using errcode = '23503';
    end if;

    if v_mae.sexo <> 'F' then
      raise exception 'A mãe vinculada deve ser obrigatoriamente do sexo feminino.'
        using errcode = '23514';
    end if;

    if v_mae.categoria = 'BEZERRO_AO_PE' then
      raise exception 'Um animal na categoria Bezerro ao pé não pode ser vinculado como mãe.'
        using errcode = '23514';
    end if;

    if tg_op = 'UPDATE' then
      with recursive ancestrais as (
        select a.id, a.mae_id, 1 as nivel
          from public.animais a
         where a.id = new.mae_id
        union all
        select p.id, p.mae_id, an.nivel + 1
          from public.animais p
          join ancestrais an on p.id = an.mae_id
         where an.nivel < 100
      )
      select exists (
        select 1 from ancestrais where id = new.id
      ) into v_ciclo;

      if v_ciclo then
        raise exception 'Ciclo materno detectado: um animal não pode ser ancestral de si mesmo.'
          using errcode = '23514';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' then
    v_raca_status := private.raca_status(new.raca_id);
    if v_raca_status = 'NOT_FOUND' then
      raise exception 'Raça informada não encontrada.' using errcode = '23503';
    elsif v_raca_status = 'INACTIVE' then
      raise exception 'Não é permitido cadastrar animal utilizando uma raça inativa.'
        using errcode = '22023';
    end if;

    v_pasto_status := private.pasto_status(new.pasto_id);
    if v_pasto_status = 'NOT_FOUND' then
      raise exception 'Pasto informado não encontrado.' using errcode = '23503';
    elsif v_pasto_status = 'INACTIVE' and new.categoria <> 'BEZERRO_AO_PE' then
      raise exception 'Não é permitido cadastrar animal utilizando um pasto inativo.'
        using errcode = '22023';
    end if;

    if current_user in ('authenticated', 'anon') then
      if new.categoria <> 'SOLTEIRO'
         or new.origem_cadastro <> 'LEGADO'
         or new.numero_matriz is not null
         or new.mes_matriz is not null
         or new.ano_matriz is not null
         or new.chave_idempotencia is not null then
        raise exception 'Cadastro direto pela API permite apenas animais na categoria SOLTEIRO sem número de matriz. Utilize o fluxo transacional específico.'
          using errcode = '42501';
      end if;
    end if;

    -- Aloca o código sequencial global (#M00001 / #F00002) somente após todas as validações passarem
    new.codigo_identificacao := private.alocar_proximo_codigo_animal(new.sexo);

    new.created_at := pg_catalog.now();
    new.updated_at := new.created_at;
    if current_user in ('authenticated', 'anon') or new.created_by is null then
      new.created_by := coalesce(new.created_by, v_uid);
    end if;
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := coalesce(new.updated_by, v_uid);
    end if;
  else
    if current_user in ('authenticated', 'anon') then
      if new.categoria is distinct from old.categoria
         or new.pasto_id is distinct from old.pasto_id
         or new.numero_matriz is distinct from old.numero_matriz
         or new.mes_matriz is distinct from old.mes_matriz
         or new.ano_matriz is distinct from old.ano_matriz
         or new.mae_id is distinct from old.mae_id
         or new.sexo is distinct from old.sexo
         or (new.codigo_identificacao is not null and new.codigo_identificacao is distinct from old.codigo_identificacao) then
        raise exception 'Alteração direta de categoria, pasto, número de matriz, código de identificação, sexo ou vínculo materno não é permitida por CRUD genérico. Utilize os fluxos de domínio.'
          using errcode = '42501';
      end if;
    end if;

    new.id := old.id;
    new.codigo_identificacao := old.codigo_identificacao;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.origem_cadastro := old.origem_cadastro;
    new.chave_idempotencia := old.chave_idempotencia;

    if new.raca_id is distinct from old.raca_id then
      v_raca_status := private.raca_status(new.raca_id);
      if v_raca_status = 'NOT_FOUND' then
        raise exception 'Raça informada não encontrada.' using errcode = '23503';
      elsif v_raca_status = 'INACTIVE' then
        raise exception 'Não é permitido vincular uma raça inativa.'
          using errcode = '22023';
      end if;
    end if;

    new.updated_at := pg_catalog.now();
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := coalesce(new.updated_by, v_uid);
    end if;
  end if;

  return new;
end;
$$;

-- 5. Atualizar auditoria de animais para registrar codigo_identificacao
create or replace function private.audit_animal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_origem text;
  v_evento text;
  v_detalhes jsonb;
begin
  if v_uid is null then
    v_origem := 'SISTEMA';
  elsif private.usuario_e_admin() then
    v_origem := 'ADMIN_UI';
  else
    v_origem := 'USUARIO_AUTENTICADO';
  end if;

  if tg_op = 'INSERT' then
    if new.categoria = 'MATRIZ' then
      v_evento := 'CRIACAO_MATRIZ';
    elsif new.categoria = 'BEZERRO_AO_PE' and new.origem_cadastro = 'LEGADO' then
      v_evento := 'CRIACAO_CRIA_LEGADA';
    else
      v_evento := 'CRIACAO_ANIMAL';
    end if;

    v_detalhes := jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'ANIMAL',
      'registro_id', new.id,
      'codigo_identificacao', new.codigo_identificacao,
      'sexo', new.sexo,
      'categoria', new.categoria,
      'origem_cadastro', new.origem_cadastro,
      'numero_matriz', new.numero_matriz,
      'mes_matriz', new.mes_matriz,
      'ano_matriz', new.ano_matriz,
      'raca_id', new.raca_id,
      'pasto_id', new.pasto_id,
      'mae_id', new.mae_id,
      'dia_nascimento', new.dia_nascimento,
      'mes_nascimento', new.mes_nascimento
    ));
  else
    if coalesce(current_setting('ger.skip_animal_update_audit', true), '') = 'on' then
      return new;
    end if;

    if old.categoria <> 'MATRIZ' and new.categoria = 'MATRIZ' then
      v_evento := 'PROMOCAO_MATRIZ';
      v_detalhes := jsonb_strip_nulls(jsonb_build_object(
        'entidade', 'ANIMAL',
        'registro_id', new.id,
        'codigo_identificacao', new.codigo_identificacao,
        'sexo', new.sexo,
        'categoria', new.categoria,
        'categoria_anterior', old.categoria,
        'numero_matriz', new.numero_matriz,
        'mes_matriz', new.mes_matriz,
        'ano_matriz', new.ano_matriz,
        'raca_id', new.raca_id,
        'pasto_id', new.pasto_id
      ));
    elsif new.raca_id is distinct from old.raca_id
       or new.dia_nascimento is distinct from old.dia_nascimento
       or new.mes_nascimento is distinct from old.mes_nascimento
       or new.categoria is distinct from old.categoria
       or new.pasto_id is distinct from old.pasto_id
       or new.mae_id is distinct from old.mae_id
       or new.sexo is distinct from old.sexo
       or new.numero_matriz is distinct from old.numero_matriz then
      v_evento := 'EDICAO_ANIMAL';
      v_detalhes := jsonb_strip_nulls(jsonb_build_object(
        'entidade', 'ANIMAL',
        'registro_id', new.id,
        'codigo_identificacao', new.codigo_identificacao,
        'sexo', new.sexo,
        'categoria', new.categoria,
        'numero_matriz', new.numero_matriz,
        'raca_id', new.raca_id,
        'raca_id_anterior', case when new.raca_id is distinct from old.raca_id then old.raca_id else null end,
        'dia_nascimento', new.dia_nascimento,
        'mes_nascimento', new.mes_nascimento,
        'dia_nascimento_anterior', case when new.dia_nascimento is distinct from old.dia_nascimento then old.dia_nascimento else null end,
        'mes_nascimento_anterior', case when new.mes_nascimento is distinct from old.mes_nascimento then old.mes_nascimento else null end
      ));
    else
      return new;
    end if;
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (v_uid, v_origem, v_evento, v_detalhes);

  return new;
end;
$$;

-- 6. Atualizar seletores de mães (Nascimentos e Desmames) para incluir codigo_identificacao
drop function if exists public.ger_listar_maes_seletor_nascimentos();
drop function if exists private.listar_maes_seletor_nascimentos();

create function private.listar_maes_seletor_nascimentos()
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
  order by
    case when m.categoria = 'MATRIZ' then 0 else 1 end asc,
    m.numero_matriz asc nulls last,
    m.created_at desc;
end;
$$;

create function public.ger_listar_maes_seletor_nascimentos()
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
language sql
stable
security invoker
set search_path = ''
as $$
  select
    id,
    codigo_identificacao,
    categoria,
    numero_matriz,
    mes_matriz,
    ano_matriz,
    raca_id,
    pasto_id,
    dia_nascimento,
    mes_nascimento,
    crias_ao_pe_count,
    total_crias_count,
    com_bezerro_ao_pe
  from private.listar_maes_seletor_nascimentos();
$$;

revoke all on function private.listar_maes_seletor_nascimentos() from public, anon, authenticated;
grant execute on function private.listar_maes_seletor_nascimentos() to authenticated;
revoke all on function public.ger_listar_maes_seletor_nascimentos() from public, anon;
grant execute on function public.ger_listar_maes_seletor_nascimentos() to authenticated;

drop function if exists public.ger_listar_maes_seletor_desmames();
drop function if exists private.listar_maes_seletor_desmames();

create function private.listar_maes_seletor_desmames()
returns table (
  id uuid,
  codigo_identificacao text,
  categoria text,
  numero_matriz integer,
  raca_id uuid,
  pasto_id uuid,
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
  if not private.usuario_tem_tela('DESMAMES') then
    raise exception 'Acesso negado ao seletor de mães de desmames.' using errcode = '42501';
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
    m.raca_id,
    m.pasto_id,
    coalesce(ct.crias_ao_pe_count, 0)::bigint as crias_ao_pe_count,
    coalesce(ct.total_crias_count, 0)::bigint as total_crias_count,
    (coalesce(ct.crias_ao_pe_count, 0) > 0) as com_bezerro_ao_pe
  from public.animais m
  left join contagens ct on ct.mae_id = m.id
  where m.sexo = 'F'
    and (m.categoria = 'MATRIZ' or ct.mae_id is not null)
  order by
    case when m.categoria = 'MATRIZ' then 0 else 1 end asc,
    m.numero_matriz asc nulls last,
    m.created_at desc;
end;
$$;

create function public.ger_listar_maes_seletor_desmames()
returns table (
  id uuid,
  codigo_identificacao text,
  categoria text,
  numero_matriz integer,
  raca_id uuid,
  pasto_id uuid,
  crias_ao_pe_count bigint,
  total_crias_count bigint,
  com_bezerro_ao_pe boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    id,
    codigo_identificacao,
    categoria,
    numero_matriz,
    raca_id,
    pasto_id,
    crias_ao_pe_count,
    total_crias_count,
    com_bezerro_ao_pe
  from private.listar_maes_seletor_desmames();
$$;

revoke all on function private.listar_maes_seletor_desmames() from public, anon, authenticated;
grant execute on function private.listar_maes_seletor_desmames() to authenticated;
revoke all on function public.ger_listar_maes_seletor_desmames() from public, anon;
grant execute on function public.ger_listar_maes_seletor_desmames() to authenticated;

-- 7. Atualizar private.registrar_nascimento para incluir crias_codigos e mae_codigo_identificacao
create or replace function private.registrar_nascimento(
  p_mae_id uuid,
  p_data_parto date,
  p_crias jsonb,
  p_chave_idempotencia uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_origem_auditoria text;
  v_hoje date := (pg_catalog.now() at time zone 'America/Sao_Paulo')::date;
  v_parto_existente public.partos%rowtype;
  v_crias_existentes uuid[];
  v_crias_codigos_existentes text[];
  v_mae public.animais%rowtype;
  v_mae_data_origem date;
  v_dia smallint;
  v_mes smallint;
  v_ano smallint;
  v_promoveu boolean := false;
  v_numero_atribuido integer := null;
  v_parto public.partos%rowtype;
  v_item jsonb;
  v_cria public.animais%rowtype;
  v_cria_sexo text;
  v_cria_raca_text text;
  v_cria_raca_id uuid;
  v_crias_ids uuid[] := '{}';
  v_crias_codigos text[] := '{}';
  v_qtd_crias integer;
begin
  if not private.usuario_tem_tela('NASCIMENTOS') then
    raise exception 'Acesso negado ao registro de nascimentos.' using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Usuário autenticado obrigatório para registrar nascimento.' using errcode = '42501';
  end if;

  if p_chave_idempotencia is null then
    raise exception 'Chave de idempotência obrigatória para impedir duplicidade no registro.'
      using errcode = '22023';
  end if;

  if p_mae_id is null then
    raise exception 'Selecione a mãe do nascimento.' using errcode = '22023';
  end if;

  if p_data_parto is null then
    raise exception 'Informe a data completa do parto.' using errcode = '22023';
  end if;

  if p_data_parto < date '1900-01-01' or p_data_parto > v_hoje then
    raise exception 'A data do parto deve estar entre 01/01/1900 e a data atual (%).',
      to_char(v_hoje, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  if p_crias is null or jsonb_typeof(p_crias) <> 'array' then
    raise exception 'Informe a lista de crias do parto.' using errcode = '22023';
  end if;

  v_qtd_crias := jsonb_array_length(p_crias);
  if v_qtd_crias < 1 or v_qtd_crias > 5 then
    raise exception 'Cada parto deve informar entre 1 e 5 crias.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_parto_idem:' || p_chave_idempotencia::text));

  select *
    into v_parto_existente
    from public.partos
   where chave_idempotencia = p_chave_idempotencia;

  if found then
    if v_parto_existente.mae_id <> p_mae_id or v_parto_existente.data_parto <> p_data_parto then
      raise exception 'Chave de idempotência já utilizada para outro parto.' using errcode = '23505';
    end if;

    select *
      into v_mae
      from public.animais
     where id = v_parto_existente.mae_id;

    select coalesce(array_agg(cp.cria_id order by cp.created_at, cp.cria_id), '{}'),
           coalesce(array_agg(a.codigo_identificacao order by cp.created_at, cp.cria_id), '{}')
      into v_crias_existentes, v_crias_codigos_existentes
      from public.crias_parto cp
      join public.animais a on a.id = cp.cria_id
     where cp.parto_id = v_parto_existente.id;

    return jsonb_build_object(
      'parto_id', v_parto_existente.id,
      'mae_id', v_parto_existente.mae_id,
      'mae_codigo_identificacao', v_mae.codigo_identificacao,
      'data_parto', v_parto_existente.data_parto,
      'promoveu_mae', v_parto_existente.promoveu_mae,
      'numero_matriz_atribuido', v_parto_existente.numero_matriz_atribuido,
      'crias_ids', to_jsonb(v_crias_existentes),
      'crias_codigos', to_jsonb(v_crias_codigos_existentes),
      'idempotente', true
    );
  end if;

  select *
    into v_mae
    from public.animais
   where id = p_mae_id
   for update;

  if not found then
    raise exception 'Mãe selecionada não foi encontrada no cadastro.' using errcode = 'P0002';
  end if;

  if v_mae.sexo <> 'F' then
    raise exception 'Animais machos não podem ser registrados como mãe.' using errcode = '23514';
  end if;

  if v_mae.categoria not in ('SOLTEIRO', 'MATRIZ') then
    raise exception 'Animal na categoria Bezerro ao pé não pode parir.' using errcode = '23514';
  end if;

  if exists (
    select 1
      from public.partos p
     where p.mae_id = v_mae.id
       and p.data_parto = p_data_parto
  ) then
    raise exception 'Já existe um parto registrado para esta mãe na data %.',
      to_char(p_data_parto, 'DD/MM/YYYY')
      using errcode = '23505';
  end if;

  v_dia := extract(day from p_data_parto)::smallint;
  v_mes := extract(month from p_data_parto)::smallint;
  v_ano := extract(year from p_data_parto)::smallint;

  if v_mae.categoria = 'MATRIZ' and v_mae.mes_matriz is not null and v_mae.ano_matriz is not null then
    if (v_ano * 12 + v_mes) < (v_mae.ano_matriz * 12 + v_mae.mes_matriz) then
      raise exception 'Data do parto (%/% ) incompatível com a data em que a matriz foi registrada (%/%).',
        lpad(v_mes::text, 2, '0'), v_ano,
        lpad(v_mae.mes_matriz::text, 2, '0'), v_mae.ano_matriz
        using errcode = '23514';
    end if;
  end if;

  select p.data_parto
    into v_mae_data_origem
    from public.crias_parto cp
    join public.partos p on p.id = cp.parto_id
   where cp.cria_id = v_mae.id;

  if found and p_data_parto <= v_mae_data_origem then
    raise exception 'Data do parto deve ser posterior ao nascimento registrado da mãe (%).',
      to_char(v_mae_data_origem, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  if v_mae.categoria = 'SOLTEIRO' then
    v_mae := private.promover_femea_para_matriz(
      v_mae.id,
      v_mes,
      v_ano,
      'SPEC05_PRIMEIRO_PARTO'
    );
    v_promoveu := true;
    v_numero_atribuido := v_mae.numero_matriz;
  end if;

  insert into public.partos (
    mae_id,
    data_parto,
    origem,
    promoveu_mae,
    numero_matriz_atribuido,
    chave_idempotencia,
    operador_id
  )
  values (
    v_mae.id,
    p_data_parto,
    'NASCIMENTO',
    v_promoveu,
    v_numero_atribuido,
    p_chave_idempotencia,
    v_uid
  )
  returning * into v_parto;

  for v_item in select value from jsonb_array_elements(p_crias) loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Estrutura de cria inválida.' using errcode = '22023';
    end if;

    v_cria_sexo := pg_catalog.upper(pg_catalog.btrim(coalesce(v_item->>'sexo', '')));
    if v_cria_sexo not in ('M', 'F') then
      raise exception 'Informe o sexo válido (M ou F) para todas as crias.' using errcode = '22023';
    end if;

    v_cria_raca_text := pg_catalog.btrim(coalesce(v_item->>'raca_id', ''));
    if v_cria_raca_text = '' then
      raise exception 'Informe a raça de todas as crias.' using errcode = '22023';
    end if;

    begin
      v_cria_raca_id := v_cria_raca_text::uuid;
    exception when invalid_text_representation then
      raise exception 'Identificador de raça inválido para uma das crias.' using errcode = '22023';
    end;

    insert into public.animais (
      sexo,
      categoria,
      origem_cadastro,
      raca_id,
      mae_id,
      pasto_id,
      dia_nascimento,
      mes_nascimento,
      created_by,
      updated_by
    )
    values (
      v_cria_sexo,
      'BEZERRO_AO_PE',
      'NASCIMENTO',
      v_cria_raca_id,
      v_mae.id,
      v_mae.pasto_id,
      v_dia,
      v_mes,
      v_uid,
      v_uid
    )
    returning * into v_cria;

    insert into public.crias_parto (parto_id, cria_id)
    values (v_parto.id, v_cria.id);

    v_crias_ids := array_append(v_crias_ids, v_cria.id);
    v_crias_codigos := array_append(v_crias_codigos, v_cria.codigo_identificacao);
  end loop;

  if private.usuario_e_admin() then
    v_origem_auditoria := 'ADMIN_UI';
  else
    v_origem_auditoria := 'USUARIO_AUTENTICADO';
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    v_origem_auditoria,
    'REGISTRO_NASCIMENTO',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'PARTO',
      'registro_id', v_parto.id,
      'mae_id', v_mae.id,
      'mae_codigo_identificacao', v_mae.codigo_identificacao,
      'numero_matriz', v_mae.numero_matriz,
      'data_parto', v_parto.data_parto,
      'promoveu_mae', v_promoveu,
      'numero_matriz_atribuido', v_numero_atribuido,
      'quantidade_crias', array_length(v_crias_ids, 1),
      'crias_ids', to_jsonb(v_crias_ids),
      'crias_codigos', to_jsonb(v_crias_codigos),
      'pasto_id', v_mae.pasto_id
    ))
  );

  return jsonb_build_object(
    'parto_id', v_parto.id,
    'mae_id', v_mae.id,
    'mae_codigo_identificacao', v_mae.codigo_identificacao,
    'data_parto', v_parto.data_parto,
    'promoveu_mae', v_promoveu,
    'numero_matriz_atribuido', v_numero_atribuido,
    'crias_ids', to_jsonb(v_crias_ids),
    'crias_codigos', to_jsonb(v_crias_codigos),
    'idempotente', false
  );
end;
$$;

-- 8. Atualizar private.registrar_desmame para incluir codigo_identificacao
create or replace function private.registrar_desmame(
  p_cria_id uuid,
  p_data_desmame date,
  p_chave_idempotencia uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_origem_auditoria text;
  v_hoje date := (pg_catalog.now() at time zone 'America/Sao_Paulo')::date;
  v_desmame_existente public.desmames%rowtype;
  v_cria public.animais%rowtype;
  v_mae public.animais%rowtype;
  v_cria_atualizada public.animais%rowtype;
  v_parto_origem_id uuid := null;
  v_data_parto_origem date := null;
  v_desmame public.desmames%rowtype;
  v_crias_restantes bigint := 0;
begin
  if not private.usuario_tem_tela('DESMAMES') then
    raise exception 'Acesso negado ao registro de desmame.' using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Usuário autenticado obrigatório para registrar desmame.' using errcode = '42501';
  end if;

  if p_chave_idempotencia is null then
    raise exception 'Chave de idempotência obrigatória para impedir duplicidade no desmame.'
      using errcode = '22023';
  end if;

  if p_cria_id is null then
    raise exception 'Selecione o bezerro ao pé a ser desmamado.' using errcode = '22023';
  end if;

  if p_data_desmame is null then
    raise exception 'Informe a data completa do desmame.' using errcode = '22023';
  end if;

  if p_data_desmame < date '1900-01-01' or p_data_desmame > v_hoje then
    raise exception 'A data do desmame deve estar entre 01/01/1900 e a data atual (%).',
      to_char(v_hoje, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_desmame_idem:' || p_chave_idempotencia::text));

  select *
    into v_desmame_existente
    from public.desmames
   where chave_idempotencia = p_chave_idempotencia;

  if found then
    if v_desmame_existente.cria_id <> p_cria_id or v_desmame_existente.data_desmame <> p_data_desmame then
      raise exception 'Chave de idempotência já utilizada para outro desmame.' using errcode = '23505';
    end if;

    select *
      into v_mae
      from public.animais
     where id = v_desmame_existente.mae_id;

    select *
      into v_cria
      from public.animais
     where id = v_desmame_existente.cria_id;

    select count(*)
      into v_crias_restantes
      from public.animais a
     where a.mae_id = v_desmame_existente.mae_id
       and a.categoria = 'BEZERRO_AO_PE';

    return jsonb_build_object(
      'desmame_id', v_desmame_existente.id,
      'cria_id', v_desmame_existente.cria_id,
      'cria_codigo_identificacao', v_cria.codigo_identificacao,
      'mae_id', v_desmame_existente.mae_id,
      'mae_codigo_identificacao', v_mae.codigo_identificacao,
      'numero_matriz_mae', v_mae.numero_matriz,
      'data_desmame', v_desmame_existente.data_desmame,
      'categoria_anterior', 'BEZERRO_AO_PE',
      'categoria_nova', coalesce(v_cria.categoria, 'SOLTEIRO'),
      'pasto_id', v_cria.pasto_id,
      'crias_ao_pe_restantes', v_crias_restantes,
      'mae_com_bezerro_ao_pe', (v_crias_restantes > 0),
      'idempotente', true
    );
  end if;

  select *
    into v_cria
    from public.animais
   where id = p_cria_id
   for update;

  if not found then
    raise exception 'Cria informada não foi encontrada no cadastro de animais.' using errcode = 'P0002';
  end if;

  if exists (
    select 1
      from public.desmames d
     where d.cria_id = v_cria.id
  ) then
    raise exception 'Este animal já possui registro de desmame e não pode ser desmamado novamente.'
      using errcode = '23505';
  end if;

  if v_cria.categoria <> 'BEZERRO_AO_PE' then
    raise exception 'Somente animais na categoria Bezerro ao pé podem ser desmamados.'
      using errcode = '23514';
  end if;

  if v_cria.mae_id is null then
    raise exception 'Cria sem vínculo materno válido não pode ser desmamada.'
      using errcode = '23514';
  end if;

  select *
    into v_mae
    from public.animais
   where id = v_cria.mae_id
   for update;

  if not found then
    raise exception 'Mãe vinculada à cria não foi localizada.' using errcode = 'P0002';
  end if;

  select cp.parto_id, p.data_parto
    into v_parto_origem_id, v_data_parto_origem
    from public.crias_parto cp
    join public.partos p on p.id = cp.parto_id
   where cp.cria_id = v_cria.id;

  if found and p_data_desmame < v_data_parto_origem then
    raise exception 'A data do desmame não pode ser anterior ao nascimento registrado (%).',
      to_char(v_data_parto_origem, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  insert into public.desmames (
    cria_id,
    mae_id,
    data_desmame,
    chave_idempotencia,
    operador_id
  )
  values (
    v_cria.id,
    v_cria.mae_id,
    p_data_desmame,
    p_chave_idempotencia,
    v_uid
  )
  returning * into v_desmame;

  perform set_config('ger.skip_animal_update_audit', 'on', true);

  update public.animais
     set categoria = 'SOLTEIRO',
         updated_by = v_uid
   where id = v_cria.id
   returning * into v_cria_atualizada;

  perform set_config('ger.skip_animal_update_audit', '', true);

  select count(*)
    into v_crias_restantes
    from public.animais a
   where a.mae_id = v_cria.mae_id
     and a.categoria = 'BEZERRO_AO_PE';

  if private.usuario_e_admin() then
    v_origem_auditoria := 'ADMIN_UI';
  else
    v_origem_auditoria := 'USUARIO_AUTENTICADO';
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    v_origem_auditoria,
    'REGISTRO_DESMAME',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'DESMAME',
      'registro_id', v_desmame.id,
      'cria_id', v_cria.id,
      'cria_codigo_identificacao', v_cria.codigo_identificacao,
      'mae_id', v_cria.mae_id,
      'mae_codigo_identificacao', v_mae.codigo_identificacao,
      'numero_matriz', v_mae.numero_matriz,
      'sexo', v_cria.sexo,
      'categoria_anterior', 'BEZERRO_AO_PE',
      'categoria', 'SOLTEIRO',
      'origem_cadastro', v_cria.origem_cadastro,
      'pasto_id', v_cria_atualizada.pasto_id,
      'data_desmame', v_desmame.data_desmame,
      'parto_origem_id', v_parto_origem_id,
      'crias_ao_pe_restantes_mae', v_crias_restantes
    ))
  );

  return jsonb_build_object(
    'desmame_id', v_desmame.id,
    'cria_id', v_desmame.cria_id,
    'cria_codigo_identificacao', v_cria.codigo_identificacao,
    'mae_id', v_desmame.mae_id,
    'mae_codigo_identificacao', v_mae.codigo_identificacao,
    'numero_matriz_mae', v_mae.numero_matriz,
    'data_desmame', v_desmame.data_desmame,
    'categoria_anterior', 'BEZERRO_AO_PE',
    'categoria_nova', v_cria_atualizada.categoria,
    'pasto_id', v_cria_atualizada.pasto_id,
    'crias_ao_pe_restantes', v_crias_restantes,
    'mae_com_bezerro_ao_pe', (v_crias_restantes > 0),
    'idempotente', false
  );
end;
$$;

-- 9. Atualizar private.registrar_movimentacao para usar codigo_identificacao
create or replace function private.registrar_movimentacao(
  p_animal_id uuid,
  p_pasto_destino_id uuid,
  p_chave_idempotencia uuid,
  p_data_movimentacao date default null,
  p_pasto_origem_esperado_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_origem_auditoria text;
  v_hoje date := (pg_catalog.now() at time zone 'America/Sao_Paulo')::date;
  v_data date;
  v_mov_existente public.movimentacoes%rowtype;
  v_crias_existentes uuid[];
  v_movs_existentes uuid[];
  v_pasto_destino public.pastos%rowtype;
  v_animal public.animais%rowtype;
  v_cria public.animais%rowtype;
  v_operacao_id uuid;
  v_mov_principal public.movimentacoes%rowtype;
  v_mov_cria public.movimentacoes%rowtype;
  v_crias_movidas_ids uuid[] := '{}';
  v_movimentacoes_ids uuid[] := '{}';
begin
  if not private.usuario_tem_tela('MOVIMENTACOES') then
    raise exception 'Acesso negado ao registro de movimentação entre pastos.' using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Usuário autenticado obrigatório para registrar movimentação.' using errcode = '42501';
  end if;

  if p_chave_idempotencia is null then
    raise exception 'Chave de idempotência obrigatória para impedir duplicidade na movimentação.'
      using errcode = '22023';
  end if;

  if p_animal_id is null then
    raise exception 'Selecione o animal que será transferido.' using errcode = '22023';
  end if;

  if p_pasto_destino_id is null then
    raise exception 'Selecione o pasto de destino da transferência.' using errcode = '22023';
  end if;

  v_data := coalesce(p_data_movimentacao, v_hoje);

  if v_data < v_hoje then
    raise exception 'Lançamentos retroativos de movimentação exigem regra de reconciliação homologada; registre a transferência na data atual (%).',
      to_char(v_hoje, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  if v_data > v_hoje then
    raise exception 'A data da movimentação não pode ser futura (data atual: %).',
      to_char(v_hoje, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_mov_idem:' || p_chave_idempotencia::text));

  select *
    into v_mov_existente
    from public.movimentacoes m
   where m.chave_idempotencia = p_chave_idempotencia
     and m.acompanhando_mae_id is null;

  if found then
    if v_mov_existente.animal_id <> p_animal_id
       or v_mov_existente.pasto_destino_id <> p_pasto_destino_id
       or v_mov_existente.data_movimentacao <> v_data then
      raise exception 'Chave de idempotência já utilizada para outra movimentação.' using errcode = '23505';
    end if;

    select *
      into v_animal
      from public.animais
     where id = v_mov_existente.animal_id;

    select coalesce(
             array_agg(m.animal_id order by m.created_at, m.id)
               filter (where m.acompanhando_mae_id is not null),
             '{}'
           ),
           coalesce(
             array_agg(m.id order by case when m.acompanhando_mae_id is null then 0 else 1 end, m.id),
             '{}'
           )
      into v_crias_existentes, v_movs_existentes
      from public.movimentacoes m
     where m.operacao_id = v_mov_existente.operacao_id;

    return jsonb_build_object(
      'operacao_id', v_mov_existente.operacao_id,
      'movimentacao_principal_id', v_mov_existente.id,
      'animal_id', v_mov_existente.animal_id,
      'codigo_identificacao', v_animal.codigo_identificacao,
      'categoria', v_animal.categoria,
      'numero_matriz', v_animal.numero_matriz,
      'pasto_origem_id', v_mov_existente.pasto_origem_id,
      'pasto_destino_id', v_mov_existente.pasto_destino_id,
      'data_movimentacao', v_mov_existente.data_movimentacao,
      'quantidade_animais', coalesce(array_length(v_movs_existentes, 1), 1),
      'crias_acompanhantes_ids', to_jsonb(v_crias_existentes),
      'movimentacoes_ids', to_jsonb(v_movs_existentes),
      'idempotente', true
    );
  end if;

  select *
    into v_pasto_destino
    from public.pastos p
   where p.id = p_pasto_destino_id;

  if not found then
    raise exception 'Pasto de destino informado não foi encontrado.' using errcode = 'P0002';
  end if;

  if not v_pasto_destino.ativo then
    raise exception 'Não é permitido transferir animais para um pasto inativo.' using errcode = '22023';
  end if;

  select *
    into v_animal
    from public.animais a
   where a.id = p_animal_id
   for update;

  if not found then
    raise exception 'Animal informado não foi encontrado no cadastro.' using errcode = 'P0002';
  end if;

  if v_animal.categoria = 'BEZERRO_AO_PE' then
    raise exception 'Bezerros ao pé não podem ser transferidos isoladamente. Movimente a matriz correspondente ou registre o desmame primeiro.'
      using errcode = '23514';
  end if;

  if p_pasto_origem_esperado_id is not null and v_animal.pasto_id <> p_pasto_origem_esperado_id then
    raise exception 'O pasto atual do animal foi alterado por outra operação. Atualize a tela antes de confirmar.'
      using errcode = '23514';
  end if;

  if v_animal.pasto_id = p_pasto_destino_id then
    raise exception 'O pasto de destino deve ser diferente do pasto atual do animal.'
      using errcode = '23514';
  end if;

  v_operacao_id := gen_random_uuid();

  perform set_config('ger.skip_animal_update_audit', 'on', true);

  insert into public.movimentacoes (
    operacao_id,
    animal_id,
    pasto_origem_id,
    pasto_destino_id,
    data_movimentacao,
    acompanhando_mae_id,
    chave_idempotencia,
    operador_id
  )
  values (
    v_operacao_id,
    v_animal.id,
    v_animal.pasto_id,
    p_pasto_destino_id,
    v_data,
    null,
    p_chave_idempotencia,
    v_uid
  )
  returning * into v_mov_principal;

  update public.animais
     set pasto_id = p_pasto_destino_id,
         updated_by = v_uid
   where id = v_animal.id;

  v_movimentacoes_ids := array_append(v_movimentacoes_ids, v_mov_principal.id);

  if v_animal.categoria = 'MATRIZ' then
    for v_cria in
      select *
        from public.animais c
       where c.mae_id = v_animal.id
         and c.categoria = 'BEZERRO_AO_PE'
       order by c.id asc
       for update
    loop
      if v_cria.pasto_id = p_pasto_destino_id then
        raise exception 'Inconsistência detectada: cria acompanhante % já se encontra no pasto de destino.',
          v_cria.codigo_identificacao
          using errcode = '23514';
      end if;

      insert into public.movimentacoes (
        operacao_id,
        animal_id,
        pasto_origem_id,
        pasto_destino_id,
        data_movimentacao,
        acompanhando_mae_id,
        chave_idempotencia,
        operador_id
      )
      values (
        v_operacao_id,
        v_cria.id,
        v_cria.pasto_id,
        p_pasto_destino_id,
        v_data,
        v_animal.id,
        p_chave_idempotencia,
        v_uid
      )
      returning * into v_mov_cria;

      update public.animais
         set pasto_id = p_pasto_destino_id,
             updated_by = v_uid
       where id = v_cria.id;

      v_crias_movidas_ids := array_append(v_crias_movidas_ids, v_cria.id);
      v_movimentacoes_ids := array_append(v_movimentacoes_ids, v_mov_cria.id);
    end loop;
  end if;

  perform set_config('ger.skip_animal_update_audit', '', true);

  if private.usuario_e_admin() then
    v_origem_auditoria := 'ADMIN_UI';
  else
    v_origem_auditoria := 'USUARIO_AUTENTICADO';
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    v_origem_auditoria,
    'REGISTRO_MOVIMENTACAO',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'MOVIMENTACAO',
      'registro_id', v_operacao_id,
      'operacao_id', v_operacao_id,
      'animal_id', v_animal.id,
      'codigo_identificacao', v_animal.codigo_identificacao,
      'categoria', v_animal.categoria,
      'numero_matriz', v_animal.numero_matriz,
      'pasto_origem_id', v_animal.pasto_id,
      'pasto_destino_id', p_pasto_destino_id,
      'data_movimentacao', v_data,
      'quantidade_animais', array_length(v_movimentacoes_ids, 1),
      'crias_acompanhantes_ids', to_jsonb(v_crias_movidas_ids)
    ))
  );

  return jsonb_build_object(
    'operacao_id', v_operacao_id,
    'movimentacao_principal_id', v_mov_principal.id,
    'animal_id', v_animal.id,
    'codigo_identificacao', v_animal.codigo_identificacao,
    'categoria', v_animal.categoria,
    'numero_matriz', v_animal.numero_matriz,
    'pasto_origem_id', v_animal.pasto_id,
    'pasto_destino_id', p_pasto_destino_id,
    'data_movimentacao', v_data,
    'quantidade_animais', array_length(v_movimentacoes_ids, 1),
    'crias_acompanhantes_ids', to_jsonb(v_crias_movidas_ids),
    'movimentacoes_ids', to_jsonb(v_movimentacoes_ids),
    'idempotente', false
  );
end;
$$;

-- 10. Atualizar private.consultar_rebanho e private.obter_rastreabilidade_animal (SPEC-09)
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
      a.codigo_identificacao,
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
      mae.codigo_identificacao as mae_codigo_identificacao,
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
        or lower(b.codigo_identificacao) like '%' || v_busca_clean || '%'
        or coalesce(b.numero_matriz::text, '') like '%' || v_busca_clean || '%'
        or coalesce(b.mae_numero_matriz::text, '') like '%' || v_busca_clean || '%'
        or lower(coalesce(b.mae_codigo_identificacao, '')) like '%' || v_busca_clean || '%'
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
      a.codigo_identificacao,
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
      mae.codigo_identificacao as mae_codigo_identificacao,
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
        or lower(b.codigo_identificacao) like '%' || v_busca_clean || '%'
        or coalesce(b.numero_matriz::text, '') like '%' || v_busca_clean || '%'
        or coalesce(b.mae_numero_matriz::text, '') like '%' || v_busca_clean || '%'
        or lower(coalesce(b.mae_codigo_identificacao, '')) like '%' || v_busca_clean || '%'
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
        'codigo_identificacao', pg.codigo_identificacao,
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
        'mae_codigo_identificacao', pg.mae_codigo_identificacao,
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
      'codigo_identificacao', a.codigo_identificacao,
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
      'codigo_identificacao', m.codigo_identificacao,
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
        'codigo_identificacao', c.codigo_identificacao,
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
              'codigo_identificacao', ca.codigo_identificacao,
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
        'cria_codigo_identificacao', ca.codigo_identificacao,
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
        'acompanhando_mae_codigo_identificacao', mae_mov.codigo_identificacao,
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
