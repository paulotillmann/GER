-- GER — Baixa de Gado Solteiro (Abate, Morte, Descarte, Venda) com preservação histórica e reversão

-- 1. Permitir 'VENDA' em public.animais.tipo_baixa exclusivamente para categoria SOLTEIRO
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
    where conname = 'animais_venda_apenas_solteiro_check'
      and conrelid = 'public.animais'::regclass
  ) then
    alter table public.animais drop constraint animais_venda_apenas_solteiro_check;
  end if;
end $$;

alter table public.animais
  add constraint animais_tipo_baixa_check
    check (tipo_baixa is null or tipo_baixa in ('ABATE', 'MORTE', 'DESCARTE', 'VENDA'));

alter table public.animais
  add constraint animais_venda_apenas_solteiro_check
    check (tipo_baixa is null or tipo_baixa <> 'VENDA' or categoria = 'SOLTEIRO');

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
      'CORRECAO_VACINACAO'
    )
  );

-- 3. RPC para registrar baixa de solteiro (ABATE, MORTE, DESCARTE, VENDA)
create or replace function private.registrar_baixa_solteiro(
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
  if not private.usuario_tem_tela('SOLTEIROS') then
    raise exception 'Acesso negado para registrar baixa de gado solteiro.' using errcode = '42501';
  end if;

  if p_animal_id is null then
    raise exception 'Informe o animal solteiro que será baixado.' using errcode = '22023';
  end if;

  if v_tipo not in ('ABATE', 'MORTE', 'DESCARTE', 'VENDA') then
    raise exception 'Tipo de baixa inválido. Informe Abate, Morte, Descarte ou Venda.' using errcode = '22023';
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
    raise exception 'Animal solteiro não encontrado.' using errcode = 'P0002';
  end if;

  if v_animal.categoria <> 'SOLTEIRO' then
    raise exception 'Apenas animais da categoria Solteiro podem receber baixa nesta tela.' using errcode = '23514';
  end if;

  if not v_animal.ativo then
    raise exception 'Este animal já está baixado (%). Reverta a baixa antes de registrar outra.',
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
    'BAIXA_SOLTEIRO',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'ANIMAL',
      'registro_id', v_animal.id,
      'codigo_identificacao', v_animal.codigo_identificacao,
      'sexo', v_animal.sexo,
      'tipo_baixa', v_tipo,
      'data_baixa', p_data_baixa,
      'observacao', v_obs
    ))
  );

  return v_animal;
end;
$$;

create or replace function public.ger_registrar_baixa_solteiro(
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
  return private.registrar_baixa_solteiro(
    p_animal_id,
    p_tipo_baixa,
    p_data_baixa,
    p_observacao
  );
end;
$$;

revoke all on function private.registrar_baixa_solteiro(uuid, text, date, text) from public, anon;
grant execute on function private.registrar_baixa_solteiro(uuid, text, date, text) to authenticated;
revoke all on function public.ger_registrar_baixa_solteiro(uuid, text, date, text) from public, anon;
grant execute on function public.ger_registrar_baixa_solteiro(uuid, text, date, text) to authenticated;

-- 4. RPC para reverter baixa de solteiro (qualquer usuário com acesso a SOLTEIROS)
create or replace function private.reverter_baixa_solteiro(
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
  if not private.usuario_tem_tela('SOLTEIROS') then
    raise exception 'Acesso negado para reverter baixa de gado solteiro.' using errcode = '42501';
  end if;

  if p_animal_id is null then
    raise exception 'Informe o animal solteiro que será reativado.' using errcode = '22023';
  end if;

  select *
    into v_animal
    from public.animais
   where id = p_animal_id
   for update;

  if not found then
    raise exception 'Animal solteiro não encontrado.' using errcode = 'P0002';
  end if;

  if v_animal.categoria <> 'SOLTEIRO' then
    raise exception 'Apenas animais da categoria Solteiro podem ter baixa revertida nesta tela.' using errcode = '23514';
  end if;

  if v_animal.ativo then
    raise exception 'Este animal já está ativo.' using errcode = '23514';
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
    'REVERSAO_BAIXA_SOLTEIRO',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'ANIMAL',
      'registro_id', v_animal.id,
      'codigo_identificacao', v_animal.codigo_identificacao,
      'sexo', v_animal.sexo,
      'tipo_baixa_anterior', v_tipo_anterior,
      'data_baixa_anterior', v_data_anterior,
      'observacao_baixa_anterior', v_obs_anterior,
      'observacao_reversao', v_obs
    ))
  );

  return v_animal;
end;
$$;

create or replace function public.ger_reverter_baixa_solteiro(
  p_animal_id uuid,
  p_observacao text default null
)
returns public.animais
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return private.reverter_baixa_solteiro(
    p_animal_id,
    p_observacao
  );
end;
$$;

revoke all on function private.reverter_baixa_solteiro(uuid, text) from public, anon;
grant execute on function private.reverter_baixa_solteiro(uuid, text) to authenticated;
revoke all on function public.ger_reverter_baixa_solteiro(uuid, text) from public, anon;
grant execute on function public.ger_reverter_baixa_solteiro(uuid, text) to authenticated;
