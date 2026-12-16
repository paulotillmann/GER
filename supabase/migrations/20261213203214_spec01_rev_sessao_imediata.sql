-- GER — Hardening de invalidação imediata de sessão (auth.sessions.not_after)

create or replace function private.sessao_atual_valida()
returns boolean
language plpgsql
security definer
stable
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sid_text text := nullif(btrim(coalesce((select auth.jwt()) ->> 'session_id', '')), '');
  v_sid uuid;
begin
  if v_uid is null or v_sid_text is null then
    return false;
  end if;

  if v_sid_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  v_sid := v_sid_text::uuid;

  return exists (
    select 1
    from auth.sessions s
    where s.id = v_sid
      and s.user_id = v_uid
      and (s.not_after is null or s.not_after > pg_catalog.now())
  );
end;
$$;

revoke all on function private.sessao_atual_valida() from public, anon, authenticated;
grant execute on function private.sessao_atual_valida() to authenticated;

create or replace function public.ger_sessao_atual_valida()
returns boolean
language sql
security invoker
stable
set search_path = ''
as $$
  select (select private.sessao_atual_valida());
$$;

revoke all on function public.ger_sessao_atual_valida() from public, anon;
grant execute on function public.ger_sessao_atual_valida() to authenticated;

create or replace function private.usuario_esta_ativo()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select
    (select private.sessao_atual_valida())
    and exists (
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
  select
    (select private.sessao_atual_valida())
    and exists (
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
  select
    (select private.sessao_atual_valida())
    and exists (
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

alter policy usuarios_select_authorized
  on public.usuarios
  using (
    (select private.sessao_atual_valida())
    and (
      (select auth.uid()) = id
      or (select private.usuario_e_admin())
    )
  );

alter policy usuarios_update_authorized
  on public.usuarios
  using (
    (select private.sessao_atual_valida())
    and (
      (select private.usuario_e_admin())
      or (
        (select auth.uid()) = id
        and status = 'ATIVO'
        and perfil_id is not null
        and trocar_senha_obrigatorio = true
      )
    )
  )
  with check (
    (select private.sessao_atual_valida())
    and (
      (select private.usuario_e_admin())
      or (
        (select auth.uid()) = id
        and status = 'ATIVO'
        and perfil_id is not null
        and trocar_senha_obrigatorio = false
      )
    )
  );

create or replace function public.ger_confirmar_troca_senha_obrigatoria()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_updated integer := 0;
begin
  if not private.sessao_atual_valida() then
    raise exception 'Sessão expirada ou invalidada. Faça login novamente.' using errcode = '42501';
  end if;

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
