-- GER — SPEC-01 — Refinamento de performance RLS e índice de FK
create index if not exists idx_bootstrap_estado_admin_usuario_id
  on private.bootstrap_estado (admin_usuario_id);

-- Consolidar políticas SELECT/UPDATE permissivas para eliminar múltiplas avaliações por linha
drop policy if exists usuarios_select_own on public.usuarios;
drop policy if exists usuarios_select_admin on public.usuarios;
create policy usuarios_select_authorized
  on public.usuarios
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or (select private.usuario_e_admin())
  );

drop policy if exists usuarios_update_admin on public.usuarios;
drop policy if exists usuarios_update_own_password_flag on public.usuarios;
create policy usuarios_update_authorized
  on public.usuarios
  for update
  to authenticated
  using (
    (select private.usuario_e_admin())
    or ((select auth.uid()) = id and (select private.usuario_esta_ativo()))
  )
  with check (
    (select private.usuario_e_admin())
    or (select auth.uid()) = id
  );

drop policy if exists perfis_select_own_when_active on public.perfis;
drop policy if exists perfis_select_admin on public.perfis;
create policy perfis_select_authorized
  on public.perfis
  for select
  to authenticated
  using (
    (select private.usuario_e_admin())
    or (
      (select private.usuario_esta_ativo())
      and exists (
        select 1
        from public.usuarios u
        where u.id = (select auth.uid())
          and u.perfil_id = perfis.id
      )
    )
  );

drop policy if exists perfil_telas_select_own_when_active on public.perfil_telas;
drop policy if exists perfil_telas_select_admin on public.perfil_telas;
create policy perfil_telas_select_authorized
  on public.perfil_telas
  for select
  to authenticated
  using (
    (select private.usuario_e_admin())
    or (
      (select private.usuario_esta_ativo())
      and exists (
        select 1
        from public.usuarios u
        where u.id = (select auth.uid())
          and u.perfil_id = perfil_telas.perfil_id
      )
    )
  );
