-- GER — SPEC-05 — Nascimento e Bezerro ao Pé

-- 1. Extensão controlada em public.animais para idempotência e integridade materna de crias ao pé
alter table public.animais
  add column if not exists chave_idempotencia uuid null;

create unique index if not exists idx_animais_chave_idempotencia_unique
  on public.animais (chave_idempotencia)
  where chave_idempotencia is not null;

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'animais_bezerro_mae_obrigatoria_check'
      and conrelid = 'public.animais'::regclass
  ) then
    alter table public.animais
      drop constraint animais_bezerro_mae_obrigatoria_check;
  end if;
end $$;

alter table public.animais
  add constraint animais_bezerro_mae_obrigatoria_check
  check (categoria <> 'BEZERRO_AO_PE' or mae_id is not null);

-- 2. Tabela public.partos
create table if not exists public.partos (
  id uuid primary key default gen_random_uuid(),
  mae_id uuid not null references public.animais(id) on delete restrict,
  data_parto date not null
    constraint partos_data_parto_check check (data_parto >= date '1900-01-01'),
  origem text not null default 'NASCIMENTO'
    constraint partos_origem_check check (origem in ('NASCIMENTO')),
  promoveu_mae boolean not null default false,
  numero_matriz_atribuido integer null
    constraint partos_numero_matriz_atribuido_check check (
      numero_matriz_atribuido is null or numero_matriz_atribuido > 0
    ),
  chave_idempotencia uuid not null,
  operador_id uuid not null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint partos_promocao_numero_check check (
    (not promoveu_mae and numero_matriz_atribuido is null)
    or (promoveu_mae and numero_matriz_atribuido is not null)
  )
);

create unique index if not exists idx_partos_chave_idempotencia_unique
  on public.partos (chave_idempotencia);

create unique index if not exists idx_partos_mae_data_unique
  on public.partos (mae_id, data_parto);

create index if not exists idx_partos_mae_id
  on public.partos (mae_id);

create index if not exists idx_partos_operador_id
  on public.partos (operador_id);

create index if not exists idx_partos_data_parto
  on public.partos (data_parto desc, created_at desc);

revoke all on table public.partos from public, anon, authenticated;
grant select on table public.partos to authenticated;

alter table public.partos enable row level security;

drop policy if exists partos_select_authorized on public.partos;
create policy partos_select_authorized
  on public.partos
  for select
  to authenticated
  using ((select private.usuario_tem_tela('NASCIMENTOS')));

-- 3. Tabela public.crias_parto
create table if not exists public.crias_parto (
  parto_id uuid not null references public.partos(id) on delete restrict,
  cria_id uuid not null unique references public.animais(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (parto_id, cria_id)
);

revoke all on table public.crias_parto from public, anon, authenticated;
grant select on table public.crias_parto to authenticated;

alter table public.crias_parto enable row level security;

drop policy if exists crias_parto_select_authorized on public.crias_parto;
create policy crias_parto_select_authorized
  on public.crias_parto
  for select
  to authenticated
  using ((select private.usuario_tem_tela('NASCIMENTOS')));

-- 4. Ativar tela NASCIMENTOS no catálogo existente
update public.telas
   set implementada = true,
       descricao = 'Registro de partos, nascimento de bezerros ao pé, promoção automática no 1º parto e crias legadas (SPEC-05).'
 where codigo = 'NASCIMENTOS';

-- 5. Expandir eventos auditáveis em public.auditoria_acesso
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
      'CRIACAO_CRIA_LEGADA'
    )
  );

-- 6. Atualizar política SELECT única de public.animais para contemplar tela NASCIMENTOS (sem vazar SOLTEIRO/MATRIZ para quem só tem NASCIMENTOS)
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
  );

-- 7. Atualizar trigger de preparação e integridade de public.animais (preserva travas SPECs 03/04 + regras SPEC-05)
create or replace function private.prepare_animal()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mae record;
  v_raca_status text;
  v_pasto_status text;
  v_max_dias integer;
  v_ciclo boolean;
  v_ano_atual integer := extract(year from (pg_catalog.now() at time zone 'America/Sao_Paulo'))::integer;
  v_mes_atual integer := extract(month from (pg_catalog.now() at time zone 'America/Sao_Paulo'))::integer;
begin
  new.sexo := pg_catalog.upper(pg_catalog.btrim(coalesce(new.sexo, '')));
  new.categoria := pg_catalog.upper(pg_catalog.btrim(coalesce(new.categoria, '')));
  new.origem_cadastro := pg_catalog.upper(pg_catalog.btrim(coalesce(new.origem_cadastro, 'LEGADO')));

  if new.sexo not in ('M', 'F') then
    raise exception 'Sexo do animal inválido. Informe M ou F.' using errcode = '22023';
  end if;

  if new.categoria not in ('MATRIZ', 'BEZERRO_AO_PE', 'SOLTEIRO') then
    raise exception 'Categoria do animal inválida.' using errcode = '22023';
  end if;

  if new.origem_cadastro not in ('LEGADO', 'NASCIMENTO') then
    raise exception 'Origem de cadastro do animal inválida.' using errcode = '22023';
  end if;

  -- T03.02 e T04.07: Macho não pode ser MATRIZ nem receber número próprio de matriz
  if new.sexo = 'M' and (
    new.categoria = 'MATRIZ'
    or new.numero_matriz is not null
    or new.mes_matriz is not null
    or new.ano_matriz is not null
  ) then
    raise exception 'Animais machos não podem ser matrizes nem possuir número próprio de matriz.'
      using errcode = '23514';
  end if;

  -- SPEC-04: MATRIZ exige número próprio positivo; categorias não-MATRIZ não podem possuir campos de matriz
  if new.categoria = 'MATRIZ' then
    if new.numero_matriz is null or new.numero_matriz <= 0 then
      raise exception 'Toda matriz deve possuir número próprio inteiro positivo.'
        using errcode = '23514';
    end if;
  elsif new.numero_matriz is not null or new.mes_matriz is not null or new.ano_matriz is not null then
    raise exception 'Apenas animais na categoria MATRIZ podem possuir numeração ou data de matriz.'
      using errcode = '23514';
  end if;

  -- SPEC-05: Bezerro ao pé exige mãe obrigatória
  if new.categoria = 'BEZERRO_AO_PE' and new.mae_id is null then
    raise exception 'Todo bezerro ao pé deve estar vinculado a uma mãe.'
      using errcode = '23514';
  end if;

  -- SPEC-04: Validar par mês/ano em que virou matriz (quando conhecido, completo e não futuro)
  if new.mes_matriz is not null or new.ano_matriz is not null then
    if new.mes_matriz is null or new.ano_matriz is null then
      raise exception 'Informe mês e ano completos em que a matriz foi registrada ou deixe ambos em branco.'
        using errcode = '23514';
    end if;

    if new.mes_matriz < 1 or new.mes_matriz > 12 or new.ano_matriz < 1900 or new.ano_matriz > 2100 then
      raise exception 'Mês/ano em que virou matriz fora do intervalo permitido.'
        using errcode = '23514';
    end if;

    if new.ano_matriz > v_ano_atual or (new.ano_matriz = v_ano_atual and new.mes_matriz > v_mes_atual) then
      raise exception 'Mês/ano em que virou matriz não pode ser futuro (referência atual: %/%).',
        lpad(v_mes_atual::text, 2, '0'), v_ano_atual
        using errcode = '23514';
    end if;
  end if;

  -- T03.03 e T03.04: Validar dia e mês de nascimento (29/02 aceito sem ano)
  if new.dia_nascimento is not null or new.mes_nascimento is not null then
    if new.dia_nascimento is null or new.mes_nascimento is null then
      raise exception 'Informe dia e mês completos de nascimento ou deixe ambos em branco.'
        using errcode = '23514';
    end if;

    if new.mes_nascimento < 1 or new.mes_nascimento > 12 or new.dia_nascimento < 1 then
      raise exception 'Data de nascimento (dia/mês) inválida.' using errcode = '23514';
    end if;

    v_max_dias := case new.mes_nascimento
      when 2 then 29
      when 4 then 30
      when 6 then 30
      when 9 then 30
      when 11 then 30
      else 31
    end;

    if new.dia_nascimento > v_max_dias then
      raise exception 'Data de nascimento (dia/mês) inválida para o mês informado.'
        using errcode = '23514';
    end if;
  end if;

  -- T03.05 e T03.06: Integridade materna (existência, fêmea, não bezerro ao pé, sem autorreferência nem ciclos)
  if new.mae_id is not null then
    if new.mae_id = new.id then
      raise exception 'Ciclo materno detectado: um animal não pode ser mãe de si mesmo.'
        using errcode = '23514';
    end if;

    select id, sexo, categoria
      into v_mae
      from public.animais
     where id = new.mae_id;

    if not found then
      raise exception 'Mãe informada não foi encontrada no cadastro de animais.'
        using errcode = '23503';
    end if;

    if v_mae.sexo <> 'F' then
      raise exception 'A mãe vinculada deve ser obrigatoriamente do sexo feminino.'
        using errcode = '23514';
    end if;

    if v_mae.categoria = 'BEZERRO_AO_PE' then
      raise exception 'Um animal na categoria Bezerro ao pé não pode ser vinculado como mãe.'
        using errcode = '23514';
    end if;

    if tg_op = 'UPDATE' then
      with recursive ancestrais as (
        select a.id, a.mae_id, 1 as nivel
          from public.animais a
         where a.id = new.mae_id
        union all
        select p.id, p.mae_id, an.nivel + 1
          from public.animais p
          join ancestrais an on p.id = an.mae_id
         where an.nivel < 100
      )
      select exists (
        select 1 from ancestrais where id = new.id
      ) into v_ciclo;

      if v_ciclo then
        raise exception 'Ciclo materno detectado: um animal não pode ser ancestral de si mesmo.'
          using errcode = '23514';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' then
    v_raca_status := private.raca_status(new.raca_id);
    if v_raca_status = 'NOT_FOUND' then
      raise exception 'Raça informada não encontrada.' using errcode = '23503';
    elsif v_raca_status = 'INACTIVE' then
      raise exception 'Não é permitido cadastrar animal utilizando uma raça inativa.'
        using errcode = '22023';
    end if;

    v_pasto_status := private.pasto_status(new.pasto_id);
    if v_pasto_status = 'NOT_FOUND' then
      raise exception 'Pasto informado não encontrado.' using errcode = '23503';
    elsif v_pasto_status = 'INACTIVE' and new.categoria <> 'BEZERRO_AO_PE' then
      -- Crias ao pé herdam obrigatoriamente o pasto atual da mãe (mesmo se o pasto tiver sido inativado posteriormente)
      raise exception 'Não é permitido cadastrar animal utilizando um pasto inativo.'
        using errcode = '22023';
    end if;

    -- CRUD direto pela API só cria SOLTEIRO LEGADO; MATRIZ e BEZERRO_AO_PE passam exclusivamente por fluxos transacionais
    if current_user in ('authenticated', 'anon') then
      if new.categoria <> 'SOLTEIRO'
         or new.origem_cadastro <> 'LEGADO'
         or new.numero_matriz is not null
         or new.mes_matriz is not null
         or new.ano_matriz is not null
         or new.chave_idempotencia is not null then
        raise exception 'Cadastro direto pela API permite apenas animais na categoria SOLTEIRO sem número de matriz. Utilize o fluxo transacional específico.'
          using errcode = '42501';
      end if;
    end if;

    new.created_at := pg_catalog.now();
    new.updated_at := new.created_at;
    if current_user in ('authenticated', 'anon') or new.created_by is null then
      new.created_by := coalesce(new.created_by, v_uid);
    end if;
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := coalesce(new.updated_by, v_uid);
    end if;
  else
    new.id := old.id;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.origem_cadastro := old.origem_cadastro;
    new.chave_idempotencia := old.chave_idempotencia;

    -- T03.07 e T04.08: Bloquear mutação direta de campos de domínio por CRUD genérico
    if current_user in ('authenticated', 'anon') then
      if new.categoria is distinct from old.categoria
         or new.pasto_id is distinct from old.pasto_id
         or new.numero_matriz is distinct from old.numero_matriz
         or new.mes_matriz is distinct from old.mes_matriz
         or new.ano_matriz is distinct from old.ano_matriz
         or new.mae_id is distinct from old.mae_id
         or new.sexo is distinct from old.sexo then
        raise exception 'Alteração direta de categoria, pasto, número de matriz, sexo ou vínculo materno não é permitida por CRUD genérico. Utilize os fluxos de domínio.'
          using errcode = '42501';
      end if;
    end if;

    if new.raca_id is distinct from old.raca_id then
      v_raca_status := private.raca_status(new.raca_id);
      if v_raca_status = 'NOT_FOUND' then
        raise exception 'Raça informada não encontrada.' using errcode = '23503';
      elsif v_raca_status = 'INACTIVE' then
        raise exception 'Não é permitido vincular uma raça inativa.'
          using errcode = '22023';
      end if;
    end if;

    new.updated_at := pg_catalog.now();
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := coalesce(new.updated_by, v_uid);
    end if;
  end if;

  return new;
end;
$$;

-- 8. Atualizar trigger de auditoria de public.animais para distinguir CRIACAO_CRIA_LEGADA
create or replace function private.audit_animal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_origem text;
  v_evento text;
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
    if new.categoria = 'MATRIZ' then
      v_evento := 'CRIACAO_MATRIZ';
    elsif new.categoria = 'BEZERRO_AO_PE' and new.origem_cadastro = 'LEGADO' then
      v_evento := 'CRIACAO_CRIA_LEGADA';
    else
      v_evento := 'CRIACAO_ANIMAL';
    end if;

    v_detalhes := jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'ANIMAL',
      'registro_id', new.id,
      'sexo', new.sexo,
      'categoria', new.categoria,
      'origem_cadastro', new.origem_cadastro,
      'numero_matriz', new.numero_matriz,
      'mes_matriz', new.mes_matriz,
      'ano_matriz', new.ano_matriz,
      'raca_id', new.raca_id,
      'pasto_id', new.pasto_id,
      'mae_id', new.mae_id,
      'dia_nascimento', new.dia_nascimento,
      'mes_nascimento', new.mes_nascimento
    ));
  else
    if old.categoria <> 'MATRIZ' and new.categoria = 'MATRIZ' then
      v_evento := 'PROMOCAO_MATRIZ';
      v_detalhes := jsonb_strip_nulls(jsonb_build_object(
        'entidade', 'ANIMAL',
        'registro_id', new.id,
        'sexo', new.sexo,
        'categoria', new.categoria,
        'categoria_anterior', old.categoria,
        'numero_matriz', new.numero_matriz,
        'mes_matriz', new.mes_matriz,
        'ano_matriz', new.ano_matriz,
        'raca_id', new.raca_id,
        'pasto_id', new.pasto_id
      ));
    elsif new.raca_id is distinct from old.raca_id
       or new.dia_nascimento is distinct from old.dia_nascimento
       or new.mes_nascimento is distinct from old.mes_nascimento
       or new.categoria is distinct from old.categoria
       or new.pasto_id is distinct from old.pasto_id
       or new.mae_id is distinct from old.mae_id
       or new.sexo is distinct from old.sexo
       or new.numero_matriz is distinct from old.numero_matriz then
      v_evento := 'EDICAO_ANIMAL';
      v_detalhes := jsonb_strip_nulls(jsonb_build_object(
        'entidade', 'ANIMAL',
        'registro_id', new.id,
        'sexo', new.sexo,
        'categoria', new.categoria,
        'numero_matriz', new.numero_matriz,
        'raca_id', new.raca_id,
        'raca_id_anterior', case when new.raca_id is distinct from old.raca_id then old.raca_id else null end,
        'dia_nascimento', new.dia_nascimento,
        'mes_nascimento', new.mes_nascimento,
        'dia_nascimento_anterior', case when new.dia_nascimento is distinct from old.dia_nascimento then old.dia_nascimento else null end,
        'mes_nascimento_anterior', case when new.mes_nascimento is distinct from old.mes_nascimento then old.mes_nascimento else null end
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

-- 9. Seletores mínimos e status derivado (lógica em private + wrappers SECURITY INVOKER em public)
create or replace function private.listar_racas_seletor_nascimentos()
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
  if not private.usuario_tem_tela('NASCIMENTOS') then
    raise exception 'Acesso negado aos seletores do módulo de nascimentos.' using errcode = '42501';
  end if;

  return query
  select r.id, r.nome, r.ativo
    from public.racas r
   order by r.nome asc;
end;
$$;

create or replace function private.listar_pastos_seletor_nascimentos()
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
  if not private.usuario_tem_tela('NASCIMENTOS') then
    raise exception 'Acesso negado aos seletores do módulo de nascimentos.' using errcode = '42501';
  end if;

  return query
  select p.id, p.nome, p.fazenda, p.ativo
    from public.pastos p
   order by p.fazenda asc, p.nome asc;
end;
$$;

create or replace function private.listar_maes_seletor_nascimentos()
returns table (
  id uuid,
  categoria text,
  numero_matriz integer,
  mes_matriz smallint,
  ano_matriz smallint,
  raca_id uuid,
  pasto_id uuid,
  dia_nascimento smallint,
  mes_nascimento smallint,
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
  if not private.usuario_tem_tela('NASCIMENTOS') then
    raise exception 'Acesso negado ao seletor de mães de nascimentos.' using errcode = '42501';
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
    m.categoria,
    m.numero_matriz,
    m.mes_matriz,
    m.ano_matriz,
    m.raca_id,
    m.pasto_id,
    m.dia_nascimento,
    m.mes_nascimento,
    coalesce(ct.crias_ao_pe_count, 0)::bigint as crias_ao_pe_count,
    coalesce(ct.total_crias_count, 0)::bigint as total_crias_count,
    (coalesce(ct.crias_ao_pe_count, 0) > 0) as com_bezerro_ao_pe
  from public.animais m
  left join contagens ct on ct.mae_id = m.id
  where m.sexo = 'F'
    and m.categoria in ('MATRIZ', 'SOLTEIRO')
  order by
    case when m.categoria = 'MATRIZ' then 0 else 1 end asc,
    m.numero_matriz asc nulls last,
    m.created_at desc;
end;
$$;

create or replace function private.listar_status_ao_pe_matrizes()
returns table (
  mae_id uuid,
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
  if not private.usuario_tem_tela('MATRIZES') then
    raise exception 'Acesso negado ao status de crias ao pé das matrizes.' using errcode = '42501';
  end if;

  return query
  select
    m.id as mae_id,
    count(c.id) filter (where c.categoria = 'BEZERRO_AO_PE')::bigint as crias_ao_pe_count,
    count(c.id)::bigint as total_crias_count,
    (count(c.id) filter (where c.categoria = 'BEZERRO_AO_PE') > 0) as com_bezerro_ao_pe
  from public.animais m
  left join public.animais c on c.mae_id = m.id
  where m.categoria = 'MATRIZ'
  group by m.id;
end;
$$;

revoke all on function private.listar_racas_seletor_nascimentos() from public, anon, authenticated;
grant execute on function private.listar_racas_seletor_nascimentos() to authenticated;

revoke all on function private.listar_pastos_seletor_nascimentos() from public, anon, authenticated;
grant execute on function private.listar_pastos_seletor_nascimentos() to authenticated;

revoke all on function private.listar_maes_seletor_nascimentos() from public, anon, authenticated;
grant execute on function private.listar_maes_seletor_nascimentos() to authenticated;

revoke all on function private.listar_status_ao_pe_matrizes() from public, anon, authenticated;
grant execute on function private.listar_status_ao_pe_matrizes() to authenticated;

create or replace function public.ger_listar_racas_seletor_nascimentos()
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
  select id, nome, ativo from private.listar_racas_seletor_nascimentos();
$$;

create or replace function public.ger_listar_pastos_seletor_nascimentos()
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
  select id, nome, fazenda, ativo from private.listar_pastos_seletor_nascimentos();
$$;

create or replace function public.ger_listar_maes_seletor_nascimentos()
returns table (
  id uuid,
  categoria text,
  numero_matriz integer,
  mes_matriz smallint,
  ano_matriz smallint,
  raca_id uuid,
  pasto_id uuid,
  dia_nascimento smallint,
  mes_nascimento smallint,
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
    categoria,
    numero_matriz,
    mes_matriz,
    ano_matriz,
    raca_id,
    pasto_id,
    dia_nascimento,
    mes_nascimento,
    crias_ao_pe_count,
    total_crias_count,
    com_bezerro_ao_pe
  from private.listar_maes_seletor_nascimentos();
$$;

create or replace function public.ger_listar_status_ao_pe_matrizes()
returns table (
  mae_id uuid,
  crias_ao_pe_count bigint,
  total_crias_count bigint,
  com_bezerro_ao_pe boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select mae_id, crias_ao_pe_count, total_crias_count, com_bezerro_ao_pe
  from private.listar_status_ao_pe_matrizes();
$$;

revoke all on function public.ger_listar_racas_seletor_nascimentos() from public, anon;
grant execute on function public.ger_listar_racas_seletor_nascimentos() to authenticated;

revoke all on function public.ger_listar_pastos_seletor_nascimentos() from public, anon;
grant execute on function public.ger_listar_pastos_seletor_nascimentos() to authenticated;

revoke all on function public.ger_listar_maes_seletor_nascimentos() from public, anon;
grant execute on function public.ger_listar_maes_seletor_nascimentos() to authenticated;

revoke all on function public.ger_listar_status_ao_pe_matrizes() from public, anon;
grant execute on function public.ger_listar_status_ao_pe_matrizes() to authenticated;

-- 10. Operações transacionais da SPEC-05 (lógica SECURITY DEFINER em private + wrappers SECURITY INVOKER em public)
create or replace function private.registrar_nascimento(
  p_mae_id uuid,
  p_data_parto date,
  p_crias jsonb,
  p_chave_idempotencia uuid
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
  v_parto_existente public.partos%rowtype;
  v_crias_existentes uuid[];
  v_mae public.animais%rowtype;
  v_mae_data_origem date;
  v_dia smallint;
  v_mes smallint;
  v_ano smallint;
  v_promoveu boolean := false;
  v_numero_atribuido integer := null;
  v_parto public.partos%rowtype;
  v_item jsonb;
  v_cria public.animais%rowtype;
  v_cria_sexo text;
  v_cria_raca_text text;
  v_cria_raca_id uuid;
  v_crias_ids uuid[] := '{}';
  v_qtd_crias integer;
begin
  if not private.usuario_tem_tela('NASCIMENTOS') then
    raise exception 'Acesso negado ao registro de nascimentos.' using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Usuário autenticado obrigatório para registrar nascimento.' using errcode = '42501';
  end if;

  if p_chave_idempotencia is null then
    raise exception 'Chave de idempotência obrigatória para impedir duplicidade no registro.'
      using errcode = '22023';
  end if;

  if p_mae_id is null then
    raise exception 'Selecione a mãe do nascimento.' using errcode = '22023';
  end if;

  if p_data_parto is null then
    raise exception 'Informe a data completa do parto.' using errcode = '22023';
  end if;

  if p_data_parto < date '1900-01-01' or p_data_parto > v_hoje then
    raise exception 'A data do parto deve estar entre 01/01/1900 e a data atual (%).',
      to_char(v_hoje, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  if p_crias is null or jsonb_typeof(p_crias) <> 'array' then
    raise exception 'Informe a lista de crias do parto.' using errcode = '22023';
  end if;

  v_qtd_crias := jsonb_array_length(p_crias);
  if v_qtd_crias < 1 or v_qtd_crias > 5 then
    raise exception 'Cada parto deve informar entre 1 e 5 crias.' using errcode = '22023';
  end if;

  -- Trava determinística por chave de idempotência antes dos locks em animais/contador_matriz
  perform pg_advisory_xact_lock(hashtext('ger_parto_idem:' || p_chave_idempotencia::text));

  select *
    into v_parto_existente
    from public.partos
   where chave_idempotencia = p_chave_idempotencia;

  if found then
    if v_parto_existente.mae_id <> p_mae_id or v_parto_existente.data_parto <> p_data_parto then
      raise exception 'Chave de idempotência já utilizada para outro parto.' using errcode = '23505';
    end if;

    select coalesce(array_agg(cp.cria_id order by cp.created_at, cp.cria_id), '{}')
      into v_crias_existentes
      from public.crias_parto cp
     where cp.parto_id = v_parto_existente.id;

    return jsonb_build_object(
      'parto_id', v_parto_existente.id,
      'mae_id', v_parto_existente.mae_id,
      'data_parto', v_parto_existente.data_parto,
      'promoveu_mae', v_parto_existente.promoveu_mae,
      'numero_matriz_atribuido', v_parto_existente.numero_matriz_atribuido,
      'crias_ids', to_jsonb(v_crias_existentes),
      'idempotente', true
    );
  end if;

  -- Lock exclusivo na linha da mãe antes de validar categoria/histórico ou promover
  select *
    into v_mae
    from public.animais
   where id = p_mae_id
   for update;

  if not found then
    raise exception 'Mãe selecionada não foi encontrada no cadastro.' using errcode = 'P0002';
  end if;

  if v_mae.sexo <> 'F' then
    raise exception 'Animais machos não podem ser registrados como mãe.' using errcode = '23514';
  end if;

  if v_mae.categoria not in ('SOLTEIRO', 'MATRIZ') then
    raise exception 'Animal na categoria Bezerro ao pé não pode parir.' using errcode = '23514';
  end if;

  if exists (
    select 1
      from public.partos p
     where p.mae_id = v_mae.id
       and p.data_parto = p_data_parto
  ) then
    raise exception 'Já existe um parto registrado para esta mãe na data %.',
      to_char(p_data_parto, 'DD/MM/YYYY')
      using errcode = '23505';
  end if;

  v_dia := extract(day from p_data_parto)::smallint;
  v_mes := extract(month from p_data_parto)::smallint;
  v_ano := extract(year from p_data_parto)::smallint;

  -- Compatibilidade histórica: parto de matriz existente não pode ser anterior ao mês/ano em que virou matriz (quando conhecido)
  if v_mae.categoria = 'MATRIZ' and v_mae.mes_matriz is not null and v_mae.ano_matriz is not null then
    if (v_ano * 12 + v_mes) < (v_mae.ano_matriz * 12 + v_mae.mes_matriz) then
      raise exception 'Data do parto (%/% ) incompatível com a data em que a matriz foi registrada (%/%).',
        lpad(v_mes::text, 2, '0'), v_ano,
        lpad(v_mae.mes_matriz::text, 2, '0'), v_mae.ano_matriz
        using errcode = '23514';
    end if;
  end if;

  -- Compatibilidade histórica: se a mãe nasceu de um parto registrado, o parto não pode ser igual ou anterior ao seu nascimento
  select p.data_parto
    into v_mae_data_origem
    from public.crias_parto cp
    join public.partos p on p.id = cp.parto_id
   where cp.cria_id = v_mae.id;

  if found and p_data_parto <= v_mae_data_origem then
    raise exception 'Data do parto deve ser posterior ao nascimento registrado da mãe (%).',
      to_char(v_mae_data_origem, 'DD/MM/YYYY')
      using errcode = '23514';
  end if;

  -- T05.01 e T05.03: Promoção atômica única no primeiro parto de fêmea SOLTEIRO (gêmeos nunca promovem duas vezes)
  if v_mae.categoria = 'SOLTEIRO' then
    v_mae := private.promover_femea_para_matriz(
      v_mae.id,
      v_mes,
      v_ano,
      'SPEC05_PRIMEIRO_PARTO'
    );
    v_promoveu := true;
    v_numero_atribuido := v_mae.numero_matriz;
  end if;

  insert into public.partos (
    mae_id,
    data_parto,
    origem,
    promoveu_mae,
    numero_matriz_atribuido,
    chave_idempotencia,
    operador_id
  )
  values (
    v_mae.id,
    p_data_parto,
    'NASCIMENTO',
    v_promoveu,
    v_numero_atribuido,
    p_chave_idempotencia,
    v_uid
  )
  returning * into v_parto;

  for v_item in select value from jsonb_array_elements(p_crias) loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Estrutura de cria inválida.' using errcode = '22023';
    end if;

    v_cria_sexo := pg_catalog.upper(pg_catalog.btrim(coalesce(v_item->>'sexo', '')));
    if v_cria_sexo not in ('M', 'F') then
      raise exception 'Informe o sexo válido (M ou F) para todas as crias.' using errcode = '22023';
    end if;

    v_cria_raca_text := pg_catalog.btrim(coalesce(v_item->>'raca_id', ''));
    if v_cria_raca_text = '' then
      raise exception 'Informe a raça de todas as crias.' using errcode = '22023';
    end if;

    begin
      v_cria_raca_id := v_cria_raca_text::uuid;
    exception when invalid_text_representation then
      raise exception 'Identificador de raça inválido para uma das crias.' using errcode = '22023';
    end;

    insert into public.animais (
      sexo,
      categoria,
      origem_cadastro,
      raca_id,
      mae_id,
      pasto_id,
      dia_nascimento,
      mes_nascimento,
      created_by,
      updated_by
    )
    values (
      v_cria_sexo,
      'BEZERRO_AO_PE',
      'NASCIMENTO',
      v_cria_raca_id,
      v_mae.id,
      v_mae.pasto_id,
      v_dia,
      v_mes,
      v_uid,
      v_uid
    )
    returning * into v_cria;

    insert into public.crias_parto (parto_id, cria_id)
    values (v_parto.id, v_cria.id);

    v_crias_ids := array_append(v_crias_ids, v_cria.id);
  end loop;

  if private.usuario_e_admin() then
    v_origem_auditoria := 'ADMIN_UI';
  else
    v_origem_auditoria := 'USUARIO_AUTENTICADO';
  end if;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    v_origem_auditoria,
    'REGISTRO_NASCIMENTO',
    jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'PARTO',
      'registro_id', v_parto.id,
      'mae_id', v_mae.id,
      'numero_matriz', v_mae.numero_matriz,
      'data_parto', v_parto.data_parto,
      'promoveu_mae', v_promoveu,
      'numero_matriz_atribuido', v_numero_atribuido,
      'quantidade_crias', array_length(v_crias_ids, 1),
      'crias_ids', to_jsonb(v_crias_ids),
      'pasto_id', v_mae.pasto_id
    ))
  );

  return jsonb_build_object(
    'parto_id', v_parto.id,
    'mae_id', v_mae.id,
    'data_parto', v_parto.data_parto,
    'promoveu_mae', v_promoveu,
    'numero_matriz_atribuido', v_numero_atribuido,
    'crias_ids', to_jsonb(v_crias_ids),
    'idempotente', false
  );
end;
$$;

create or replace function private.cadastrar_cria_legada_ao_pe(
  p_mae_id uuid,
  p_sexo text,
  p_raca_id uuid,
  p_dia_nascimento smallint default null,
  p_mes_nascimento smallint default null,
  p_chave_idempotencia uuid default null
)
returns public.animais
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mae public.animais%rowtype;
  v_existente public.animais%rowtype;
  v_cria public.animais%rowtype;
begin
  if not private.usuario_tem_tela('NASCIMENTOS') then
    raise exception 'Acesso negado ao cadastro de crias legadas ao pé.' using errcode = '42501';
  end if;

  if v_uid is null then
    raise exception 'Usuário autenticado obrigatório.' using errcode = '42501';
  end if;

  if p_mae_id is null or p_raca_id is null then
    raise exception 'Informe a matriz e a raça da cria legada.' using errcode = '22023';
  end if;

  if p_chave_idempotencia is not null then
    perform pg_advisory_xact_lock(hashtext('ger_cria_legada_idem:' || p_chave_idempotencia::text));

    select *
      into v_existente
      from public.animais
     where chave_idempotencia = p_chave_idempotencia;

    if found then
      if v_existente.mae_id is distinct from p_mae_id then
        raise exception 'Chave de idempotência já utilizada para outra cria legada.' using errcode = '23505';
      end if;
      return v_existente;
    end if;
  end if;

  select *
    into v_mae
    from public.animais
   where id = p_mae_id
   for update;

  if not found then
    raise exception 'Mãe selecionada não foi encontrada.' using errcode = 'P0002';
  end if;

  if v_mae.sexo <> 'F' or v_mae.categoria <> 'MATRIZ' then
    raise exception 'Cadastro inicial de cria legada ao pé exige uma matriz existente (categoria MATRIZ).'
      using errcode = '23514';
  end if;

  insert into public.animais (
    sexo,
    categoria,
    origem_cadastro,
    raca_id,
    mae_id,
    pasto_id,
    dia_nascimento,
    mes_nascimento,
    chave_idempotencia,
    created_by,
    updated_by
  )
  values (
    p_sexo,
    'BEZERRO_AO_PE',
    'LEGADO',
    p_raca_id,
    v_mae.id,
    v_mae.pasto_id,
    p_dia_nascimento,
    p_mes_nascimento,
    p_chave_idempotencia,
    v_uid,
    v_uid
  )
  returning * into v_cria;

  return v_cria;
end;
$$;

revoke all on function private.registrar_nascimento(uuid, date, jsonb, uuid) from public, anon, authenticated;
grant execute on function private.registrar_nascimento(uuid, date, jsonb, uuid) to authenticated;

revoke all on function private.cadastrar_cria_legada_ao_pe(uuid, text, uuid, smallint, smallint, uuid) from public, anon, authenticated;
grant execute on function private.cadastrar_cria_legada_ao_pe(uuid, text, uuid, smallint, smallint, uuid) to authenticated;

create or replace function public.ger_registrar_nascimento(
  p_mae_id uuid,
  p_data_parto date,
  p_crias jsonb,
  p_chave_idempotencia uuid
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.registrar_nascimento(
    p_mae_id,
    p_data_parto,
    p_crias,
    p_chave_idempotencia
  );
$$;

create or replace function public.ger_cadastrar_cria_legada_ao_pe(
  p_mae_id uuid,
  p_sexo text,
  p_raca_id uuid,
  p_dia_nascimento smallint default null,
  p_mes_nascimento smallint default null,
  p_chave_idempotencia uuid default null
)
returns public.animais
language sql
security invoker
set search_path = ''
as $$
  select *
    from private.cadastrar_cria_legada_ao_pe(
      p_mae_id,
      p_sexo,
      p_raca_id,
      p_dia_nascimento,
      p_mes_nascimento,
      p_chave_idempotencia
    );
$$;

revoke all on function public.ger_registrar_nascimento(uuid, date, jsonb, uuid) from public, anon;
grant execute on function public.ger_registrar_nascimento(uuid, date, jsonb, uuid) to authenticated;

revoke all on function public.ger_cadastrar_cria_legada_ao_pe(uuid, text, uuid, smallint, smallint, uuid) from public, anon;
grant execute on function public.ger_cadastrar_cria_legada_ao_pe(uuid, text, uuid, smallint, smallint, uuid) to authenticated;
