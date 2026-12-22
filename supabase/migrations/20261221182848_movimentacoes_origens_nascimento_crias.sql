-- GER — Origens de nascimento de crias ao pé para tela de movimentações

create or replace function private.listar_origens_nascimento_movimentacoes(
  p_pasto_id uuid default null
)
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
  if not private.usuario_tem_tela('MOVIMENTACOES') then
    raise exception 'Acesso negado às origens de nascimento para movimentações.' using errcode = '42501';
  end if;

  return query
  select
    cp.cria_id,
    cp.parto_id,
    p.data_parto
  from public.crias_parto cp
  join public.partos p on p.id = cp.parto_id
  join public.animais a on a.id = cp.cria_id
  where a.categoria = 'BEZERRO_AO_PE'
    and (p_pasto_id is null or a.pasto_id = p_pasto_id);
end;
$$;

revoke all on function private.listar_origens_nascimento_movimentacoes(uuid) from public, anon, authenticated;
grant execute on function private.listar_origens_nascimento_movimentacoes(uuid) to authenticated;

create or replace function public.ger_listar_origens_nascimento_movimentacoes(
  p_pasto_id uuid default null
)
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
  from private.listar_origens_nascimento_movimentacoes(p_pasto_id);
$$;

revoke all on function public.ger_listar_origens_nascimento_movimentacoes(uuid) from public, anon;
grant execute on function public.ger_listar_origens_nascimento_movimentacoes(uuid) to authenticated;
