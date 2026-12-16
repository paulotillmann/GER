-- GER — SPEC-02 — Correção de normalização de tabs/quebras de linha antes do btrim
create or replace function private.normalize_text_single_space(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.btrim(
    pg_catalog.regexp_replace(coalesce(p_value, ''), '[[:space:]]+', ' ', 'g')
  );
$$;

revoke all on function private.normalize_text_single_space(text) from public, anon, authenticated;
grant execute on function private.normalize_text_single_space(text) to authenticated;
