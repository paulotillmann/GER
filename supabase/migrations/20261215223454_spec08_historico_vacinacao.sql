-- GER — SPEC-08 — Histórico de Vacinação

-- 1. Tabela public.aplicacoes_vacina
create table if not exists public.aplicacoes_vacina (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animais(id) on delete restrict,
  vacina_id uuid not null references public.vacinas(id) on delete restrict,
  data_aplicacao date not null
    constraint aplicacoes_vacina_data_check check (data_aplicacao >= date '1900-01-01'),
  confirmou_duplicidade_mesmo_dia boolean not null default false,
  chave_idempotencia uuid not null,
  status text not null default 'ATIVA'
    constraint aplicacoes_vacina_status_check check (status in ('ATIVA', 'RETIFICADA')),
  corrigido_em timestamptz null,
  corrigido_por uuid null references public.usuarios(id) on delete restrict,
  motivo_correcao text null
    constraint aplicacoes_vacina_motivo_len_check check (
      motivo_correcao is null or char_length(btrim(motivo_correcao)) between 5 and 300
    ),
  substituida_por_id uuid null references public.aplicacoes_vacina(id) on delete restrict,
  chave_idempotencia_correcao uuid null,
  operador_id uuid not null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint aplicacoes_vacina_correcao_invariante_check check (
    (
      status = 'ATIVA'
      and corrigido_em is null
      and corrigido_por is null
      and motivo_correcao is null
      and substituida_por_id is null
      and chave_idempotencia_correcao is null
    )
    or (
      status = 'RETIFICADA'
      and corrigido_em is not null
      and corrigido_por is not null
      and motivo_correcao is not null
      and chave_idempotencia_correcao is not null
    )
  ),
  constraint aplicacoes_vacina_substituida_distinta_check check (
    substituida_por_id is null or substituida_por_id <> id
  )
);

create unique index if not exists idx_aplicacoes_vacina_chave_idempotencia_unique
  on public.aplicacoes_vacina (chave_idempotencia);

create unique index if not exists idx_aplicacoes_vacina_chave_corr_unique
  on public.aplicacoes_vacina (chave_idempotencia_correcao)
  where chave_idempotencia_correcao is not null;

create index if not exists idx_aplicacoes_vacina_animal_data
  on public.aplicacoes_vacina (animal_id, data_aplicacao desc, created_at desc);

create index if not exists idx_aplicacoes_vacina_vacina_id
  on public.aplicacoes_vacina (vacina_id);

create index if not exists idx_aplicacoes_vacina_operador_id
  on public.aplicacoes_vacina (operador_id);

create index if not exists idx_aplicacoes_vacina_corrigido_por
  on public.aplicacoes_vacina (corrigido_por)
  where corrigido_por is not null;

create index if not exists idx_aplicacoes_vacina_substituida_por
  on public.aplicacoes_vacina (substituida_por_id)
  where substituida_por_id is not null;

create index if not exists idx_aplicacoes_vacina_data
  on public.aplicacoes_vacina (data_aplicacao desc, created_at desc);

revoke all on table public.aplicacoes_vacina from public, anon, authenticated;
grant select on table public.aplicacoes_vacina to authenticated;

alter table public.aplicacoes_vacina enable row level security;

drop policy if exists aplicacoes_vacina_select_authorized on public.aplicacoes_vacina;
create policy aplicacoes_vacina_select_authorized
  on public.aplicacoes_vacina
  for select
  to authenticated
  using ((select private.usuario_tem_tela('VACINACOES')));

-- 2. Ativar tela VACINACOES no catálogo existente
update public.telas
   set implementada = true,
       descricao = 'Registro individual e histórico cronológico de vacinação por animal com correção rastreável (SPEC-08).'
 where codigo = 'VACINACOES';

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
      'REGISTRO_NASCIMENTO',
      'CRIACAO_CRIA_LEGADA',
      'REGISTRO_DESMAME',
      'REGISTRO_MOVIMENTACAO',
      'REGISTRO_VACINACAO',
      'CORRECAO_VACINACAO'
    )
  );

-- 4. Atualizar política SELECT única de public.animais contemplando tela VACINACOES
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
    or (select private.usuario_tem_tela('VACINACOES'))
  );

-- 5. Seletores mínimos para tela VACINACOES (lógica SECURITY DEFINER em private + wrappers SECURITY INVOKER em public)
create or replace function private.listar_vacinas_seletor_vacinacoes()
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
  if not private.usuario_tem_tela('VACINACOES') then
    raise exception 'Acesso negado aos seletores de vacinação.' using errcode = '42501';
  end if;

  return query
  select v.id, v.nome, v.ativo
    from public.vacinas v
   order by v.ativo desc, v.nome asc;
end;
$$;

create or replace function private.listar_pastos_seletor_vacinacoes()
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
  if not private.usuario_tem_tela('VACINACOES') then
    raise exception 'Acesso negado aos seletores de vacinação.' using errcode = '42501';
  end if;

  return query
  select p.id, p.nome, p.fazenda, p.ativo
    from public.pastos p
   order by p.fazenda asc, p.nome asc;
end;
$$;

create or replace function private.listar_racas_seletor_vacinacoes()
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
  if not private.usuario_tem_tela('VACINACOES') then
    raise exception 'Acesso negado aos seletores de vacinação.' using errcode = '42501';
  end if;

  return query
  select r.id, r.nome, r.ativo
    from public.racas r
   order by r.nome asc;
end;
$$;

create or replace function private.listar_operadores_seletor_vacinacoes()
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
  if not private.usuario_tem_tela('VACINACOES') then
    raise exception 'Acesso negado aos seletores de operadores da vacinação.' using errcode = '42501';
  end if;

  return query
  select u.id, u.nome
    from public.usuarios u
   where exists (
     select 1
       from public.aplicacoes_vacina av
      where av.operador_id = u.id
         or av.corrigido_por = u.id
   )
   order by u.nome asc;
end;
$$;

create or replace function private.listar_origens_nascimento_vacinacoes()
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
  if not private.usuario_tem_tela('VACINACOES') then
    raise exception 'Acesso negado às datas de parto conhecidas para validação de vacinação.' using errcode = '42501';
  end if;

  return query
  select cp.cria_id, p.id as parto_id, p.data_parto
    from public.crias_parto cp
    join public.partos p on p.id = cp.parto_id
   order by p.data_parto desc;
end;
$$;

revoke all on function private.listar_vacinas_seletor_vacinacoes() from public, anon, authenticated;
grant execute on function private.listar_vacinas_seletor_vacinacoes() to authenticated;

revoke all on function private.listar_pastos_seletor_vacinacoes() from public, anon, authenticated;
grant execute on function private.listar_pastos_seletor_vacinacoes() to authenticated;

revoke all on function private.listar_racas_seletor_vacinacoes() from public, anon, authenticated;
grant execute on function private.listar_racas_seletor_vacinacoes() to authenticated;

revoke all on function private.listar_operadores_seletor_vacinacoes() from public, anon, authenticated;
grant execute on function private.listar_operadores_seletor_vacinacoes() to authenticated;

revoke all on function private.listar_origens_nascimento_vacinacoes() from public, anon, authenticated;
grant execute on function private.listar_origens_nascimento_vacinacoes() to authenticated;

create or replace function public.ger_listar_vacinas_seletor_vacinacoes()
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
  from private.listar_vacinas_seletor_vacinacoes();
$$;

create or replace function public.ger_listar_pastos_seletor_vacinacoes()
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
  from private.listar_pastos_seletor_vacinacoes();
$$;

create or replace function public.ger_listar_racas_seletor_vacinacoes()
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
  from private.listar_racas_seletor_vacinacoes();
$$;

create or replace function public.ger_listar_operadores_seletor_vacinacoes()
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
  from private.listar_operadores_seletor_vacinacoes();
$$;

create or replace function public.ger_listar_origens_nascimento_vacinacoes()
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
  from private.listar_origens_nascimento_vacinacoes();
$$;

revoke all on function public.ger_listar_vacinas_seletor_vacinacoes() from public, anon;
grant execute on function public.ger_listar_vacinas_seletor_vacinacoes() to authenticated;

revoke all on function public.ger_listar_pastos_seletor_vacinacoes() from public, anon;
grant execute on function public.ger_listar_pastos_seletor_vacinacoes() to authenticated;

revoke all on function public.ger_listar_racas_seletor_vacinacoes() from public, anon;
grant execute on function public.ger_listar_racas_seletor_vacinacoes() to authenticated;

revoke all on function public.ger_listar_operadores_seletor_vacinacoes() from public, anon;
grant execute on function public.ger_listar_operadores_seletor_vacinacoes() to authenticated;

revoke all on function public.ger_listar_origens_nascimento_vacinacoes() from public, anon;
grant execute on function public.ger_listar_origens_nascimento_vacinacoes() to authenticated;

-- 6. RPC transacional de registro de aplicação de vacina
create or replace function private.registrar_aplicacao_vacina(
  p_animal_id uuid,
  p_vacina_id uuid,
  p_data_aplicacao date,
  p_chave_idempotencia uuid,
  p_confirmar_duplicidade_mesmo_dia boolean default false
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
  v_existente public.aplicacoes_vacina%rowtype;
  v_vacina public.vacinas%rowtype;
  v_animal public.animais%rowtype;
  v_data_parto date := null;
  v_aplicacao public.aplicacoes_vacina%rowtype;
begin
  if not private.usuario_tem_tela('VACINACOES') then
    raise exception 'Acesso negado ao registro de aplicações de vacina.' using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Usuário autenticado obrigatório para registrar aplicação de vacina.' using errcode = '42501';
  end if;

  if p_chave_idempotencia is null then
    raise exception 'Chave de idempotência obrigatória para impedir duplicidade acidental.'
      using errcode = '22023';
  end if;

  if p_animal_id is null then
    raise exception 'Selecione o animal que recebeu a vacina.' using errcode = '22023';
  end if;

  if p_vacina_id is null then
    raise exception 'Selecione a vacina aplicada.' using errcode = '22023';
  end if;

  if p_data_aplicacao is null then
    raise exception 'Informe a data completa da aplicação da vacina.' using errcode = '22023';
  end if;

  if p_data_aplicacao < date '1900-01-01' or p_data_aplicacao > v_hoje then
    raise exception 'A data da aplicação deve estar entre 01/01/1900 e a data atual (%).',
      to_char(v_hoje, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  -- Lock #1: chave de idempotência
  perform pg_advisory_xact_lock(hashtext('ger_vacina_idem:' || p_chave_idempotencia::text));

  select *
    into v_existente
    from public.aplicacoes_vacina av
   where av.chave_idempotencia = p_chave_idempotencia;

  if found then
    if v_existente.animal_id <> p_animal_id
       or v_existente.vacina_id <> p_vacina_id
       or v_existente.data_aplicacao <> p_data_aplicacao then
      raise exception 'Chave de idempotência já utilizada para outra aplicação de vacina.'
        using errcode = '23505';
    end if;

    select * into v_animal from public.animais where id = v_existente.animal_id;
    select * into v_vacina from public.vacinas where id = v_existente.vacina_id;

    return jsonb_build_object(
      'aplicacao_id', v_existente.id,
      'animal_id', v_existente.animal_id,
      'vacina_id', v_existente.vacina_id,
      'vacina_nome', v_vacina.nome,
      'categoria', v_animal.categoria,
      'numero_matriz', v_animal.numero_matriz,
      'data_aplicacao', v_existente.data_aplicacao,
      'confirmou_duplicidade_mesmo_dia', v_existente.confirmou_duplicidade_mesmo_dia,
      'status', v_existente.status,
      'idempotente', true
    );
  end if;

  select *
    into v_vacina
    from public.vacinas v
   where v.id = p_vacina_id;

  if not found then
    raise exception 'Vacina informada não foi encontrada no cadastro.' using errcode = 'P0002';
  end if;

  if not v_vacina.ativo then
    raise exception 'Não é permitido registrar nova aplicação com vacina inativa.'
      using errcode = '22023';
  end if;

  -- Lock #2: linha do animal
  select *
    into v_animal
    from public.animais a
   where a.id = p_animal_id
   for update;

  if not found then
    raise exception 'Animal informado não foi encontrado no cadastro.' using errcode = 'P0002';
  end if;

  -- Validar contra data completa de nascimento conhecida (sem inventar data para legados)
  select p.data_parto
    into v_data_parto
    from public.crias_parto cp
    join public.partos p on p.id = cp.parto_id
   where cp.cria_id = v_animal.id;

  if found and p_data_aplicacao < v_data_parto then
    raise exception 'A data da aplicação não pode ser anterior ao nascimento registrado do animal (%).',
      to_char(v_data_parto, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  -- Proteção contra duplicidade aparente no mesmo dia sem confirmação consciente
  if exists (
    select 1
      from public.aplicacoes_vacina av
     where av.animal_id = v_animal.id
       and av.vacina_id = v_vacina.id
       and av.data_aplicacao = p_data_aplicacao
       and av.status = 'ATIVA'
  ) and not coalesce(p_confirmar_duplicidade_mesmo_dia, false) then
    raise exception 'DUPLICIDADE_MESMO_DIA: Já existe aplicação registrada da vacina "%" para este animal em %. Confirme explicitamente para registrar uma dose adicional legítima no mesmo dia.',
      v_vacina.nome,
      to_char(p_data_aplicacao, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  insert into public.aplicacoes_vacina (
    animal_id,
    vacina_id,
    data_aplicacao,
    confirmou_duplicidade_mesmo_dia,
    chave_idempotencia,
    operador_id
  )
  values (
    v_animal.id,
    v_vacina.id,
    p_data_aplicacao,
    coalesce(p_confirmar_duplicidade_mesmo_dia, false),
    p_chave_idempotencia,
    v_uid
  )
  returning * into v_aplicacao;

  if private.usuario_e_admin() then
    v_origem_auditoria := 'ADMIN_UI';
  else
    v_origem_auditoria := 'USUARIO_AUTENTICADO';
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    v_origem_auditoria,
    'REGISTRO_VACINACAO',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'VACINACAO',
      'registro_id', v_aplicacao.id,
      'animal_id', v_animal.id,
      'sexo', v_animal.sexo,
      'categoria', v_animal.categoria,
      'numero_matriz', v_animal.numero_matriz,
      'mae_id', v_animal.mae_id,
      'vacina_id', v_vacina.id,
      'vacina_nome', v_vacina.nome,
      'data_aplicacao', v_aplicacao.data_aplicacao,
      'confirmou_duplicidade_mesmo_dia', v_aplicacao.confirmou_duplicidade_mesmo_dia
    ))
  );

  return jsonb_build_object(
    'aplicacao_id', v_aplicacao.id,
    'animal_id', v_aplicacao.animal_id,
    'vacina_id', v_aplicacao.vacina_id,
    'vacina_nome', v_vacina.nome,
    'categoria', v_animal.categoria,
    'numero_matriz', v_animal.numero_matriz,
    'data_aplicacao', v_aplicacao.data_aplicacao,
    'confirmou_duplicidade_mesmo_dia', v_aplicacao.confirmou_duplicidade_mesmo_dia,
    'status', v_aplicacao.status,
    'idempotente', false
  );
end;
$$;

-- 7. RPC transacional de correção rastreável (substituição ou estorno sem exclusão física)
create or replace function private.corrigir_aplicacao_vacina(
  p_aplicacao_id uuid,
  p_motivo text,
  p_chave_idempotencia uuid,
  p_substituir boolean default false,
  p_nova_vacina_id uuid default null,
  p_nova_data_aplicacao date default null,
  p_confirmar_duplicidade_mesmo_dia boolean default false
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
  v_motivo text := private.normalize_text_single_space(p_motivo);
  v_corr_existente public.aplicacoes_vacina%rowtype;
  v_animal_lookup uuid;
  v_animal public.animais%rowtype;
  v_orig public.aplicacoes_vacina%rowtype;
  v_vacina_orig public.vacinas%rowtype;
  v_vacina_nova public.vacinas%rowtype;
  v_nova public.aplicacoes_vacina%rowtype;
  v_data_parto date := null;
  v_substituida_por_id uuid := null;
  v_now timestamptz := pg_catalog.now();
begin
  if not private.usuario_tem_tela('VACINACOES') then
    raise exception 'Acesso negado à correção de aplicações de vacina.' using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Usuário autenticado obrigatório para corrigir aplicação de vacina.' using errcode = '42501';
  end if;

  if p_chave_idempotencia is null then
    raise exception 'Chave de idempotência obrigatória para impedir correção duplicada.'
      using errcode = '22023';
  end if;

  if p_aplicacao_id is null then
    raise exception 'Selecione o registro de aplicação que será corrigido.' using errcode = '22023';
  end if;

  if char_length(v_motivo) < 5 or char_length(v_motivo) > 300 then
    raise exception 'Informe uma justificativa entre 5 e 300 caracteres para a correção rastreável.'
      using errcode = '22023';
  end if;

  -- Lock #1: chave de idempotência da correção
  perform pg_advisory_xact_lock(hashtext('ger_vacina_corr_idem:' || p_chave_idempotencia::text));

  select *
    into v_corr_existente
    from public.aplicacoes_vacina av
   where av.chave_idempotencia_correcao = p_chave_idempotencia;

  if found then
    if v_corr_existente.id <> p_aplicacao_id then
      raise exception 'Chave de idempotência já utilizada na correção de outro registro.'
        using errcode = '23505';
    end if;

    return jsonb_build_object(
      'aplicacao_original_id', v_corr_existente.id,
      'substituida_por_id', v_corr_existente.substituida_por_id,
      'animal_id', v_corr_existente.animal_id,
      'status_original', v_corr_existente.status,
      'motivo_correcao', v_corr_existente.motivo_correcao,
      'idempotente', true
    );
  end if;

  select av.animal_id
    into v_animal_lookup
    from public.aplicacoes_vacina av
   where av.id = p_aplicacao_id;

  if not found then
    raise exception 'Aplicação de vacina informada não foi encontrada.' using errcode = 'P0002';
  end if;

  -- Ordem canônica anti-deadlock: trava animal primeiro -> aplicação depois
  select *
    into v_animal
    from public.animais a
   where a.id = v_animal_lookup
   for update;

  select *
    into v_orig
    from public.aplicacoes_vacina av
   where av.id = p_aplicacao_id
   for update;

  if v_orig.status <> 'ATIVA' then
    raise exception 'Esta aplicação já foi retificada anteriormente e não pode ser corrigida novamente.'
      using errcode = '23514';
  end if;

  select * into v_vacina_orig from public.vacinas v where v.id = v_orig.vacina_id;

  if coalesce(p_substituir, false) then
    if p_nova_vacina_id is null or p_nova_data_aplicacao is null then
      raise exception 'Para retificar com substituição, informe a nova vacina e a nova data completa.'
        using errcode = '22023';
    end if;

    if p_nova_data_aplicacao < date '1900-01-01' or p_nova_data_aplicacao > v_hoje then
      raise exception 'A nova data da aplicação deve estar entre 01/01/1900 e a data atual (%).',
        to_char(v_hoje, 'DD/MM/YYYY')
        using errcode = '23514';
    end if;

    select * into v_vacina_nova from public.vacinas v where v.id = p_nova_vacina_id;
    if not found then
      raise exception 'A vacina selecionada para substituição não foi encontrada.' using errcode = 'P0002';
    end if;

    if not v_vacina_nova.ativo and v_vacina_nova.id <> v_orig.vacina_id then
      raise exception 'Não é permitido substituir para uma vacina inativa.'
        using errcode = '22023';
    end if;

    if p_nova_vacina_id = v_orig.vacina_id and p_nova_data_aplicacao = v_orig.data_aplicacao then
      raise exception 'Informe uma vacina ou uma data diferente do registro original para retificar.'
        using errcode = '22023';
    end if;

    select p.data_parto
      into v_data_parto
      from public.crias_parto cp
      join public.partos p on p.id = cp.parto_id
     where cp.cria_id = v_animal.id;

    if found and p_nova_data_aplicacao < v_data_parto then
      raise exception 'A nova data da aplicação não pode ser anterior ao nascimento registrado do animal (%).',
        to_char(v_data_parto, 'DD/MM/YYYY')
        using errcode = '23514';
    end if;

    if exists (
      select 1
        from public.aplicacoes_vacina av
       where av.animal_id = v_animal.id
         and av.vacina_id = v_vacina_nova.id
         and av.data_aplicacao = p_nova_data_aplicacao
         and av.status = 'ATIVA'
         and av.id <> v_orig.id
    ) and not coalesce(p_confirmar_duplicidade_mesmo_dia, false) then
      raise exception 'DUPLICIDADE_MESMO_DIA: Já existe outra aplicação ativa da vacina "%" para este animal em %. Confirme explicitamente para concluir a retificação.',
        v_vacina_nova.nome,
        to_char(p_nova_data_aplicacao, 'DD/MM/YYYY')
        using errcode = '23514';
    end if;

    insert into public.aplicacoes_vacina (
      animal_id,
      vacina_id,
      data_aplicacao,
      confirmou_duplicidade_mesmo_dia,
      chave_idempotencia,
      operador_id
    )
    values (
      v_animal.id,
      v_vacina_nova.id,
      p_nova_data_aplicacao,
      coalesce(p_confirmar_duplicidade_mesmo_dia, false),
      p_chave_idempotencia,
      v_uid
    )
    returning * into v_nova;

    v_substituida_por_id := v_nova.id;
  end if;

  update public.aplicacoes_vacina
     set status = 'RETIFICADA',
         corrigido_em = v_now,
         corrigido_por = v_uid,
         motivo_correcao = v_motivo,
         substituida_por_id = v_substituida_por_id,
         chave_idempotencia_correcao = p_chave_idempotencia
   where id = v_orig.id;

  if private.usuario_e_admin() then
    v_origem_auditoria := 'ADMIN_UI';
  else
    v_origem_auditoria := 'USUARIO_AUTENTICADO';
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    v_origem_auditoria,
    'CORRECAO_VACINACAO',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'VACINACAO',
      'registro_id', v_orig.id,
      'substituida_por_id', v_substituida_por_id,
      'animal_id', v_animal.id,
      'categoria', v_animal.categoria,
      'numero_matriz', v_animal.numero_matriz,
      'vacina_id', v_orig.vacina_id,
      'vacina_nome', v_vacina_orig.nome,
      'data_aplicacao', v_orig.data_aplicacao,
      'vacina_nova_id', case when p_substituir then v_vacina_nova.id else null end,
      'vacina_nova_nome', case when p_substituir then v_vacina_nova.nome else null end,
      'data_nova', case when p_substituir then p_nova_data_aplicacao else null end,
      'motivo_correcao', v_motivo,
      'tipo_correcao', case when p_substituir then 'SUBSTITUICAO' else 'ESTORNO_RASTREAVEL' end
    ))
  );

  return jsonb_build_object(
    'aplicacao_original_id', v_orig.id,
    'substituida_por_id', v_substituida_por_id,
    'animal_id', v_orig.animal_id,
    'status_original', 'RETIFICADA',
    'motivo_correcao', v_motivo,
    'idempotente', false
  );
end;
$$;

revoke all on function private.registrar_aplicacao_vacina(uuid, uuid, date, uuid, boolean) from public, anon, authenticated;
grant execute on function private.registrar_aplicacao_vacina(uuid, uuid, date, uuid, boolean) to authenticated;

revoke all on function private.corrigir_aplicacao_vacina(uuid, text, uuid, boolean, uuid, date, boolean) from public, anon, authenticated;
grant execute on function private.corrigir_aplicacao_vacina(uuid, text, uuid, boolean, uuid, date, boolean) to authenticated;

create or replace function public.ger_registrar_aplicacao_vacina(
  p_animal_id uuid,
  p_vacina_id uuid,
  p_data_aplicacao date,
  p_chave_idempotencia uuid,
  p_confirmar_duplicidade_mesmo_dia boolean default false
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.registrar_aplicacao_vacina(
    p_animal_id,
    p_vacina_id,
    p_data_aplicacao,
    p_chave_idempotencia,
    p_confirmar_duplicidade_mesmo_dia
  );
$$;

create or replace function public.ger_corrigir_aplicacao_vacina(
  p_aplicacao_id uuid,
  p_motivo text,
  p_chave_idempotencia uuid,
  p_substituir boolean default false,
  p_nova_vacina_id uuid default null,
  p_nova_data_aplicacao date default null,
  p_confirmar_duplicidade_mesmo_dia boolean default false
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.corrigir_aplicacao_vacina(
    p_aplicacao_id,
    p_motivo,
    p_chave_idempotencia,
    p_substituir,
    p_nova_vacina_id,
    p_nova_data_aplicacao,
    p_confirmar_duplicidade_mesmo_dia
  );
$$;

revoke all on function public.ger_registrar_aplicacao_vacina(uuid, uuid, date, uuid, boolean) from public, anon;
grant execute on function public.ger_registrar_aplicacao_vacina(uuid, uuid, date, uuid, boolean) to authenticated;

revoke all on function public.ger_corrigir_aplicacao_vacina(uuid, text, uuid, boolean, uuid, date, boolean) from public, anon;
grant execute on function public.ger_corrigir_aplicacao_vacina(uuid, text, uuid, boolean, uuid, date, boolean) to authenticated;
