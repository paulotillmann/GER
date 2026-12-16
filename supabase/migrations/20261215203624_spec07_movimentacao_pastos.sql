-- GER — SPEC-07 — Movimentação entre Pastos

-- 1. Tabela public.movimentacoes
create table if not exists public.movimentacoes (
  id uuid primary key default gen_random_uuid(),
  operacao_id uuid not null,
  animal_id uuid not null references public.animais(id) on delete restrict,
  pasto_origem_id uuid not null references public.pastos(id) on delete restrict,
  pasto_destino_id uuid not null references public.pastos(id) on delete restrict,
  data_movimentacao date not null
    constraint movimentacoes_data_check check (data_movimentacao >= date '1900-01-01'),
  acompanhando_mae_id uuid null references public.animais(id) on delete restrict,
  chave_idempotencia uuid not null,
  operador_id uuid not null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint movimentacoes_origem_destino_distintos_check check (pasto_origem_id <> pasto_destino_id),
  constraint movimentacoes_acompanhando_distinto_check check (
    acompanhando_mae_id is null or acompanhando_mae_id <> animal_id
  )
);

create unique index if not exists idx_movimentacoes_chave_idempotencia_principal_unique
  on public.movimentacoes (chave_idempotencia)
  where acompanhando_mae_id is null;

create unique index if not exists idx_movimentacoes_operacao_principal_unique
  on public.movimentacoes (operacao_id)
  where acompanhando_mae_id is null;

create unique index if not exists idx_movimentacoes_operacao_animal_unique
  on public.movimentacoes (operacao_id, animal_id);

create index if not exists idx_movimentacoes_animal_id
  on public.movimentacoes (animal_id, data_movimentacao desc, created_at desc);

create index if not exists idx_movimentacoes_pasto_origem_id
  on public.movimentacoes (pasto_origem_id);

create index if not exists idx_movimentacoes_pasto_destino_id
  on public.movimentacoes (pasto_destino_id);

create index if not exists idx_movimentacoes_acompanhando_mae_id
  on public.movimentacoes (acompanhando_mae_id)
  where acompanhando_mae_id is not null;

create index if not exists idx_movimentacoes_operador_id
  on public.movimentacoes (operador_id);

create index if not exists idx_movimentacoes_data
  on public.movimentacoes (data_movimentacao desc, created_at desc);

revoke all on table public.movimentacoes from public, anon, authenticated;
grant select on table public.movimentacoes to authenticated;

alter table public.movimentacoes enable row level security;

drop policy if exists movimentacoes_select_authorized on public.movimentacoes;
create policy movimentacoes_select_authorized
  on public.movimentacoes
  for select
  to authenticated
  using ((select private.usuario_tem_tela('MOVIMENTACOES')));

-- 2. Ativar tela MOVIMENTACOES no catálogo existente
update public.telas
   set implementada = true,
       descricao = 'Transferência individual entre pastos com acompanhamento automático de crias ao pé e histórico rastreável (SPEC-07).'
 where codigo = 'MOVIMENTACOES';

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
      'REGISTRO_DESMAME',
      'REGISTRO_MOVIMENTACAO'
    )
  );

-- 4. Atualizar política SELECT única de public.animais contemplando tela MOVIMENTACOES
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
    or (select private.usuario_tem_tela('MOVIMENTACOES'))
  );

-- 5. Alinhar ordem global de lock em private.registrar_desmame (sempre mãe primeiro -> cria depois)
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
  v_mae_id_lookup uuid;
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

  -- Lookup leve para manter ordem global de lock anti-deadlock: mãe primeiro -> cria depois
  select a.mae_id
    into v_mae_id_lookup
    from public.animais a
   where a.id = p_cria_id;

  if not found then
    raise exception 'Cria informada não foi encontrada no cadastro de animais.' using errcode = 'P0002';
  end if;

  if v_mae_id_lookup is not null then
    select *
      into v_mae
      from public.animais
     where id = v_mae_id_lookup
     for update;

    if not found then
      raise exception 'Mãe vinculada à cria não foi localizada.' using errcode = 'P0002';
    end if;
  end if;

  -- Lock determinístico #3: linha da cria após o lock da mãe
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

  if v_mae.id is null or v_mae.id <> v_cria.mae_id then
    select *
      into v_mae
      from public.animais
     where id = v_cria.mae_id
     for update;

    if not found then
      raise exception 'Mãe vinculada à cria não foi localizada.' using errcode = 'P0002';
    end if;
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

-- 6. Seletores mínimos para tela MOVIMENTACOES (lógica SECURITY DEFINER em private + wrappers SECURITY INVOKER em public)
create or replace function private.listar_pastos_seletor_movimentacoes()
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
  if not private.usuario_tem_tela('MOVIMENTACOES') then
    raise exception 'Acesso negado aos seletores de movimentação.' using errcode = '42501';
  end if;

  return query
  select p.id, p.nome, p.fazenda, p.ativo
    from public.pastos p
   order by p.fazenda asc, p.nome asc;
end;
$$;

create or replace function private.listar_racas_seletor_movimentacoes()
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
  if not private.usuario_tem_tela('MOVIMENTACOES') then
    raise exception 'Acesso negado aos seletores de movimentação.' using errcode = '42501';
  end if;

  return query
  select r.id, r.nome, r.ativo
    from public.racas r
   order by r.nome asc;
end;
$$;

create or replace function private.listar_operadores_seletor_movimentacoes()
returns table (
  id uuid,
  nome text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.usuario_tem_tela('MOVIMENTACOES') then
    raise exception 'Acesso negado aos seletores de operadores da movimentação.' using errcode = '42501';
  end if;

  return query
  select u.id, u.nome
    from public.usuarios u
   where exists (
     select 1
       from public.movimentacoes m
      where m.operador_id = u.id
   )
   order by u.nome asc;
end;
$$;

revoke all on function private.listar_pastos_seletor_movimentacoes() from public, anon, authenticated;
grant execute on function private.listar_pastos_seletor_movimentacoes() to authenticated;

revoke all on function private.listar_racas_seletor_movimentacoes() from public, anon, authenticated;
grant execute on function private.listar_racas_seletor_movimentacoes() to authenticated;

revoke all on function private.listar_operadores_seletor_movimentacoes() from public, anon, authenticated;
grant execute on function private.listar_operadores_seletor_movimentacoes() to authenticated;

create or replace function public.ger_listar_pastos_seletor_movimentacoes()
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
  select id, nome, fazenda, ativo
  from private.listar_pastos_seletor_movimentacoes();
$$;

create or replace function public.ger_listar_racas_seletor_movimentacoes()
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
  select id, nome, ativo
  from private.listar_racas_seletor_movimentacoes();
$$;

create or replace function public.ger_listar_operadores_seletor_movimentacoes()
returns table (
  id uuid,
  nome text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select id, nome
  from private.listar_operadores_seletor_movimentacoes();
$$;

revoke all on function public.ger_listar_pastos_seletor_movimentacoes() from public, anon;
grant execute on function public.ger_listar_pastos_seletor_movimentacoes() to authenticated;

revoke all on function public.ger_listar_racas_seletor_movimentacoes() from public, anon;
grant execute on function public.ger_listar_racas_seletor_movimentacoes() to authenticated;

revoke all on function public.ger_listar_operadores_seletor_movimentacoes() from public, anon;
grant execute on function public.ger_listar_operadores_seletor_movimentacoes() to authenticated;

-- 7. Operação transacional de movimentação entre pastos (SECURITY DEFINER em private + wrapper SECURITY INVOKER em public)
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

  -- Lock #1: chave de idempotência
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

  -- Lock #2: linha do animal selecionado
  select *
    into v_animal
    from public.animais a
   where a.id = p_animal_id
   for update;

  if not found then
    raise exception 'Animal informado não foi encontrado no cadastro.' using errcode = 'P0002';
  end if;

  -- T07.04: bloquear movimentação isolada de cria ao pé
  if v_animal.categoria = 'BEZERRO_AO_PE' then
    raise exception 'Bezerros ao pé não podem ser transferidos isoladamente. Movimente a matriz correspondente ou registre o desmame primeiro.'
      using errcode = '23514';
  end if;

  if p_pasto_origem_esperado_id is not null and v_animal.pasto_id <> p_pasto_origem_esperado_id then
    raise exception 'O pasto atual do animal foi alterado por outra operação. Atualize a tela antes de confirmar.'
      using errcode = '23514';
  end if;

  -- T07.05: destino distinto da origem real atual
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

  -- Lock #3 (quando MATRIZ): trava crias ao pé em ordem determinística (ORDER BY id ASC) após o lock da mãe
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
          upper(left(v_cria.id::text, 8))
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

revoke all on function private.registrar_movimentacao(uuid, uuid, uuid, date, uuid) from public, anon, authenticated;
grant execute on function private.registrar_movimentacao(uuid, uuid, uuid, date, uuid) to authenticated;

create or replace function public.ger_registrar_movimentacao(
  p_animal_id uuid,
  p_pasto_destino_id uuid,
  p_chave_idempotencia uuid,
  p_data_movimentacao date default null,
  p_pasto_origem_esperado_id uuid default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.registrar_movimentacao(
    p_animal_id,
    p_pasto_destino_id,
    p_chave_idempotencia,
    p_data_movimentacao,
    p_pasto_origem_esperado_id
  );
$$;

revoke all on function public.ger_registrar_movimentacao(uuid, uuid, uuid, date, uuid) from public, anon;
grant execute on function public.ger_registrar_movimentacao(uuid, uuid, uuid, date, uuid) to authenticated;
