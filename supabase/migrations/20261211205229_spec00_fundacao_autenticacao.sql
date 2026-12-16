-- GER — SPEC-00 — Fundação, Arquitetura e Autenticação
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.perfis (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text,
  is_admin boolean not null default false,
  protegido boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint perfis_nome_len_check check (char_length(btrim(nome)) between 2 and 80)
);

create unique index if not exists idx_perfis_nome_normalizado
  on public.perfis (lower(btrim(nome)));

create table if not exists public.telas (
  codigo text primary key,
  nome text not null,
  rota text not null unique,
  descricao text,
  implementada boolean not null default false,
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint telas_codigo_format_check check (codigo ~ '^[A-Z0-9_]{2,64}$'),
  constraint telas_nome_len_check check (char_length(btrim(nome)) between 2 and 100),
  constraint telas_rota_format_check check (rota ~ '^/[a-z0-9/_-]*$')
);

create table if not exists public.perfil_telas (
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  tela_codigo text not null references public.telas(codigo) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (perfil_id, tela_codigo)
);

create index if not exists idx_perfil_telas_tela_codigo
  on public.perfil_telas (tela_codigo);

create table if not exists public.usuarios (
  id uuid primary key references auth.users(id) on delete restrict,
  nome text not null,
  email text not null,
  status text not null default 'PENDENTE',
  perfil_id uuid null references public.perfis(id) on delete restrict,
  aprovado_por uuid null references public.usuarios(id) on delete restrict,
  aprovado_em timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint usuarios_nome_len_check check (char_length(btrim(nome)) between 2 and 120),
  constraint usuarios_email_len_check check (char_length(btrim(email)) >= 3),
  constraint usuarios_status_check check (status in ('PENDENTE', 'ATIVO', 'BLOQUEADO')),
  constraint usuarios_pendente_sem_perfil_check check (
    status <> 'PENDENTE'
    or (perfil_id is null and aprovado_por is null and aprovado_em is null)
  ),
  constraint usuarios_ativo_exige_perfil_check check (
    status <> 'ATIVO'
    or perfil_id is not null
  )
);

create index if not exists idx_usuarios_perfil_id
  on public.usuarios (perfil_id);

create index if not exists idx_usuarios_aprovado_por
  on public.usuarios (aprovado_por);

create index if not exists idx_usuarios_status
  on public.usuarios (status);

create index if not exists idx_usuarios_email_lower
  on public.usuarios (lower(email));

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists trg_perfis_set_updated_at on public.perfis;
create trigger trg_perfis_set_updated_at
  before update on public.perfis
  for each row execute function private.set_updated_at();

drop trigger if exists trg_telas_set_updated_at on public.telas;
create trigger trg_telas_set_updated_at
  before update on public.telas
  for each row execute function private.set_updated_at();

drop trigger if exists trg_usuarios_set_updated_at on public.usuarios;
create trigger trg_usuarios_set_updated_at
  before update on public.usuarios
  for each row execute function private.set_updated_at();

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_nome text;
begin
  v_email := coalesce(
    nullif(btrim(new.email), ''),
    new.id::text || '@ger.local'
  );

  v_nome := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(split_part(v_email, '@', 1)), ''),
    'Usuario'
  );

  if char_length(v_nome) < 2 then
    v_nome := rpad(v_nome, 2, '_');
  elsif char_length(v_nome) > 120 then
    v_nome := left(v_nome, 120);
  end if;

  insert into public.usuarios (
    id,
    nome,
    email,
    status,
    perfil_id,
    aprovado_por,
    aprovado_em
  )
  values (
    new.id,
    v_nome,
    v_email,
    'PENDENTE',
    null,
    null,
    null
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function private.handle_auth_user_email_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email and nullif(btrim(new.email), '') is not null then
    update public.usuarios
       set email = btrim(new.email)
     where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function private.handle_auth_user_email_sync();

create or replace function private.usuario_esta_ativo()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuarios u
    where u.id = (select auth.uid())
      and u.status = 'ATIVO'
      and u.perfil_id is not null
  );
$$;

create or replace function private.usuario_e_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuarios u
    join public.perfis p on p.id = u.perfil_id
    where u.id = (select auth.uid())
      and u.status = 'ATIVO'
      and p.is_admin = true
  );
$$;

create or replace function private.usuario_tem_tela(p_tela_codigo text)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuarios u
    join public.perfis p on p.id = u.perfil_id
    where u.id = (select auth.uid())
      and u.status = 'ATIVO'
      and (
        p.is_admin = true
        or exists (
          select 1
          from public.perfil_telas pt
          where pt.perfil_id = u.perfil_id
            and pt.tela_codigo = p_tela_codigo
        )
      )
  );
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.usuario_esta_ativo() to authenticated;
grant execute on function private.usuario_e_admin() to authenticated;
grant execute on function private.usuario_tem_tela(text) to authenticated;

revoke all on table public.usuarios, public.perfis, public.telas, public.perfil_telas
  from public, anon, authenticated;

grant select on table public.usuarios, public.perfis, public.telas, public.perfil_telas
  to authenticated;

alter table public.perfis enable row level security;
alter table public.telas enable row level security;
alter table public.perfil_telas enable row level security;
alter table public.usuarios enable row level security;

drop policy if exists usuarios_select_own on public.usuarios;
create policy usuarios_select_own
  on public.usuarios
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists perfis_select_own_when_active on public.perfis;
create policy perfis_select_own_when_active
  on public.perfis
  for select
  to authenticated
  using (
    (select private.usuario_esta_ativo())
    and exists (
      select 1
      from public.usuarios u
      where u.id = (select auth.uid())
        and u.perfil_id = perfis.id
    )
  );

drop policy if exists telas_select_permitted_when_active on public.telas;
create policy telas_select_permitted_when_active
  on public.telas
  for select
  to authenticated
  using (
    (select private.usuario_esta_ativo())
    and (
      (select private.usuario_e_admin())
      or exists (
        select 1
        from public.usuarios u
        join public.perfil_telas pt on pt.perfil_id = u.perfil_id
        where u.id = (select auth.uid())
          and pt.tela_codigo = telas.codigo
      )
    )
  );

drop policy if exists perfil_telas_select_own_when_active on public.perfil_telas;
create policy perfil_telas_select_own_when_active
  on public.perfil_telas
  for select
  to authenticated
  using (
    (select private.usuario_esta_ativo())
    and exists (
      select 1
      from public.usuarios u
      where u.id = (select auth.uid())
        and u.perfil_id = perfil_telas.perfil_id
    )
  );
