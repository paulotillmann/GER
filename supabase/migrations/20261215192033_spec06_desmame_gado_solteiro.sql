-- GER — SPEC-06 — Desmame e Gado Solteiro

-- 1. Tabela public.desmames
create table if not exists public.desmames (
  id uuid primary key default gen_random_uuid(),
  cria_id uuid not null references public.animais(id) on delete restrict,
  mae_id uuid not null references public.animais(id) on delete restrict,
  data_desmame date not null
    constraint desmames_data_desmame_check check (data_desmame >= date '1900-01-01'),
  chave_idempotencia uuid not null,
  operador_id uuid not null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint desmames_cria_mae_distintos_check check (cria_id <> mae_id)
);

create unique index if not exists idx_desmames_cria_id_unique
  on public.desmames (cria_id);

create unique index if not exists idx_desmames_chave_idempotencia_unique
  on public.desmames (chave_idempotencia);

create index if not exists idx_desmames_mae_id
  on public.desmames (mae_id);

create index if not exists idx_desmames_operador_id
  on public.desmames (operador_id);

create index if not exists idx_desmames_data_desmame
  on public.desmames (data_desmame desc, created_at desc);

revoke all on table public.desmames from public, anon, authenticated;
grant select on table public.desmames to authenticated;

alter table public.desmames enable row level security;

drop policy if exists desmames_select_authorized on public.desmames;
create policy desmames_select_authorized
  on public.desmames
  for select
  to authenticated
  using ((select private.usuario_tem_tela('DESMAMES')));

-- 2. Ativar tela DESMAMES no catálogo existente
update public.telas
   set implementada = true,
       descricao = 'Registro transacional de desmame (BEZERRO_AO_PE para SOLTEIRO) e consulta de crias ao pé e gado solteiro com vínculo materno (SPEC-06).'
 where codigo = 'DESMAMES';

-- 3. Expandir eventos auditáveis em public.auditoria_acesso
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
      'REATIVACAO_VACINA',
      'CRIACAO_VACINA',
      'EDICAO_VACINA',
      'INATIVACAO_VACINA',
      'CRIACAO_ANIMAL',
      'EDICAO_ANIMAL',
      'CRIACAO_MATRIZ',
      'PROMOCAO_MATRIZ',
      'CONFIGURACAO_CONTADOR_MATRIZ',
      'REGISTRO_NASCIMENTO',
      'CRIACAO_CRIA_LEGADA',
      'REGISTRO_DESMAME'
    )
  );

-- 4. Atualizar política SELECT única de public.animais contemplando tela DESMAMES (sem vazar MATRIZ para quem só tem DESMAMES)
drop policy if exists animais_select_authorized on public.animais;
create policy animais_select_authorized
  on public.animais
  for select
  to authenticated
  using (
    (select private.usuario_tem_tela('ANIMAIS'))
    or (
      (select private.usuario_tem_tela('MATRIZES'))
      and categoria = 'MATRIZ'
    )
    or (
      (select private.usuario_tem_tela('NASCIMENTOS'))
      and categoria = 'BEZERRO_AO_PE'
    )
    or (
      (select private.usuario_tem_tela('DESMAMES'))
      and categoria in ('BEZERRO_AO_PE', 'SOLTEIRO')
    )
  );

-- 5. Atualizar private.audit_animal() para evitar EDICAO_ANIMAL redundante durante registro de desmame controlado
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

-- 6. Seletores mínimos e projeção de origem para tela DESMAMES (lógica SECURITY DEFINER em private + wrappers SECURITY INVOKER em public)
create or replace function private.listar_racas_seletor_desmames()
returns table (
  id uuid,
  nome text,
  ativo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.usuario_tem_tela('DESMAMES') then
    raise exception 'Acesso negado aos seletores do módulo de desmames.' using errcode = '42501';
  end if;

  return query
  select r.id, r.nome, r.ativo
    from public.racas r
   order by r.nome asc;
end;
$$;

create or replace function private.listar_pastos_seletor_desmames()
returns table (
  id uuid,
  nome text,
  fazenda text,
  ativo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.usuario_tem_tela('DESMAMES') then
    raise exception 'Acesso negado aos seletores do módulo de desmames.' using errcode = '42501';
  end if;

  return query
  select p.id, p.nome, p.fazenda, p.ativo
    from public.pastos p
   order by p.fazenda asc, p.nome asc;
end;
$$;

create or replace function private.listar_maes_seletor_desmames()
returns table (
  id uuid,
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

create or replace function private.listar_origens_nascimento_desmames()
returns table (
  cria_id uuid,
  parto_id uuid,
  data_parto date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.usuario_tem_tela('DESMAMES') then
    raise exception 'Acesso negado às origens de nascimento para desmame.' using errcode = '42501';
  end if;

  return query
  select
    cp.cria_id,
    cp.parto_id,
    p.data_parto
  from public.crias_parto cp
  join public.partos p on p.id = cp.parto_id
  join public.animais a on a.id = cp.cria_id
  where a.categoria in ('BEZERRO_AO_PE', 'SOLTEIRO');
end;
$$;

revoke all on function private.listar_racas_seletor_desmames() from public, anon, authenticated;
grant execute on function private.listar_racas_seletor_desmames() to authenticated;

revoke all on function private.listar_pastos_seletor_desmames() from public, anon, authenticated;
grant execute on function private.listar_pastos_seletor_desmames() to authenticated;

revoke all on function private.listar_maes_seletor_desmames() from public, anon, authenticated;
grant execute on function private.listar_maes_seletor_desmames() to authenticated;

revoke all on function private.listar_origens_nascimento_desmames() from public, anon, authenticated;
grant execute on function private.listar_origens_nascimento_desmames() to authenticated;

create or replace function public.ger_listar_racas_seletor_desmames()
returns table (
  id uuid,
  nome text,
  ativo boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select id, nome, ativo from private.listar_racas_seletor_desmames();
$$;

create or replace function public.ger_listar_pastos_seletor_desmames()
returns table (
  id uuid,
  nome text,
  fazenda text,
  ativo boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select id, nome, fazenda, ativo from private.listar_pastos_seletor_desmames();
$$;

create or replace function public.ger_listar_maes_seletor_desmames()
returns table (
  id uuid,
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
    categoria,
    numero_matriz,
    raca_id,
    pasto_id,
    crias_ao_pe_count,
    total_crias_count,
    com_bezerro_ao_pe
  from private.listar_maes_seletor_desmames();
$$;

create or replace function public.ger_listar_origens_nascimento_desmames()
returns table (
  cria_id uuid,
  parto_id uuid,
  data_parto date
)
language sql
stable
security invoker
set search_path = ''
as $$
  select cria_id, parto_id, data_parto
  from private.listar_origens_nascimento_desmames();
$$;

revoke all on function public.ger_listar_racas_seletor_desmames() from public, anon;
grant execute on function public.ger_listar_racas_seletor_desmames() to authenticated;

revoke all on function public.ger_listar_pastos_seletor_desmames() from public, anon;
grant execute on function public.ger_listar_pastos_seletor_desmames() to authenticated;

revoke all on function public.ger_listar_maes_seletor_desmames() from public, anon;
grant execute on function public.ger_listar_maes_seletor_desmames() to authenticated;

revoke all on function public.ger_listar_origens_nascimento_desmames() from public, anon;
grant execute on function public.ger_listar_origens_nascimento_desmames() to authenticated;

-- 7. Operação transacional de desmame (SECURITY DEFINER em private + wrapper SECURITY INVOKER em public)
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

  -- Lock determinístico #1: chave de idempotência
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
      'mae_id', v_desmame_existente.mae_id,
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

  -- Lock determinístico #2: linha da cria (impede concorrência de desmame duplo)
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

  -- Lock determinístico #3: linha da mãe
  select *
    into v_mae
    from public.animais
   where id = v_cria.mae_id
   for update;

  if not found then
    raise exception 'Mãe vinculada à cria não foi localizada.' using errcode = 'P0002';
  end if;

  -- Validar data contra parto conhecido (sem inventar data completa para legados)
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

  -- Atualiza apenas categoria para SOLTEIRO mantendo UUID, mae_id, pasto_id, origem_cadastro e parto de origem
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
      'mae_id', v_cria.mae_id,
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
    'mae_id', v_desmame.mae_id,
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

revoke all on function private.registrar_desmame(uuid, date, uuid) from public, anon, authenticated;
grant execute on function private.registrar_desmame(uuid, date, uuid) to authenticated;

create or replace function public.ger_registrar_desmame(
  p_cria_id uuid,
  p_data_desmame date,
  p_chave_idempotencia uuid
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.registrar_desmame(
    p_cria_id,
    p_data_desmame,
    p_chave_idempotencia
  );
$$;

revoke all on function public.ger_registrar_desmame(uuid, date, uuid) from public, anon;
grant execute on function public.ger_registrar_desmame(uuid, date, uuid) to authenticated;
