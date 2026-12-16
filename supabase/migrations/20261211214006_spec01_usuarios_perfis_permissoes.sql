-- GER — SPEC-01 — Usuários, Perfis e Permissões

-- 1. Evolução controlada de colunas em tabelas da SPEC-00
alter table public.usuarios
  add column if not exists trocar_senha_obrigatorio boolean not null default false;

alter table public.telas
  add column if not exists somente_admin boolean not null default false;

-- 2. Tabela de auditoria de acesso (imutável via RLS)
create table if not exists public.auditoria_acesso (
  id uuid primary key default gen_random_uuid(),
  ator_id uuid null references public.usuarios(id) on delete restrict,
  ator_origem text not null,
  alvo_usuario_id uuid null references public.usuarios(id) on delete restrict,
  alvo_perfil_id uuid null references public.perfis(id) on delete set null,
  evento text not null,
  detalhes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint auditoria_acesso_origem_check check (
    ator_origem in ('ADMIN_UI', 'CLI_BOOTSTRAP', 'USUARIO_AUTENTICADO', 'SISTEMA')
  ),
  constraint auditoria_acesso_evento_check check (
    evento in (
      'BOOTSTRAP_ADMIN',
      'APROVACAO_USUARIO',
      'ATUALIZACAO_USUARIO',
      'BLOQUEIO_USUARIO',
      'REATIVACAO_USUARIO',
      'CRIACAO_PERFIL',
      'EDICAO_PERFIL',
      'EXCLUSAO_PERFIL',
      'TROCA_SENHA_OBRIGATORIA'
    )
  )
);

create index if not exists idx_auditoria_acesso_ator_id
  on public.auditoria_acesso (ator_id);

create index if not exists idx_auditoria_acesso_alvo_usuario_id
  on public.auditoria_acesso (alvo_usuario_id);

create index if not exists idx_auditoria_acesso_alvo_perfil_id
  on public.auditoria_acesso (alvo_perfil_id);

create index if not exists idx_auditoria_acesso_created_at_desc
  on public.auditoria_acesso (created_at desc);

-- 3. Estado de bootstrap único do primeiro administrador (schema privado)
create table if not exists private.bootstrap_estado (
  chave text primary key check (chave = 'PRIMEIRO_ADMIN'),
  admin_usuario_id uuid not null references public.usuarios(id) on delete restrict,
  executado_por text not null,
  executado_em timestamptz not null default now()
);

-- 4. Seeds idempotentes: perfil Administrador protegido e catálogo estável de telas
insert into public.perfis (nome, descricao, is_admin, protegido)
values (
  'Administrador',
  'Perfil administrativo integral protegido do sistema GER.',
  true,
  true
)
on conflict ((lower(btrim(nome)))) do update
  set is_admin = true,
      protegido = true;

insert into public.telas (codigo, nome, rota, descricao, implementada, somente_admin, ordem)
values
  ('INICIO', 'Início', '/', 'Painel inicial autenticado e atalhos autorizados.', true, false, 10),
  ('USUARIOS', 'Usuários', '/usuarios', 'Aprovação, bloqueio, reativação e atribuição de perfis.', true, true, 20),
  ('PERFIS', 'Perfis', '/perfis', 'Gestão de perfis de acesso e telas autorizadas.', true, true, 30),
  ('PASTOS', 'Pastos', '/pastos', 'Cadastro de pastos (SPEC-02).', false, false, 40),
  ('RACAS', 'Raças', '/racas', 'Cadastro de raças (SPEC-02).', false, false, 50),
  ('VACINAS', 'Vacinas', '/vacinas', 'Cadastro de vacinas (SPEC-02).', false, false, 60),
  ('ANIMAIS', 'Animais', '/animais', 'Cadastro e identificação de animais (SPEC-03).', false, false, 70),
  ('MATRIZES', 'Matrizes', '/matrizes', 'Matrizes e numeração sequencial (SPEC-04).', false, false, 80),
  ('NASCIMENTOS', 'Nascimentos', '/nascimentos', 'Parto e bezerro ao pé (SPEC-05).', false, false, 90),
  ('DESMAMES', 'Desmames', '/desmames', 'Desmame e gado solteiro (SPEC-06).', false, false, 100),
  ('MOVIMENTACOES', 'Movimentações', '/movimentacoes', 'Movimentação entre pastos (SPEC-07).', false, false, 110),
  ('VACINACOES', 'Vacinações', '/vacinacoes', 'Histórico de vacinação (SPEC-08).', false, false, 120),
  ('CONSULTAS', 'Consultas', '/consultas', 'Consultas e rastreabilidade (SPEC-09).', false, false, 130)
on conflict (codigo) do update
  set nome = excluded.nome,
      rota = excluded.rota,
      descricao = excluded.descricao,
      implementada = excluded.implementada,
      somente_admin = excluded.somente_admin,
      ordem = excluded.ordem;

-- 5. Helpers internos de governança no schema private
create or replace function private.usuario_email_confirmado(p_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select
    (select private.usuario_e_admin())
    and exists (
      select 1
      from auth.users au
      where au.id = p_user_id
        and au.email_confirmed_at is not null
    );
$$;

revoke all on function private.usuario_email_confirmado(uuid) from public, anon, authenticated;
grant execute on function private.usuario_email_confirmado(uuid) to authenticated;

-- Trigger de governança em public.usuarios
create or replace function private.enforce_usuarios_governance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_is_admin boolean := false;
  v_new_is_admin boolean := false;
  v_other_admins integer := 0;
  v_is_client_role boolean := current_user in ('authenticated', 'anon');
  v_has_history boolean := false;
begin
  if tg_op = 'DELETE' then
    select exists (
      select 1 from public.auditoria_acesso a
      where a.ator_id = old.id or a.alvo_usuario_id = old.id
    ) or exists (
      select 1 from public.usuarios u
      where u.aprovado_por = old.id and u.id <> old.id
    )
    into v_has_history;

    if v_has_history then
      raise exception 'USER_HISTORY_PROTECTED: Não é permitido excluir usuário com histórico de auditoria ou aprovações.'
        using errcode = 'P0001';
    end if;

    if old.status = 'ATIVO' and old.perfil_id is not null then
      select p.is_admin into v_old_is_admin from public.perfis p where p.id = old.perfil_id;
      if coalesce(v_old_is_admin, false) and v_is_client_role then
        perform pg_advisory_xact_lock(hashtext('ger_admin_governance_lock'));
        select count(*)
          into v_other_admins
          from public.usuarios u
          join public.perfis p on p.id = u.perfil_id
         where u.id <> old.id
           and u.status = 'ATIVO'
           and p.is_admin = true;
        if v_other_admins < 1 then
          raise exception 'LAST_ADMIN_PROTECTED: Não é permitido remover o último administrador ativo.'
            using errcode = 'P0001';
        end if;
      end if;
    end if;
    return old;
  end if;

  -- UPDATE: usuário comum ativo só pode limpar o próprio flag trocar_senha_obrigatorio
  if v_is_client_role and not private.usuario_e_admin() then
    if new.id <> (select auth.uid())
      or new.nome is distinct from old.nome
      or new.email is distinct from old.email
      or new.status is distinct from old.status
      or new.perfil_id is distinct from old.perfil_id
      or new.aprovado_por is distinct from old.aprovado_por
      or new.aprovado_em is distinct from old.aprovado_em
      or new.trocar_senha_obrigatorio <> false
    then
      raise exception 'INSUFFICIENT_PRIVILEGE: Apenas administradores ativos podem alterar dados cadastrais ou permissões.'
        using errcode = '42501';
    end if;
  end if;

  -- Registrar troca obrigatória de senha concluída
  if old.trocar_senha_obrigatorio = true and new.trocar_senha_obrigatorio = false then
    insert into public.auditoria_acesso (ator_id, ator_origem, alvo_usuario_id, evento, detalhes)
    values (
      coalesce((select auth.uid()), new.id),
      'USUARIO_AUTENTICADO',
      new.id,
      'TROCA_SENHA_OBRIGATORIA',
      jsonb_build_object('concluida', true)
    );
  end if;

  -- Proteção concorrente do último administrador ativo
  if old.perfil_id is not null then
    select p.is_admin into v_old_is_admin from public.perfis p where p.id = old.perfil_id;
  end if;
  if new.perfil_id is not null then
    select p.is_admin into v_new_is_admin from public.perfis p where p.id = new.perfil_id;
  end if;

  if old.status = 'ATIVO'
    and coalesce(v_old_is_admin, false) = true
    and (new.status <> 'ATIVO' or coalesce(v_new_is_admin, false) = false)
  then
    perform pg_advisory_xact_lock(hashtext('ger_admin_governance_lock'));
    select count(*)
      into v_other_admins
      from public.usuarios u
      join public.perfis p on p.id = u.perfil_id
     where u.id <> old.id
       and u.status = 'ATIVO'
       and p.is_admin = true;
    if v_other_admins < 1 then
      raise exception 'LAST_ADMIN_PROTECTED: Não é permitido bloquear ou rebaixar o último administrador ativo.'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_usuarios_governance on public.usuarios;
create trigger trg_usuarios_governance
  before update or delete on public.usuarios
  for each row execute function private.enforce_usuarios_governance();

-- Trigger de governança em public.perfis
create or replace function private.enforce_perfis_governance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_in_use boolean := false;
begin
  if tg_op = 'DELETE' then
    if old.protegido or old.is_admin then
      raise exception 'PROTECTED_PROFILE: O perfil Administrador protegido não pode ser excluído.'
        using errcode = 'P0001';
    end if;

    select exists (select 1 from public.usuarios u where u.perfil_id = old.id) into v_in_use;
    if v_in_use then
      raise exception 'PROFILE_IN_USE: Não é permitido excluir um perfil vinculado a usuários.'
        using errcode = 'P0001';
    end if;
    return old;
  end if;

  -- UPDATE
  if old.protegido or old.is_admin then
    if new.nome is distinct from old.nome
      or new.is_admin is distinct from old.is_admin
      or new.protegido is distinct from old.protegido
    then
      raise exception 'PROTECTED_PROFILE: Nome e privilégio do perfil Administrador protegido não podem ser alterados.'
        using errcode = 'P0001';
    end if;
  else
    if new.is_admin = true or new.protegido = true then
      raise exception 'PRIVILEGE_ESCALATION: Perfis personalizados não podem receber privilégio administrativo ou proteção.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_perfis_governance on public.perfis;
create trigger trg_perfis_governance
  before update or delete on public.perfis
  for each row execute function private.enforce_perfis_governance();

-- Trigger de governança em public.perfil_telas
create or replace function private.enforce_perfil_telas_governance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil_admin boolean := false;
  v_perfil_protegido boolean := false;
  v_tela_admin boolean := false;
  v_tela_implementada boolean := false;
begin
  select p.is_admin, p.protegido
    into v_perfil_admin, v_perfil_protegido
    from public.perfis p
   where p.id = new.perfil_id;

  if v_perfil_protegido or v_perfil_admin then
    raise exception 'PROTECTED_PROFILE: Permissões do perfil Administrador são integrais e imutáveis.'
      using errcode = 'P0001';
  end if;

  select t.somente_admin, t.implementada
    into v_tela_admin, v_tela_implementada
    from public.telas t
   where t.codigo = new.tela_codigo;

  if v_tela_admin then
    raise exception 'ADMIN_SCREEN_RESTRICTED: Telas administrativas são exclusivas do perfil Administrador.'
      using errcode = '42501';
  end if;

  if not v_tela_implementada then
    raise exception 'UNIMPLEMENTED_SCREEN: Não é permitido vincular telas de módulos ainda não implementados.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_perfil_telas_governance on public.perfil_telas;
create trigger trg_perfil_telas_governance
  before insert or update on public.perfil_telas
  for each row execute function private.enforce_perfil_telas_governance();

revoke all on function private.enforce_usuarios_governance() from public, anon, authenticated;
revoke all on function private.enforce_perfis_governance() from public, anon, authenticated;
revoke all on function private.enforce_perfil_telas_governance() from public, anon, authenticated;

-- 6. Grants mínimos e Policies RLS da SPEC-01
grant select, update on table public.usuarios to authenticated;
grant select, insert, update, delete on table public.perfis to authenticated;
grant select, insert, delete on table public.perfil_telas to authenticated;

revoke all on table public.auditoria_acesso from public, anon, authenticated;
grant select, insert on table public.auditoria_acesso to authenticated;
alter table public.auditoria_acesso enable row level security;

-- Usuarios: admin lê e atualiza; usuário ativo atualiza somente próprio flag trocar_senha_obrigatorio (trigger trava demais campos)
drop policy if exists usuarios_select_admin on public.usuarios;
create policy usuarios_select_admin
  on public.usuarios
  for select
  to authenticated
  using ((select private.usuario_e_admin()));

drop policy if exists usuarios_update_admin on public.usuarios;
create policy usuarios_update_admin
  on public.usuarios
  for update
  to authenticated
  using ((select private.usuario_e_admin()))
  with check ((select private.usuario_e_admin()));

drop policy if exists usuarios_update_own_password_flag on public.usuarios;
create policy usuarios_update_own_password_flag
  on public.usuarios
  for update
  to authenticated
  using ((select auth.uid()) = id and (select private.usuario_esta_ativo()))
  with check ((select auth.uid()) = id);

-- Perfis: somente administradores ativos gerenciam e leem todos os perfis
drop policy if exists perfis_select_admin on public.perfis;
create policy perfis_select_admin
  on public.perfis
  for select
  to authenticated
  using ((select private.usuario_e_admin()));

drop policy if exists perfis_insert_admin on public.perfis;
create policy perfis_insert_admin
  on public.perfis
  for insert
  to authenticated
  with check ((select private.usuario_e_admin()) and is_admin = false and protegido = false);

drop policy if exists perfis_update_admin on public.perfis;
create policy perfis_update_admin
  on public.perfis
  for update
  to authenticated
  using ((select private.usuario_e_admin()))
  with check ((select private.usuario_e_admin()) and is_admin = false and protegido = false);

drop policy if exists perfis_delete_admin on public.perfis;
create policy perfis_delete_admin
  on public.perfis
  for delete
  to authenticated
  using ((select private.usuario_e_admin()) and is_admin = false and protegido = false);

-- Perfil_telas: somente administradores ativos gerenciam e leem todos os vínculos
drop policy if exists perfil_telas_select_admin on public.perfil_telas;
create policy perfil_telas_select_admin
  on public.perfil_telas
  for select
  to authenticated
  using ((select private.usuario_e_admin()));

drop policy if exists perfil_telas_insert_admin on public.perfil_telas;
create policy perfil_telas_insert_admin
  on public.perfil_telas
  for insert
  to authenticated
  with check ((select private.usuario_e_admin()));

drop policy if exists perfil_telas_delete_admin on public.perfil_telas;
create policy perfil_telas_delete_admin
  on public.perfil_telas
  for delete
  to authenticated
  using ((select private.usuario_e_admin()));

-- Auditoria_acesso: leitura e inserção restritas a administradores ativos (imutável)
drop policy if exists auditoria_acesso_select_admin on public.auditoria_acesso;
create policy auditoria_acesso_select_admin
  on public.auditoria_acesso
  for select
  to authenticated
  using ((select private.usuario_e_admin()));

drop policy if exists auditoria_acesso_insert_admin on public.auditoria_acesso;
create policy auditoria_acesso_insert_admin
  on public.auditoria_acesso
  for insert
  to authenticated
  with check ((select private.usuario_e_admin()) and ator_id = (select auth.uid()));

-- 7. RPCs operacionais da SPEC-01 (SECURITY INVOKER, search_path fixo)
create or replace function public.ger_listar_usuarios_admin()
returns table (
  id uuid,
  nome text,
  email text,
  status text,
  perfil_id uuid,
  perfil_nome text,
  perfil_is_admin boolean,
  aprovado_por uuid,
  aprovado_por_nome text,
  aprovado_em timestamptz,
  email_confirmado boolean,
  trocar_senha_obrigatorio boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security invoker
stable
set search_path = ''
as $$
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso restrito a administradores ativos.' using errcode = '42501';
  end if;

  return query
  select
    u.id,
    u.nome,
    u.email,
    u.status,
    u.perfil_id,
    p.nome as perfil_nome,
    coalesce(p.is_admin, false) as perfil_is_admin,
    u.aprovado_por,
    ap.nome as aprovado_por_nome,
    u.aprovado_em,
    private.usuario_email_confirmado(u.id) as email_confirmado,
    u.trocar_senha_obrigatorio,
    u.created_at,
    u.updated_at
  from public.usuarios u
  left join public.perfis p on p.id = u.perfil_id
  left join public.usuarios ap on ap.id = u.aprovado_por
  order by
    case u.status
      when 'PENDENTE' then 1
      when 'ATIVO' then 2
      else 3
    end,
    u.created_at desc;
end;
$$;

create or replace function public.ger_aprovar_usuario(p_usuario_id uuid, p_perfil_id uuid)
returns public.usuarios
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_target public.usuarios%rowtype;
  v_perfil_exists boolean := false;
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso restrito a administradores ativos.' using errcode = '42501';
  end if;

  if p_usuario_id is null or p_perfil_id is null then
    raise exception 'Usuário e perfil são obrigatórios para aprovação.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_user_' || p_usuario_id::text));

  select * into v_target from public.usuarios where id = p_usuario_id for update;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  if v_target.status <> 'PENDENTE' then
    raise exception 'Somente usuários com status PENDENTE podem ser aprovados.' using errcode = 'P0001';
  end if;

  if not private.usuario_email_confirmado(p_usuario_id) then
    raise exception 'O usuário precisa confirmar o e-mail antes de ser aprovado.' using errcode = 'P0001';
  end if;

  select exists (select 1 from public.perfis where id = p_perfil_id) into v_perfil_exists;
  if not v_perfil_exists then
    raise exception 'Perfil selecionado não encontrado.' using errcode = 'P0002';
  end if;

  update public.usuarios
     set status = 'ATIVO',
         perfil_id = p_perfil_id,
         aprovado_por = v_admin_id,
         aprovado_em = pg_catalog.now()
   where id = p_usuario_id
  returning * into v_target;

  insert into public.auditoria_acesso (ator_id, ator_origem, alvo_usuario_id, alvo_perfil_id, evento, detalhes)
  values (
    v_admin_id,
    'ADMIN_UI',
    p_usuario_id,
    p_perfil_id,
    'APROVACAO_USUARIO',
    jsonb_build_object('status_anterior', 'PENDENTE', 'status_novo', 'ATIVO')
  );

  return v_target;
end;
$$;

create or replace function public.ger_atualizar_usuario(p_usuario_id uuid, p_nome text, p_perfil_id uuid)
returns public.usuarios
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_nome text := btrim(coalesce(p_nome, ''));
  v_target public.usuarios%rowtype;
  v_perfil_exists boolean := false;
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso restrito a administradores ativos.' using errcode = '42501';
  end if;

  if char_length(v_nome) < 2 or char_length(v_nome) > 120 then
    raise exception 'O nome deve ter entre 2 e 120 caracteres.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_user_' || p_usuario_id::text));

  select * into v_target from public.usuarios where id = p_usuario_id for update;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  if v_target.status = 'PENDENTE' then
    raise exception 'Aprove o usuário antes de atribuir perfil.' using errcode = 'P0001';
  end if;

  select exists (select 1 from public.perfis where id = p_perfil_id) into v_perfil_exists;
  if not v_perfil_exists then
    raise exception 'Perfil selecionado não encontrado.' using errcode = 'P0002';
  end if;

  update public.usuarios
     set nome = v_nome,
         perfil_id = p_perfil_id
   where id = p_usuario_id
  returning * into v_target;

  insert into public.auditoria_acesso (ator_id, ator_origem, alvo_usuario_id, alvo_perfil_id, evento, detalhes)
  values (
    v_admin_id,
    'ADMIN_UI',
    p_usuario_id,
    p_perfil_id,
    'ATUALIZACAO_USUARIO',
    jsonb_build_object('nome', v_nome)
  );

  return v_target;
end;
$$;

create or replace function public.ger_bloquear_usuario(p_usuario_id uuid)
returns public.usuarios
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_target public.usuarios%rowtype;
  v_old_status text;
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso restrito a administradores ativos.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_user_' || p_usuario_id::text));

  select * into v_target from public.usuarios where id = p_usuario_id for update;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  if v_target.status = 'BLOQUEADO' then
    raise exception 'Este usuário já está bloqueado.' using errcode = 'P0001';
  end if;

  v_old_status := v_target.status;

  update public.usuarios
     set status = 'BLOQUEADO'
   where id = p_usuario_id
  returning * into v_target;

  insert into public.auditoria_acesso (ator_id, ator_origem, alvo_usuario_id, alvo_perfil_id, evento, detalhes)
  values (
    v_admin_id,
    'ADMIN_UI',
    p_usuario_id,
    v_target.perfil_id,
    'BLOQUEIO_USUARIO',
    jsonb_build_object('status_anterior', v_old_status, 'status_novo', 'BLOQUEADO')
  );

  return v_target;
end;
$$;

create or replace function public.ger_reativar_usuario(p_usuario_id uuid, p_perfil_id uuid default null)
returns public.usuarios
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_target public.usuarios%rowtype;
  v_perfil_id uuid;
  v_perfil_exists boolean := false;
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso restrito a administradores ativos.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_user_' || p_usuario_id::text));

  select * into v_target from public.usuarios where id = p_usuario_id for update;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  if v_target.status <> 'BLOQUEADO' then
    raise exception 'Somente usuários bloqueados podem ser reativados por esta ação.' using errcode = 'P0001';
  end if;

  if not private.usuario_email_confirmado(p_usuario_id) then
    raise exception 'O usuário precisa estar com e-mail confirmado para reativação.' using errcode = 'P0001';
  end if;

  v_perfil_id := coalesce(p_perfil_id, v_target.perfil_id);
  if v_perfil_id is null then
    raise exception 'Informe um perfil válido para reativar este usuário.' using errcode = '22023';
  end if;

  select exists (select 1 from public.perfis where id = v_perfil_id) into v_perfil_exists;
  if not v_perfil_exists then
    raise exception 'Perfil selecionado não encontrado.' using errcode = 'P0002';
  end if;

  update public.usuarios
     set status = 'ATIVO',
         perfil_id = v_perfil_id,
         aprovado_por = coalesce(aprovado_por, v_admin_id),
         aprovado_em = coalesce(aprovado_em, pg_catalog.now())
   where id = p_usuario_id
  returning * into v_target;

  insert into public.auditoria_acesso (ator_id, ator_origem, alvo_usuario_id, alvo_perfil_id, evento, detalhes)
  values (
    v_admin_id,
    'ADMIN_UI',
    p_usuario_id,
    v_perfil_id,
    'REATIVACAO_USUARIO',
    jsonb_build_object('status_anterior', 'BLOQUEADO', 'status_novo', 'ATIVO')
  );

  return v_target;
end;
$$;

create or replace function public.ger_salvar_perfil(
  p_perfil_id uuid,
  p_nome text,
  p_descricao text,
  p_telas_codigos text[]
)
returns public.perfis
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_nome text := btrim(coalesce(p_nome, ''));
  v_desc text := nullif(btrim(coalesce(p_descricao, '')), '');
  v_perfil public.perfis%rowtype;
  v_codigo text;
  v_codigos_limpos text[] := coalesce(p_telas_codigos, array[]::text[]);
  v_invalid_count integer := 0;
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso restrito a administradores ativos.' using errcode = '42501';
  end if;

  if char_length(v_nome) < 2 or char_length(v_nome) > 80 then
    raise exception 'O nome do perfil deve ter entre 2 e 80 caracteres.' using errcode = '22023';
  end if;

  -- Validar códigos de telas solicitados
  select count(*)
    into v_invalid_count
    from unnest(v_codigos_limpos) as c(cod)
    left join public.telas t on t.codigo = c.cod
   where t.codigo is null or t.somente_admin = true or t.implementada = false;

  if v_invalid_count > 0 then
    raise exception 'Seleção contém tela inválida, administrativa ou ainda não implementada.' using errcode = 'P0001';
  end if;

  if p_perfil_id is null then
    insert into public.perfis (nome, descricao, is_admin, protegido)
    values (v_nome, v_desc, false, false)
    returning * into v_perfil;

    foreach v_codigo in array v_codigos_limpos loop
      insert into public.perfil_telas (perfil_id, tela_codigo)
      values (v_perfil.id, v_codigo)
      on conflict do nothing;
    end loop;

    insert into public.auditoria_acesso (ator_id, ator_origem, alvo_perfil_id, evento, detalhes)
    values (
      v_admin_id,
      'ADMIN_UI',
      v_perfil.id,
      'CRIACAO_PERFIL',
      jsonb_build_object('nome', v_nome, 'telas', to_jsonb(v_codigos_limpos))
    );
  else
    select * into v_perfil from public.perfis where id = p_perfil_id for update;
    if not found then
      raise exception 'Perfil não encontrado.' using errcode = 'P0002';
    end if;

    if v_perfil.protegido or v_perfil.is_admin then
      raise exception 'PROTECTED_PROFILE: O perfil Administrador protegido não pode ser editado.' using errcode = 'P0001';
    end if;

    update public.perfis
       set nome = v_nome,
           descricao = v_desc
     where id = p_perfil_id
    returning * into v_perfil;

    delete from public.perfil_telas where perfil_id = p_perfil_id;

    foreach v_codigo in array v_codigos_limpos loop
      insert into public.perfil_telas (perfil_id, tela_codigo)
      values (p_perfil_id, v_codigo)
      on conflict do nothing;
    end loop;

    insert into public.auditoria_acesso (ator_id, ator_origem, alvo_perfil_id, evento, detalhes)
    values (
      v_admin_id,
      'ADMIN_UI',
      p_perfil_id,
      'EDICAO_PERFIL',
      jsonb_build_object('nome', v_nome, 'telas', to_jsonb(v_codigos_limpos))
    );
  end if;

  return v_perfil;
end;
$$;

create or replace function public.ger_excluir_perfil(p_perfil_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_perfil public.perfis%rowtype;
  v_in_use boolean := false;
begin
  if not private.usuario_e_admin() then
    raise exception 'Acesso restrito a administradores ativos.' using errcode = '42501';
  end if;

  select * into v_perfil from public.perfis where id = p_perfil_id for update;
  if not found then
    raise exception 'Perfil não encontrado.' using errcode = 'P0002';
  end if;

  if v_perfil.protegido or v_perfil.is_admin then
    raise exception 'PROTECTED_PROFILE: O perfil Administrador protegido não pode ser excluído.' using errcode = 'P0001';
  end if;

  select exists (select 1 from public.usuarios where perfil_id = p_perfil_id) into v_in_use;
  if v_in_use then
    raise exception 'PROFILE_IN_USE: Não é permitido excluir perfil em uso por usuários.' using errcode = 'P0001';
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, alvo_perfil_id, evento, detalhes)
  values (
    v_admin_id,
    'ADMIN_UI',
    null,
    'EXCLUSAO_PERFIL',
    jsonb_build_object('perfil_id_excluido', v_perfil.id, 'nome', v_perfil.nome)
  );

  delete from public.perfis where id = p_perfil_id;
end;
$$;

create or replace function public.ger_confirmar_troca_senha_obrigatoria()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not private.usuario_esta_ativo() then
    raise exception 'Usuário não autorizado.' using errcode = '42501';
  end if;

  update public.usuarios
     set trocar_senha_obrigatorio = false
   where id = (select auth.uid())
     and trocar_senha_obrigatorio = true;
end;
$$;

revoke all on function public.ger_listar_usuarios_admin() from public, anon;
grant execute on function public.ger_listar_usuarios_admin() to authenticated;

revoke all on function public.ger_aprovar_usuario(uuid, uuid) from public, anon;
grant execute on function public.ger_aprovar_usuario(uuid, uuid) to authenticated;

revoke all on function public.ger_atualizar_usuario(uuid, text, uuid) from public, anon;
grant execute on function public.ger_atualizar_usuario(uuid, text, uuid) to authenticated;

revoke all on function public.ger_bloquear_usuario(uuid) from public, anon;
grant execute on function public.ger_bloquear_usuario(uuid) to authenticated;

revoke all on function public.ger_reativar_usuario(uuid, uuid) from public, anon;
grant execute on function public.ger_reativar_usuario(uuid, uuid) to authenticated;

revoke all on function public.ger_salvar_perfil(uuid, text, text, text[]) from public, anon;
grant execute on function public.ger_salvar_perfil(uuid, text, text, text[]) to authenticated;

revoke all on function public.ger_excluir_perfil(uuid) from public, anon;
grant execute on function public.ger_excluir_perfil(uuid) to authenticated;

revoke all on function public.ger_confirmar_troca_senha_obrigatoria() from public, anon;
grant execute on function public.ger_confirmar_troca_senha_obrigatoria() to authenticated;

-- 8. Procedimento privilegiado único e auditável de bootstrap do 1º administrador
create or replace function public.ger_bootstrap_primeiro_admin(
  p_user_id uuid,
  p_nome text,
  p_email text,
  p_executado_por text,
  p_trocar_senha boolean default true
)
returns public.usuarios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text := btrim(coalesce(p_nome, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_exec_por text := btrim(coalesce(p_executado_por, ''));
  v_admin_perfil_id uuid;
  v_email_confirmed boolean := false;
  v_result public.usuarios%rowtype;
begin
  if p_user_id is null or char_length(v_nome) < 2 or char_length(v_email) < 3 or char_length(v_exec_por) < 2 then
    raise exception 'Dados obrigatórios inválidos para provisionamento do administrador.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_bootstrap_primeiro_admin'));

  if exists (select 1 from private.bootstrap_estado where chave = 'PRIMEIRO_ADMIN') then
    raise exception 'BOOTSTRAP_ALREADY_COMPLETED: O primeiro administrador já foi provisionado anteriormente.'
      using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.usuarios u
    join public.perfis p on p.id = u.perfil_id
    where p.is_admin = true
  ) then
    raise exception 'BOOTSTRAP_ALREADY_COMPLETED: Já existe administrador vinculado no sistema.'
      using errcode = 'P0001';
  end if;

  select (au.email_confirmed_at is not null)
    into v_email_confirmed
    from auth.users au
   where au.id = p_user_id;

  if not coalesce(v_email_confirmed, false) then
    raise exception 'EMAIL_NOT_CONFIRMED: A identidade administrativa precisa estar com e-mail confirmado.'
      using errcode = 'P0001';
  end if;

  select p.id
    into v_admin_perfil_id
    from public.perfis p
   where p.is_admin = true
     and p.protegido = true
   limit 1;

  if v_admin_perfil_id is null then
    raise exception 'ADMIN_PROFILE_MISSING: Perfil Administrador protegido não encontrado.' using errcode = 'P0002';
  end if;

  insert into public.usuarios (
    id, nome, email, status, perfil_id, aprovado_por, aprovado_em, trocar_senha_obrigatorio
  )
  values (
    p_user_id, v_nome, v_email, 'ATIVO', v_admin_perfil_id, p_user_id, pg_catalog.now(), coalesce(p_trocar_senha, true)
  )
  on conflict (id) do update
    set nome = excluded.nome,
        email = excluded.email,
        status = 'ATIVO',
        perfil_id = v_admin_perfil_id,
        aprovado_por = p_user_id,
        aprovado_em = pg_catalog.now(),
        trocar_senha_obrigatorio = coalesce(p_trocar_senha, true)
  returning * into v_result;

  insert into private.bootstrap_estado (chave, admin_usuario_id, executado_por)
  values ('PRIMEIRO_ADMIN', p_user_id, v_exec_por);

  insert into public.auditoria_acesso (ator_id, ator_origem, alvo_usuario_id, alvo_perfil_id, evento, detalhes)
  values (
    p_user_id,
    'CLI_BOOTSTRAP',
    p_user_id,
    v_admin_perfil_id,
    'BOOTSTRAP_ADMIN',
    jsonb_build_object('executado_por', v_exec_por, 'trocar_senha_obrigatorio', coalesce(p_trocar_senha, true))
  );

  return v_result;
end;
$$;

revoke all on function public.ger_bootstrap_primeiro_admin(uuid, text, text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.ger_bootstrap_primeiro_admin(uuid, text, text, text, boolean)
  to service_role;
