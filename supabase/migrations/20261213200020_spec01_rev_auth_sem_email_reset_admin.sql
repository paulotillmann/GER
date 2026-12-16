-- GER — Revisão SPECs 00 e 01 (13/12/2026): Autenticação sem confirmação de e-mail + Redefinição administrativa de senha

-- 1. Hardening de trocar_senha_obrigatorio nas funções de autorização RLS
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
      and u.trocar_senha_obrigatorio = false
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
      and u.trocar_senha_obrigatorio = false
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
      and u.trocar_senha_obrigatorio = false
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

-- Atualizar política de UPDATE em public.usuarios para permitir apenas limpar o próprio trocar_senha_obrigatorio
alter policy usuarios_update_authorized
  on public.usuarios
  using (
    (select private.usuario_e_admin())
    or (
      (select auth.uid()) = id
      and status = 'ATIVO'
      and perfil_id is not null
      and trocar_senha_obrigatorio = true
    )
  )
  with check (
    (select private.usuario_e_admin())
    or (
      (select auth.uid()) = id
      and status = 'ATIVO'
      and perfil_id is not null
      and trocar_senha_obrigatorio = false
    )
  );

-- Atualizar RPC de conclusão da troca obrigatória de senha (SECURITY INVOKER)
create or replace function public.ger_confirmar_troca_senha_obrigatoria()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_updated integer := 0;
begin
  update public.usuarios
     set trocar_senha_obrigatorio = false
   where id = (select auth.uid())
     and status = 'ATIVO'
     and perfil_id is not null
     and trocar_senha_obrigatorio = true;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'Usuário não autorizado ou sem troca obrigatória pendente.' using errcode = '42501';
  end if;
end;
$$;

-- 2. Remover exigência de confirmação de e-mail na aprovação e reativação administrativas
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

-- Atualizar listagem administrativa mantendo assinatura e sem consultar email_confirmed_at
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
    false::boolean as email_confirmado,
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

-- 3. RPCs exclusivas do servidor (service_role) para redefinição administrativa de senha
create or replace function public.ger_preparar_redefinicao_senha_admin(
  p_admin_id uuid,
  p_usuario_id uuid
)
returns table (
  id uuid,
  nome text,
  email text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_ok boolean := false;
  v_target public.usuarios%rowtype;
begin
  if p_admin_id is null or p_usuario_id is null then
    raise exception 'Identificadores inválidos para redefinição de senha.' using errcode = '22023';
  end if;

  select exists (
    select 1
    from public.usuarios a
    join public.perfis p on p.id = a.perfil_id
    where a.id = p_admin_id
      and a.status = 'ATIVO'
      and a.trocar_senha_obrigatorio = false
      and p.is_admin = true
  )
  into v_admin_ok;

  if not v_admin_ok then
    raise exception 'Acesso restrito a administradores ativos sem troca de senha pendente.' using errcode = '42501';
  end if;

  if p_admin_id = p_usuario_id then
    raise exception 'Utilize a tela de alteração de senha para atualizar sua própria credencial.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('ger_user_' || p_usuario_id::text));

  select *
    into v_target
    from public.usuarios u
   where u.id = p_usuario_id
   for update;

  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  -- Fail-closed antes de chamar a API administrativa: exige nova senha e revoga sessões existentes
  update public.usuarios u
     set trocar_senha_obrigatorio = true
   where u.id = p_usuario_id;

  update auth.refresh_tokens
     set revoked = true
   where user_id = p_usuario_id::text;

  update auth.sessions
     set not_after = pg_catalog.now() - interval '1 second'
   where user_id = p_usuario_id;

  return query
  select v_target.id, v_target.nome, v_target.email, v_target.status;
end;
$$;

create or replace function public.ger_registrar_redefinicao_senha_admin(
  p_admin_id uuid,
  p_usuario_id uuid,
  p_sucesso boolean,
  p_motivo_falha text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_ok boolean := false;
begin
  if p_admin_id is null or p_usuario_id is null then
    raise exception 'Identificadores inválidos para auditoria.' using errcode = '22023';
  end if;

  select exists (
    select 1
    from public.usuarios a
    join public.perfis p on p.id = a.perfil_id
    where a.id = p_admin_id
      and a.status = 'ATIVO'
      and a.trocar_senha_obrigatorio = false
      and p.is_admin = true
  )
  into v_admin_ok;

  if not v_admin_ok then
    raise exception 'Acesso restrito a administradores ativos.' using errcode = '42501';
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, alvo_usuario_id, evento, detalhes)
  values (
    p_admin_id,
    'ADMIN_UI',
    p_usuario_id,
    'ATUALIZACAO_USUARIO',
    jsonb_build_object(
      'subevento', case when p_sucesso then 'REDEFINICAO_SENHA_ADMIN' else 'REDEFINICAO_SENHA_ADMIN_FALHA' end,
      'trocar_senha_obrigatorio', true,
      'sessoes_invalidadas', true,
      'sucesso', p_sucesso,
      'motivo', nullif(btrim(coalesce(p_motivo_falha, '')), '')
    )
  );
end;
$$;

revoke all on function public.ger_preparar_redefinicao_senha_admin(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.ger_preparar_redefinicao_senha_admin(uuid, uuid)
  to service_role;

revoke all on function public.ger_registrar_redefinicao_senha_admin(uuid, uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function public.ger_registrar_redefinicao_senha_admin(uuid, uuid, boolean, text)
  to service_role;
