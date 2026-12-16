-- GER — SPEC-02 — Cadastros Básicos: Pastos, Raças e Vacinas

-- 1. Função utilitária de normalização de texto (trim + colapso de espaços internos)
create or replace function private.normalize_text_single_space(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_value, '')), '\s+', ' ', 'g');
$$;

-- 2. Tabelas autorizadas pela SPEC-02
create table if not exists public.pastos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  fazenda text not null,
  ativo boolean not null default true,
  created_by uuid null references public.usuarios(id) on delete restrict,
  updated_by uuid null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pastos_nome_len_check check (char_length(btrim(nome)) between 1 and 120),
  constraint pastos_fazenda_len_check check (char_length(btrim(fazenda)) between 1 and 120)
);

create unique index if not exists idx_pastos_fazenda_nome_normalizado
  on public.pastos (
    lower(regexp_replace(btrim(fazenda), '\s+', ' ', 'g')),
    lower(regexp_replace(btrim(nome), '\s+', ' ', 'g'))
  );

create index if not exists idx_pastos_created_by
  on public.pastos (created_by);

create index if not exists idx_pastos_updated_by
  on public.pastos (updated_by);

create index if not exists idx_pastos_ativo_fazenda_nome
  on public.pastos (ativo, fazenda, nome);

create table if not exists public.racas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  ativo boolean not null default true,
  created_by uuid null references public.usuarios(id) on delete restrict,
  updated_by uuid null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint racas_nome_len_check check (char_length(btrim(nome)) between 1 and 120)
);

create unique index if not exists idx_racas_nome_normalizado
  on public.racas (lower(regexp_replace(btrim(nome), '\s+', ' ', 'g')));

create index if not exists idx_racas_created_by
  on public.racas (created_by);

create index if not exists idx_racas_updated_by
  on public.racas (updated_by);

create index if not exists idx_racas_ativo_nome
  on public.racas (ativo, nome);

create table if not exists public.vacinas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  ativo boolean not null default true,
  created_by uuid null references public.usuarios(id) on delete restrict,
  updated_by uuid null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vacinas_nome_len_check check (char_length(btrim(nome)) between 1 and 120)
);

create unique index if not exists idx_vacinas_nome_normalizado
  on public.vacinas (lower(regexp_replace(btrim(nome), '\s+', ' ', 'g')));

create index if not exists idx_vacinas_created_by
  on public.vacinas (created_by);

create index if not exists idx_vacinas_updated_by
  on public.vacinas (updated_by);

create index if not exists idx_vacinas_ativo_nome
  on public.vacinas (ativo, nome);

-- 3. Ativar telas da SPEC-02 no catálogo existente (reaproveitando códigos pré-semeados)
update public.telas
   set implementada = true,
       descricao = case codigo
         when 'PASTOS' then 'Cadastro de pastos e fazendas vinculadas (SPEC-02).'
         when 'RACAS' then 'Cadastro de raças bovinas (SPEC-02).'
         when 'VACINAS' then 'Cadastro de vacinas sanitárias (SPEC-02).'
         else descricao
       end
 where codigo in ('PASTOS', 'RACAS', 'VACINAS');

-- 4. Expandir eventos auditáveis em public.auditoria_acesso preservando imutabilidade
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
      'REATIVACAO_VACINA'
    )
  );

-- 5. Triggers de normalização, metadados de autoria e auditoria automática
create or replace function private.prepare_pasto()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  new.nome := private.normalize_text_single_space(new.nome);
  new.fazenda := private.normalize_text_single_space(new.fazenda);

  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.now();
    new.updated_at := new.created_at;
    if current_user in ('authenticated', 'anon') or new.created_by is null then
      new.created_by := v_uid;
    end if;
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := v_uid;
    end if;
  else
    new.id := old.id;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := pg_catalog.now();
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := v_uid;
    end if;
  end if;

  return new;
end;
$$;

create or replace function private.prepare_catalogo_simples()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  new.nome := private.normalize_text_single_space(new.nome);

  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.now();
    new.updated_at := new.created_at;
    if current_user in ('authenticated', 'anon') or new.created_by is null then
      new.created_by := v_uid;
    end if;
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := v_uid;
    end if;
  else
    new.id := old.id;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := pg_catalog.now();
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := v_uid;
    end if;
  end if;

  return new;
end;
$$;

create or replace function private.audit_cadastro_basico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entidade text := tg_argv[0];
  v_uid uuid := (select auth.uid());
  v_origem text;
  v_evento text;
  v_new_json jsonb := to_jsonb(new);
  v_old_json jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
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
    v_evento := 'CRIACAO_' || v_entidade;
    v_detalhes := jsonb_strip_nulls(jsonb_build_object(
      'entidade', v_entidade,
      'registro_id', new.id,
      'nome', new.nome,
      'fazenda', v_new_json ->> 'fazenda',
      'ativo', new.ativo
    ));
  else
    if new.ativo is distinct from old.ativo then
      v_evento := case when new.ativo then 'REATIVACAO_' else 'INATIVACAO_' end || v_entidade;
      v_detalhes := jsonb_strip_nulls(jsonb_build_object(
        'entidade', v_entidade,
        'registro_id', new.id,
        'nome', new.nome,
        'fazenda', v_new_json ->> 'fazenda',
        'ativo_anterior', old.ativo,
        'ativo_novo', new.ativo
      ));
    elsif (v_new_json ->> 'nome') is distinct from (v_old_json ->> 'nome')
       or (v_new_json ->> 'fazenda') is distinct from (v_old_json ->> 'fazenda') then
      v_evento := 'EDICAO_' || v_entidade;
      v_detalhes := jsonb_strip_nulls(jsonb_build_object(
        'entidade', v_entidade,
        'registro_id', new.id,
        'nome', new.nome,
        'nome_anterior', v_old_json ->> 'nome',
        'fazenda', v_new_json ->> 'fazenda',
        'fazenda_anterior', v_old_json ->> 'fazenda',
        'ativo', new.ativo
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

drop trigger if exists trg_pastos_prepare on public.pastos;
create trigger trg_pastos_prepare
  before insert or update on public.pastos
  for each row execute function private.prepare_pasto();

drop trigger if exists trg_racas_prepare on public.racas;
create trigger trg_racas_prepare
  before insert or update on public.racas
  for each row execute function private.prepare_catalogo_simples();

drop trigger if exists trg_vacinas_prepare on public.vacinas;
create trigger trg_vacinas_prepare
  before insert or update on public.vacinas
  for each row execute function private.prepare_catalogo_simples();

drop trigger if exists trg_pastos_audit on public.pastos;
create trigger trg_pastos_audit
  after insert or update on public.pastos
  for each row execute function private.audit_cadastro_basico('PASTO');

drop trigger if exists trg_racas_audit on public.racas;
create trigger trg_racas_audit
  after insert or update on public.racas
  for each row execute function private.audit_cadastro_basico('RACA');

drop trigger if exists trg_vacinas_audit on public.vacinas;
create trigger trg_vacinas_audit
  after insert or update on public.vacinas
  for each row execute function private.audit_cadastro_basico('VACINA');

revoke all on function private.normalize_text_single_space(text) from public, anon, authenticated;
grant execute on function private.normalize_text_single_space(text) to authenticated;

revoke all on function private.prepare_pasto() from public, anon, authenticated;
grant execute on function private.prepare_pasto() to authenticated;

revoke all on function private.prepare_catalogo_simples() from public, anon, authenticated;
grant execute on function private.prepare_catalogo_simples() to authenticated;

revoke all on function private.audit_cadastro_basico() from public, anon, authenticated;

-- 6. Grants mínimos e RLS (sem DELETE físico)
revoke all on table public.pastos, public.racas, public.vacinas from public, anon, authenticated;
grant select, insert, update on table public.pastos, public.racas, public.vacinas to authenticated;

alter table public.pastos enable row level security;
alter table public.racas enable row level security;
alter table public.vacinas enable row level security;

drop policy if exists pastos_select_authorized on public.pastos;
create policy pastos_select_authorized
  on public.pastos
  for select
  to authenticated
  using ((select private.usuario_tem_tela('PASTOS')));

drop policy if exists pastos_insert_authorized on public.pastos;
create policy pastos_insert_authorized
  on public.pastos
  for insert
  to authenticated
  with check ((select private.usuario_tem_tela('PASTOS')));

drop policy if exists pastos_update_authorized on public.pastos;
create policy pastos_update_authorized
  on public.pastos
  for update
  to authenticated
  using ((select private.usuario_tem_tela('PASTOS')))
  with check ((select private.usuario_tem_tela('PASTOS')));

drop policy if exists racas_select_authorized on public.racas;
create policy racas_select_authorized
  on public.racas
  for select
  to authenticated
  using ((select private.usuario_tem_tela('RACAS')));

drop policy if exists racas_insert_authorized on public.racas;
create policy racas_insert_authorized
  on public.racas
  for insert
  to authenticated
  with check ((select private.usuario_tem_tela('RACAS')));

drop policy if exists racas_update_authorized on public.racas;
create policy racas_update_authorized
  on public.racas
  for update
  to authenticated
  using ((select private.usuario_tem_tela('RACAS')))
  with check ((select private.usuario_tem_tela('RACAS')));

drop policy if exists vacinas_select_authorized on public.vacinas;
create policy vacinas_select_authorized
  on public.vacinas
  for select
  to authenticated
  using ((select private.usuario_tem_tela('VACINAS')));

drop policy if exists vacinas_insert_authorized on public.vacinas;
create policy vacinas_insert_authorized
  on public.vacinas
  for insert
  to authenticated
  with check ((select private.usuario_tem_tela('VACINAS')));

drop policy if exists vacinas_update_authorized on public.vacinas;
create policy vacinas_update_authorized
  on public.vacinas
  for update
  to authenticated
  using ((select private.usuario_tem_tela('VACINAS')))
  with check ((select private.usuario_tem_tela('VACINAS')));

-- 7. RPCs operacionais da SPEC-02 (SECURITY INVOKER, search_path fixo)
create or replace function public.ger_salvar_pasto(
  p_id uuid,
  p_nome text,
  p_fazenda text
)
returns public.pastos
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_nome text := private.normalize_text_single_space(p_nome);
  v_fazenda text := private.normalize_text_single_space(p_fazenda);
  v_row public.pastos%rowtype;
begin
  if not private.usuario_tem_tela('PASTOS') then
    raise exception 'Acesso negado ao cadastro de pastos.' using errcode = '42501';
  end if;

  if char_length(v_nome) < 1 or char_length(v_nome) > 120 then
    raise exception 'Informe o nome do pasto (entre 1 e 120 caracteres).' using errcode = '22023';
  end if;

  if char_length(v_fazenda) < 1 or char_length(v_fazenda) > 120 then
    raise exception 'Informe o nome da fazenda (entre 1 e 120 caracteres).' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.pastos (nome, fazenda)
    values (v_nome, v_fazenda)
    returning * into v_row;
  else
    select * into v_row from public.pastos where id = p_id for update;
    if not found then
      raise exception 'Pasto não encontrado.' using errcode = 'P0002';
    end if;

    update public.pastos
       set nome = v_nome,
           fazenda = v_fazenda
     where id = p_id
    returning * into v_row;
  end if;

  return v_row;
exception
  when unique_violation then
    raise exception 'Já existe um pasto cadastrado com este nome na fazenda "%".', v_fazenda
      using errcode = '23505';
end;
$$;

create or replace function public.ger_alterar_status_pasto(
  p_id uuid,
  p_ativo boolean
)
returns public.pastos
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.pastos%rowtype;
begin
  if not private.usuario_tem_tela('PASTOS') then
    raise exception 'Acesso negado ao cadastro de pastos.' using errcode = '42501';
  end if;

  if p_id is null or p_ativo is null then
    raise exception 'Identificador e status de ativação são obrigatórios.' using errcode = '22023';
  end if;

  select * into v_row from public.pastos where id = p_id for update;
  if not found then
    raise exception 'Pasto não encontrado.' using errcode = 'P0002';
  end if;

  update public.pastos
     set ativo = p_ativo
   where id = p_id
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.ger_salvar_raca(
  p_id uuid,
  p_nome text
)
returns public.racas
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_nome text := private.normalize_text_single_space(p_nome);
  v_row public.racas%rowtype;
begin
  if not private.usuario_tem_tela('RACAS') then
    raise exception 'Acesso negado ao cadastro de raças.' using errcode = '42501';
  end if;

  if char_length(v_nome) < 1 or char_length(v_nome) > 120 then
    raise exception 'Informe o nome da raça (entre 1 e 120 caracteres).' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.racas (nome)
    values (v_nome)
    returning * into v_row;
  else
    select * into v_row from public.racas where id = p_id for update;
    if not found then
      raise exception 'Raça não encontrada.' using errcode = 'P0002';
    end if;

    update public.racas
       set nome = v_nome
     where id = p_id
    returning * into v_row;
  end if;

  return v_row;
exception
  when unique_violation then
    raise exception 'Já existe uma raça cadastrada com o nome "%".', v_nome
      using errcode = '23505';
end;
$$;

create or replace function public.ger_alterar_status_raca(
  p_id uuid,
  p_ativo boolean
)
returns public.racas
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.racas%rowtype;
begin
  if not private.usuario_tem_tela('RACAS') then
    raise exception 'Acesso negado ao cadastro de raças.' using errcode = '42501';
  end if;

  if p_id is null or p_ativo is null then
    raise exception 'Identificador e status de ativação são obrigatórios.' using errcode = '22023';
  end if;

  select * into v_row from public.racas where id = p_id for update;
  if not found then
    raise exception 'Raça não encontrada.' using errcode = 'P0002';
  end if;

  update public.racas
     set ativo = p_ativo
   where id = p_id
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.ger_salvar_vacina(
  p_id uuid,
  p_nome text
)
returns public.vacinas
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_nome text := private.normalize_text_single_space(p_nome);
  v_row public.vacinas%rowtype;
begin
  if not private.usuario_tem_tela('VACINAS') then
    raise exception 'Acesso negado ao cadastro de vacinas.' using errcode = '42501';
  end if;

  if char_length(v_nome) < 1 or char_length(v_nome) > 120 then
    raise exception 'Informe o nome da vacina (entre 1 e 120 caracteres).' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.vacinas (nome)
    values (v_nome)
    returning * into v_row;
  else
    select * into v_row from public.vacinas where id = p_id for update;
    if not found then
      raise exception 'Vacina não encontrada.' using errcode = 'P0002';
    end if;

    update public.vacinas
       set nome = v_nome
     where id = p_id
    returning * into v_row;
  end if;

  return v_row;
exception
  when unique_violation then
    raise exception 'Já existe uma vacina cadastrada com o nome "%".', v_nome
      using errcode = '23505';
end;
$$;

create or replace function public.ger_alterar_status_vacina(
  p_id uuid,
  p_ativo boolean
)
returns public.vacinas
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.vacinas%rowtype;
begin
  if not private.usuario_tem_tela('VACINAS') then
    raise exception 'Acesso negado ao cadastro de vacinas.' using errcode = '42501';
  end if;

  if p_id is null or p_ativo is null then
    raise exception 'Identificador e status de ativação são obrigatórios.' using errcode = '22023';
  end if;

  select * into v_row from public.vacinas where id = p_id for update;
  if not found then
    raise exception 'Vacina não encontrada.' using errcode = 'P0002';
  end if;

  update public.vacinas
     set ativo = p_ativo
   where id = p_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.ger_salvar_pasto(uuid, text, text) from public, anon;
grant execute on function public.ger_salvar_pasto(uuid, text, text) to authenticated;

revoke all on function public.ger_alterar_status_pasto(uuid, boolean) from public, anon;
grant execute on function public.ger_alterar_status_pasto(uuid, boolean) to authenticated;

revoke all on function public.ger_salvar_raca(uuid, text) from public, anon;
grant execute on function public.ger_salvar_raca(uuid, text) to authenticated;

revoke all on function public.ger_alterar_status_raca(uuid, boolean) from public, anon;
grant execute on function public.ger_alterar_status_raca(uuid, boolean) to authenticated;

revoke all on function public.ger_salvar_vacina(uuid, text) from public, anon;
grant execute on function public.ger_salvar_vacina(uuid, text) to authenticated;

revoke all on function public.ger_alterar_status_vacina(uuid, boolean) from public, anon;
grant execute on function public.ger_alterar_status_vacina(uuid, boolean) to authenticated;
