-- GER — Tela dedicada de Gado Solteiro (/solteiros)

-- 1. Cadastrar tela SOLTEIROS no catálogo e atualizar descrição de DESMAMES
insert into public.telas (codigo, nome, rota, descricao, implementada, somente_admin, ordem)
values (
  'SOLTEIROS',
  'Solteiros',
  '/solteiros',
  'Consulta de gado solteiro, idade em meses, vínculo materno e histórico de transição.',
  true,
  false,
  105
)
on conflict (codigo) do update
  set nome = excluded.nome,
      rota = excluded.rota,
      descricao = excluded.descricao,
      implementada = excluded.implementada,
      somente_admin = excluded.somente_admin,
      ordem = excluded.ordem;

update public.telas
   set descricao = 'Registro transacional de desmame de crias ao pé (SPEC-06).'
 where codigo = 'DESMAMES';

-- 2. Conceder acesso automático à tela SOLTEIROS para perfis que já possuem DESMAMES
insert into public.perfil_telas (perfil_id, tela_codigo)
select pt.perfil_id, 'SOLTEIROS'
  from public.perfil_telas pt
 where pt.tela_codigo = 'DESMAMES'
on conflict do nothing;

-- 3. Atualizar política SELECT de public.animais contemplando tela SOLTEIROS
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
    or (
      (select private.usuario_tem_tela('SOLTEIROS'))
      and categoria = 'SOLTEIRO'
    )
    or (select private.usuario_tem_tela('MOVIMENTACOES'))
    or (select private.usuario_tem_tela('VACINACOES'))
  );

-- 4. Atualizar política SELECT de public.desmames contemplando tela SOLTEIROS
drop policy if exists desmames_select_authorized on public.desmames;
create policy desmames_select_authorized
  on public.desmames
  for select
  to authenticated
  using (
    (select private.usuario_tem_tela('DESMAMES'))
    or (select private.usuario_tem_tela('SOLTEIROS'))
  );

-- 5. Seletores mínimos e projeção de origem para tela SOLTEIROS
create or replace function private.listar_racas_seletor_solteiros()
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
  if not private.usuario_tem_tela('SOLTEIROS') then
    raise exception 'Acesso negado aos seletores de gado solteiro.' using errcode = '42501';
  end if;

  return query
  select r.id, r.nome, r.ativo
    from public.racas r
   order by r.nome asc;
end;
$$;

create or replace function private.listar_pastos_seletor_solteiros()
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
  if not private.usuario_tem_tela('SOLTEIROS') then
    raise exception 'Acesso negado aos seletores de gado solteiro.' using errcode = '42501';
  end if;

  return query
  select p.id, p.nome, p.fazenda, p.ativo
    from public.pastos p
   order by p.fazenda asc, p.nome asc;
end;
$$;

create or replace function private.listar_maes_seletor_solteiros()
returns table (
  id uuid,
  codigo_identificacao text,
  categoria text,
  numero_matriz integer,
  raca_id uuid,
  pasto_id uuid,
  crias_ao_pe_count bigint,
  total_crias_count bigint,
  com_bezerro_ao_pe boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.usuario_tem_tela('SOLTEIROS') then
    raise exception 'Acesso negado ao seletor de mães de gado solteiro.' using errcode = '42501';
  end if;

  return query
  with contagens as (
    select
      c.mae_id,
      count(*) filter (where c.categoria = 'BEZERRO_AO_PE') as crias_ao_pe_count,
      count(*) as total_crias_count
    from public.animais c
    where c.mae_id is not null
    group by c.mae_id
  )
  select
    m.id,
    m.codigo_identificacao,
    m.categoria,
    m.numero_matriz,
    m.raca_id,
    m.pasto_id,
    coalesce(ct.crias_ao_pe_count, 0)::bigint as crias_ao_pe_count,
    coalesce(ct.total_crias_count, 0)::bigint as total_crias_count,
    (coalesce(ct.crias_ao_pe_count, 0) > 0) as com_bezerro_ao_pe
  from public.animais m
  left join contagens ct on ct.mae_id = m.id
  where m.sexo = 'F'
    and (m.categoria = 'MATRIZ' or ct.mae_id is not null)
  order by
    case when m.categoria = 'MATRIZ' then 0 else 1 end asc,
    m.numero_matriz asc nulls last,
    m.created_at desc;
end;
$$;

create or replace function private.listar_origens_nascimento_solteiros()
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
  if not private.usuario_tem_tela('SOLTEIROS') then
    raise exception 'Acesso negado às origens de nascimento de gado solteiro.' using errcode = '42501';
  end if;

  return query
  select
    cp.cria_id,
    cp.parto_id,
    p.data_parto
  from public.crias_parto cp
  join public.partos p on p.id = cp.parto_id
  join public.animais a on a.id = cp.cria_id
  where a.categoria = 'SOLTEIRO';
end;
$$;

revoke all on function private.listar_racas_seletor_solteiros() from public, anon, authenticated;
grant execute on function private.listar_racas_seletor_solteiros() to authenticated;

revoke all on function private.listar_pastos_seletor_solteiros() from public, anon, authenticated;
grant execute on function private.listar_pastos_seletor_solteiros() to authenticated;

revoke all on function private.listar_maes_seletor_solteiros() from public, anon, authenticated;
grant execute on function private.listar_maes_seletor_solteiros() to authenticated;

revoke all on function private.listar_origens_nascimento_solteiros() from public, anon, authenticated;
grant execute on function private.listar_origens_nascimento_solteiros() to authenticated;

create or replace function public.ger_listar_racas_seletor_solteiros()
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
  select id, nome, ativo from private.listar_racas_seletor_solteiros();
$$;

create or replace function public.ger_listar_pastos_seletor_solteiros()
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
  select id, nome, fazenda, ativo from private.listar_pastos_seletor_solteiros();
$$;

create or replace function public.ger_listar_maes_seletor_solteiros()
returns table (
  id uuid,
  codigo_identificacao text,
  categoria text,
  numero_matriz integer,
  raca_id uuid,
  pasto_id uuid,
  crias_ao_pe_count bigint,
  total_crias_count bigint,
  com_bezerro_ao_pe boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    id,
    codigo_identificacao,
    categoria,
    numero_matriz,
    raca_id,
    pasto_id,
    crias_ao_pe_count,
    total_crias_count,
    com_bezerro_ao_pe
  from private.listar_maes_seletor_solteiros();
$$;

create or replace function public.ger_listar_origens_nascimento_solteiros()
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
  from private.listar_origens_nascimento_solteiros();
$$;

revoke all on function public.ger_listar_racas_seletor_solteiros() from public, anon;
grant execute on function public.ger_listar_racas_seletor_solteiros() to authenticated;

revoke all on function public.ger_listar_pastos_seletor_solteiros() from public, anon;
grant execute on function public.ger_listar_pastos_seletor_solteiros() to authenticated;

revoke all on function public.ger_listar_maes_seletor_solteiros() from public, anon;
grant execute on function public.ger_listar_maes_seletor_solteiros() to authenticated;

revoke all on function public.ger_listar_origens_nascimento_solteiros() from public, anon;
grant execute on function public.ger_listar_origens_nascimento_solteiros() to authenticated;
