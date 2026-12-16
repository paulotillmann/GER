-- GER — SPEC-04 — Matrizes e Numeração Sequencial

-- 1. Tabela de configuração global do contador monotônico de matrizes
create table if not exists public.contador_matriz (
  chave text primary key default 'GLOBAL'
    constraint contador_matriz_chave_check check (chave = 'GLOBAL'),
  ultimo_numero integer not null default 0
    constraint contador_matriz_ultimo_numero_check check (ultimo_numero >= 0),
  updated_by uuid null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_contador_matriz_updated_by
  on public.contador_matriz (updated_by);

insert into public.contador_matriz (chave, ultimo_numero)
values (
  'GLOBAL',
  coalesce((select max(numero_matriz) from public.animais where numero_matriz is not null), 0)
)
on conflict (chave) do nothing;

revoke all on table public.contador_matriz from public, anon, authenticated;
grant select on table public.contador_matriz to authenticated;

alter table public.contador_matriz enable row level security;

drop policy if exists contador_matriz_select_authorized on public.contador_matriz;
create policy contador_matriz_select_authorized
  on public.contador_matriz
  for select
  to authenticated
  using ((select private.usuario_tem_tela('MATRIZES')));

-- 2. Garantir número próprio obrigatório para qualquer registro na categoria MATRIZ
do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'animais_matriz_numero_obrigatorio_check'
      and conrelid = 'public.animais'::regclass
  ) then
    alter table public.animais
      drop constraint animais_matriz_numero_obrigatorio_check;
  end if;
end $$;

alter table public.animais
  add constraint animais_matriz_numero_obrigatorio_check
  check (categoria <> 'MATRIZ' or numero_matriz is not null);

-- 3. Ativar tela MATRIZES no catálogo existente
update public.telas
   set implementada = true,
       descricao = 'Cadastro inicial de matrizes existentes, numeração sequencial e contador global (SPEC-04).'
 where codigo = 'MATRIZES';

-- 4. Expandir eventos auditáveis em public.auditoria_acesso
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
      'CONFIGURACAO_CONTADOR_MATRIZ'
    )
  );

-- 5. Atualizar política SELECT de public.animais para contemplar tela MATRIZES sem vazar outras categorias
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
  );

-- 6. Atualizar trigger de preparação e integridade de public.animais (preserva travas SPEC-03 + regras SPEC-04)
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
  v_hoje date := (pg_catalog.now() at time zone 'America/Sao_Paulo')::date;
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
    elsif v_pasto_status = 'INACTIVE' then
      raise exception 'Não é permitido cadastrar animal utilizando um pasto inativo.'
        using errcode = '22023';
    end if;

    -- CRUD direto pela API só cria SOLTEIRO LEGADO; MATRIZ passa exclusivamente pela RPC transacional ger_cadastrar_matriz_existente
    if current_user in ('authenticated', 'anon') then
      if new.categoria <> 'SOLTEIRO'
         or new.origem_cadastro <> 'LEGADO'
         or new.numero_matriz is not null
         or new.mes_matriz is not null
         or new.ano_matriz is not null then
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

-- 7. Atualizar trigger de auditoria de public.animais para contemplar CRIACAO_MATRIZ e PROMOCAO_MATRIZ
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

-- 8. Seletores mínimos para tela MATRIZES (SECURITY DEFINER em private + wrapper SECURITY INVOKER em public)
create or replace function private.listar_racas_seletor_matrizes()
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
  if not private.usuario_tem_tela('MATRIZES') then
    raise exception 'Acesso negado aos seletores do módulo de matrizes.' using errcode = '42501';
  end if;

  return query
  select r.id, r.nome, r.ativo
    from public.racas r
   order by r.nome asc;
end;
$$;

create or replace function private.listar_pastos_seletor_matrizes()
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
  if not private.usuario_tem_tela('MATRIZES') then
    raise exception 'Acesso negado aos seletores do módulo de matrizes.' using errcode = '42501';
  end if;

  return query
  select p.id, p.nome, p.fazenda, p.ativo
    from public.pastos p
   order by p.fazenda asc, p.nome asc;
end;
$$;

revoke all on function private.listar_racas_seletor_matrizes() from public, anon, authenticated;
grant execute on function private.listar_racas_seletor_matrizes() to authenticated;

revoke all on function private.listar_pastos_seletor_matrizes() from public, anon, authenticated;
grant execute on function private.listar_pastos_seletor_matrizes() to authenticated;

create or replace function public.ger_listar_racas_seletor_matrizes()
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
  select id, nome, ativo from private.listar_racas_seletor_matrizes();
$$;

create or replace function public.ger_listar_pastos_seletor_matrizes()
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
  select id, nome, fazenda, ativo from private.listar_pastos_seletor_matrizes();
$$;

revoke all on function public.ger_listar_racas_seletor_matrizes() from public, anon;
grant execute on function public.ger_listar_racas_seletor_matrizes() to authenticated;

revoke all on function public.ger_listar_pastos_seletor_matrizes() from public, anon;
grant execute on function public.ger_listar_pastos_seletor_matrizes() to authenticated;

-- 9. Rotinas internas transacionais de alocação e promoção (exclusivas para SPEC-05; SEM permissão para API)
create or replace function private.alocar_proximo_numero_matriz()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_atual integer;
  v_proximo integer;
begin
  select cm.ultimo_numero
    into v_atual
    from public.contador_matriz cm
   where cm.chave = 'GLOBAL'
   for update;

  if not found then
    insert into public.contador_matriz (chave, ultimo_numero, updated_by)
    values (
      'GLOBAL',
      coalesce((select max(numero_matriz) from public.animais where numero_matriz is not null), 0),
      v_uid
    )
    on conflict (chave) do nothing;

    select cm.ultimo_numero
      into v_atual
      from public.contador_matriz cm
     where cm.chave = 'GLOBAL'
     for update;
  end if;

  v_proximo := v_atual + 1;

  while exists (select 1 from public.animais where numero_matriz = v_proximo) loop
    v_proximo := v_proximo + 1;
  end loop;

  update public.contador_matriz
     set ultimo_numero = v_proximo,
         updated_by = coalesce(v_uid, updated_by),
         updated_at = pg_catalog.now()
   where chave = 'GLOBAL';

  return v_proximo;
end;
$$;

create or replace function private.promover_femea_para_matriz(
  p_animal_id uuid,
  p_mes_matriz smallint,
  p_ano_matriz smallint,
  p_origem_operacao text default null
)
returns public.animais
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_animal public.animais%rowtype;
  v_numero integer;
  v_ano_atual integer := extract(year from (pg_catalog.now() at time zone 'America/Sao_Paulo'))::integer;
  v_mes_atual integer := extract(month from (pg_catalog.now() at time zone 'America/Sao_Paulo'))::integer;
begin
  if coalesce(p_origem_operacao, '') <> 'SPEC05_PRIMEIRO_PARTO' then
    raise exception 'Promoção para matriz é permitida exclusivamente no fluxo transacional de primeiro parto (SPEC-05).'
      using errcode = '42501';
  end if;

  if p_animal_id is null then
    raise exception 'Identificador da fêmea é obrigatório.' using errcode = '22023';
  end if;

  if p_mes_matriz is null or p_ano_matriz is null
     or p_mes_matriz < 1 or p_mes_matriz > 12
     or p_ano_matriz < 1900 or p_ano_matriz > 2100 then
    raise exception 'Mês e ano válidos da promoção são obrigatórios.' using errcode = '23514';
  end if;

  if p_ano_matriz > v_ano_atual or (p_ano_matriz = v_ano_atual and p_mes_matriz > v_mes_atual) then
    raise exception 'Mês e ano da promoção não podem ser futuros.' using errcode = '23514';
  end if;

  select *
    into v_animal
    from public.animais
   where id = p_animal_id
   for update;

  if not found then
    raise exception 'Animal não encontrado para promoção.' using errcode = 'P0002';
  end if;

  if v_animal.sexo <> 'F' then
    raise exception 'Animais machos não podem ser promovidos a matriz.' using errcode = '23514';
  end if;

  if v_animal.categoria = 'BEZERRO_AO_PE' then
    raise exception 'Animal na categoria Bezerro ao pé não pode ser promovido diretamente a matriz.'
      using errcode = '23514';
  end if;

  if v_animal.categoria = 'MATRIZ' then
    return v_animal;
  end if;

  v_numero := private.alocar_proximo_numero_matriz();

  update public.animais
     set categoria = 'MATRIZ',
         numero_matriz = v_numero,
         mes_matriz = p_mes_matriz,
         ano_matriz = p_ano_matriz,
         updated_by = coalesce(v_uid, updated_by)
   where id = p_animal_id
  returning * into v_animal;

  return v_animal;
end;
$$;

revoke all on function private.alocar_proximo_numero_matriz() from public, anon, authenticated;
revoke all on function private.promover_femea_para_matriz(uuid, smallint, smallint, text) from public, anon, authenticated;

-- 10. Funções operacionais da SPEC-04 (lógica em private + wrappers SECURITY INVOKER em public)
create or replace function private.configurar_contador_matriz(
  p_ultimo_numero integer
)
returns public.contador_matriz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_contador public.contador_matriz%rowtype;
  v_maior integer;
  v_piso integer;
  v_anterior integer;
begin
  if not private.usuario_e_admin() then
    raise exception 'Somente administradores ativos podem configurar o contador global de matrizes.'
      using errcode = '42501';
  end if;

  if p_ultimo_numero is null or p_ultimo_numero < 0 then
    raise exception 'Informe um valor inteiro igual ou maior que zero para o contador.'
      using errcode = '22023';
  end if;

  select *
    into v_contador
    from public.contador_matriz
   where chave = 'GLOBAL'
   for update;

  if not found then
    insert into public.contador_matriz (chave, ultimo_numero, updated_by)
    values (
      'GLOBAL',
      coalesce((select max(numero_matriz) from public.animais where numero_matriz is not null), 0),
      v_uid
    )
    on conflict (chave) do nothing;

    select *
      into v_contador
      from public.contador_matriz
     where chave = 'GLOBAL'
     for update;
  end if;

  select coalesce(max(numero_matriz), 0)
    into v_maior
    from public.animais
   where numero_matriz is not null;

  v_piso := greatest(v_contador.ultimo_numero, v_maior);

  if p_ultimo_numero < v_piso then
    raise exception 'O contador global de matrizes é monotônico e não pode ser definido abaixo de % (maior valor já usado ou reservado).',
      v_piso
      using errcode = '23514';
  end if;

  if p_ultimo_numero = v_contador.ultimo_numero then
    return v_contador;
  end if;

  v_anterior := v_contador.ultimo_numero;

  update public.contador_matriz
     set ultimo_numero = p_ultimo_numero,
         updated_by = v_uid,
         updated_at = pg_catalog.now()
   where chave = 'GLOBAL'
  returning * into v_contador;

  insert into public.auditoria_acesso (ator_id, ator_origem, evento, detalhes)
  values (
    v_uid,
    'ADMIN_UI',
    'CONFIGURACAO_CONTADOR_MATRIZ',
    jsonb_build_object(
      'entidade', 'CONTADOR_MATRIZ',
      'chave', 'GLOBAL',
      'ultimo_numero_anterior', v_anterior,
      'ultimo_numero_novo', p_ultimo_numero,
      'maior_numero_cadastrado', v_maior
    )
  );

  return v_contador;
end;
$$;

create or replace function private.cadastrar_matriz_existente(
  p_numero_matriz integer,
  p_raca_id uuid,
  p_pasto_id uuid,
  p_dia_nascimento smallint default null,
  p_mes_nascimento smallint default null,
  p_mes_matriz smallint default null,
  p_ano_matriz smallint default null,
  p_mae_id uuid default null
)
returns public.animais
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_contador_atual integer;
  v_row public.animais%rowtype;
begin
  if not private.usuario_tem_tela('MATRIZES') then
    raise exception 'Acesso negado ao cadastro de matrizes.' using errcode = '42501';
  end if;

  if p_numero_matriz is null or p_numero_matriz <= 0 then
    raise exception 'Informe um número de matriz inteiro positivo (maior que zero).'
      using errcode = '22023';
  end if;

  if p_raca_id is null then
    raise exception 'Informe a raça da matriz.' using errcode = '22023';
  end if;

  if p_pasto_id is null then
    raise exception 'Informe o pasto atual da matriz.' using errcode = '22023';
  end if;

  select cm.ultimo_numero
    into v_contador_atual
    from public.contador_matriz cm
   where cm.chave = 'GLOBAL'
   for update;

  if not found then
    insert into public.contador_matriz (chave, ultimo_numero, updated_by)
    values (
      'GLOBAL',
      coalesce((select max(numero_matriz) from public.animais where numero_matriz is not null), 0),
      v_uid
    )
    on conflict (chave) do nothing;

    select cm.ultimo_numero
      into v_contador_atual
      from public.contador_matriz cm
     where cm.chave = 'GLOBAL'
     for update;
  end if;

  if exists (select 1 from public.animais where numero_matriz = p_numero_matriz) then
    raise exception 'Já existe uma matriz cadastrada com o número %.', p_numero_matriz
      using errcode = '23505';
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
    numero_matriz,
    mes_matriz,
    ano_matriz,
    created_by,
    updated_by
  )
  values (
    'F',
    'MATRIZ',
    'LEGADO',
    p_raca_id,
    p_mae_id,
    p_pasto_id,
    p_dia_nascimento,
    p_mes_nascimento,
    p_numero_matriz,
    p_mes_matriz,
    p_ano_matriz,
    v_uid,
    v_uid
  )
  returning * into v_row;

  -- T04.02 e T04.03: Cadastro acima do contador eleva-o atomicamente; abaixo mantém-no inalterado
  if p_numero_matriz > v_contador_atual then
    update public.contador_matriz
       set ultimo_numero = p_numero_matriz,
           updated_by = v_uid,
           updated_at = pg_catalog.now()
     where chave = 'GLOBAL';
  end if;

  return v_row;
end;
$$;

create or replace function private.atualizar_dados_basicos_matriz(
  p_id uuid,
  p_raca_id uuid,
  p_dia_nascimento smallint default null,
  p_mes_nascimento smallint default null
)
returns public.animais
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.animais%rowtype;
begin
  if not private.usuario_tem_tela('MATRIZES') then
    raise exception 'Acesso negado ao cadastro de matrizes.' using errcode = '42501';
  end if;

  if p_id is null or p_raca_id is null then
    raise exception 'Identificador da matriz e raça são obrigatórios.' using errcode = '22023';
  end if;

  select *
    into v_row
    from public.animais
   where id = p_id
   for update;

  if not found then
    raise exception 'Matriz não encontrada.' using errcode = 'P0002';
  end if;

  if v_row.categoria <> 'MATRIZ' then
    raise exception 'Apenas animais na categoria MATRIZ podem ser editados por esta rotina.'
      using errcode = '42501';
  end if;

  update public.animais
     set raca_id = p_raca_id,
         dia_nascimento = p_dia_nascimento,
         mes_nascimento = p_mes_nascimento,
         updated_by = v_uid
   where id = p_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function private.configurar_contador_matriz(integer) from public, anon, authenticated;
grant execute on function private.configurar_contador_matriz(integer) to authenticated;

revoke all on function private.cadastrar_matriz_existente(integer, uuid, uuid, smallint, smallint, smallint, smallint, uuid) from public, anon, authenticated;
grant execute on function private.cadastrar_matriz_existente(integer, uuid, uuid, smallint, smallint, smallint, smallint, uuid) to authenticated;

revoke all on function private.atualizar_dados_basicos_matriz(uuid, uuid, smallint, smallint) from public, anon, authenticated;
grant execute on function private.atualizar_dados_basicos_matriz(uuid, uuid, smallint, smallint) to authenticated;

create or replace function public.ger_configurar_contador_matriz(
  p_ultimo_numero integer
)
returns public.contador_matriz
language sql
security invoker
set search_path = ''
as $$
  select * from private.configurar_contador_matriz(p_ultimo_numero);
$$;

create or replace function public.ger_cadastrar_matriz_existente(
  p_numero_matriz integer,
  p_raca_id uuid,
  p_pasto_id uuid,
  p_dia_nascimento smallint default null,
  p_mes_nascimento smallint default null,
  p_mes_matriz smallint default null,
  p_ano_matriz smallint default null,
  p_mae_id uuid default null
)
returns public.animais
language sql
security invoker
set search_path = ''
as $$
  select *
    from private.cadastrar_matriz_existente(
      p_numero_matriz,
      p_raca_id,
      p_pasto_id,
      p_dia_nascimento,
      p_mes_nascimento,
      p_mes_matriz,
      p_ano_matriz,
      p_mae_id
    );
$$;

create or replace function public.ger_atualizar_dados_basicos_matriz(
  p_id uuid,
  p_raca_id uuid,
  p_dia_nascimento smallint default null,
  p_mes_nascimento smallint default null
)
returns public.animais
language sql
security invoker
set search_path = ''
as $$
  select *
    from private.atualizar_dados_basicos_matriz(
      p_id,
      p_raca_id,
      p_dia_nascimento,
      p_mes_nascimento
    );
$$;

revoke all on function public.ger_configurar_contador_matriz(integer) from public, anon;
grant execute on function public.ger_configurar_contador_matriz(integer) to authenticated;

revoke all on function public.ger_cadastrar_matriz_existente(integer, uuid, uuid, smallint, smallint, smallint, smallint, uuid) from public, anon;
grant execute on function public.ger_cadastrar_matriz_existente(integer, uuid, uuid, smallint, smallint, smallint, smallint, uuid) to authenticated;

revoke all on function public.ger_atualizar_dados_basicos_matriz(uuid, uuid, smallint, smallint) from public, anon;
grant execute on function public.ger_atualizar_dados_basicos_matriz(uuid, uuid, smallint, smallint) to authenticated;

