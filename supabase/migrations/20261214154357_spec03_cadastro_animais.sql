-- GER — SPEC-03 — Cadastro e Identificação de Animais

-- 1. Tabela única public.animais
create table if not exists public.animais (
  id uuid primary key default gen_random_uuid(),
  sexo text not null,
  categoria text not null,
  origem_cadastro text not null default 'LEGADO',
  raca_id uuid not null references public.racas(id) on delete restrict,
  mae_id uuid null references public.animais(id) on delete restrict,
  pasto_id uuid not null references public.pastos(id) on delete restrict,
  dia_nascimento smallint null,
  mes_nascimento smallint null,
  numero_matriz integer null,
  mes_matriz smallint null,
  ano_matriz smallint null,
  created_by uuid null references public.usuarios(id) on delete restrict,
  updated_by uuid null references public.usuarios(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint animais_sexo_check check (sexo in ('M', 'F')),
  constraint animais_categoria_check check (categoria in ('MATRIZ', 'BEZERRO_AO_PE', 'SOLTEIRO')),
  constraint animais_origem_cadastro_check check (origem_cadastro in ('LEGADO', 'NASCIMENTO')),
  constraint animais_sem_autorreferencia_check check (mae_id is null or mae_id <> id),
  constraint animais_numero_matriz_positivo_check check (numero_matriz is null or numero_matriz > 0),
  constraint animais_macho_sem_matriz_check check (
    sexo <> 'M'
    or (
      categoria <> 'MATRIZ'
      and numero_matriz is null
      and mes_matriz is null
      and ano_matriz is null
    )
  ),
  constraint animais_matriz_campos_check check (
    categoria = 'MATRIZ'
    or (
      numero_matriz is null
      and mes_matriz is null
      and ano_matriz is null
    )
  ),
  constraint animais_data_matriz_check check (
    (mes_matriz is null and ano_matriz is null)
    or (mes_matriz between 1 and 12 and ano_matriz between 1900 and 2100)
  ),
  constraint animais_nascimento_par_check check (
    (dia_nascimento is null and mes_nascimento is null)
    or (
      dia_nascimento is not null
      and mes_nascimento is not null
      and mes_nascimento between 1 and 12
      and dia_nascimento >= 1
      and dia_nascimento <= case mes_nascimento
        when 2 then 29
        when 4 then 30
        when 6 then 30
        when 9 then 30
        when 11 then 30
        else 31
      end
    )
  ),
  constraint animais_origem_nascimento_check check (
    origem_cadastro <> 'NASCIMENTO'
    or (
      mae_id is not null
      and dia_nascimento is not null
      and mes_nascimento is not null
    )
  )
);

-- Índices únicos, de FK e de filtros operacionais
create unique index if not exists idx_animais_numero_matriz_unique
  on public.animais (numero_matriz)
  where numero_matriz is not null;

create index if not exists idx_animais_raca_id
  on public.animais (raca_id);

create index if not exists idx_animais_mae_id
  on public.animais (mae_id);

create index if not exists idx_animais_pasto_id
  on public.animais (pasto_id);

create index if not exists idx_animais_created_by
  on public.animais (created_by);

create index if not exists idx_animais_updated_by
  on public.animais (updated_by);

create index if not exists idx_animais_categoria_sexo_pasto
  on public.animais (categoria, sexo, pasto_id);

-- 2. Ativar tela ANIMAIS no catálogo existente
update public.telas
   set implementada = true,
       descricao = 'Cadastro inicial de solteiros, ficha individual e consulta de animais (SPEC-03).'
 where codigo = 'ANIMAIS';

-- 3. Expandir eventos auditáveis em public.auditoria_acesso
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
      'EDICAO_ANIMAL'
    )
  );

-- 4. Helpers privados para checar status de FK sem conceder acesso integral a racas/pastos
create or replace function private.raca_status(p_raca_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case when ativo then 'ACTIVE' else 'INACTIVE' end from public.racas where id = p_raca_id),
    'NOT_FOUND'
  );
$$;

create or replace function private.pasto_status(p_pasto_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case when ativo then 'ACTIVE' else 'INACTIVE' end from public.pastos where id = p_pasto_id),
    'NOT_FOUND'
  );
$$;

revoke all on function private.raca_status(uuid) from public, anon, authenticated;
grant execute on function private.raca_status(uuid) to authenticated;

revoke all on function private.pasto_status(uuid) from public, anon, authenticated;
grant execute on function private.pasto_status(uuid) to authenticated;

-- 5. Trigger de preparação e validação de regras de negócio da SPEC-03 (SECURITY INVOKER)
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

  -- T03.02: Macho não pode ser MATRIZ nem receber número próprio de matriz
  if new.sexo = 'M' and (
    new.categoria = 'MATRIZ'
    or new.numero_matriz is not null
    or new.mes_matriz is not null
    or new.ano_matriz is not null
  ) then
    raise exception 'Animais machos não podem ser matrizes nem possuir número próprio de matriz.'
      using errcode = '23514';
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
    -- T03.06: Validar FKs ativas na criação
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

    -- Escopo SPEC-03: usuários da aplicação só criam SOLTEIRO LEGADO sem número de matriz
    if current_user in ('authenticated', 'anon') then
      if new.categoria <> 'SOLTEIRO'
         or new.origem_cadastro <> 'LEGADO'
         or new.numero_matriz is not null
         or new.mes_matriz is not null
         or new.ano_matriz is not null then
        raise exception 'Na SPEC-03, o cadastro direto pela API permite apenas animais na categoria SOLTEIRO sem número de matriz.'
          using errcode = '42501';
      end if;
    end if;

    new.created_at := pg_catalog.now();
    new.updated_at := new.created_at;
    if current_user in ('authenticated', 'anon') or new.created_by is null then
      new.created_by := v_uid;
    end if;
    if current_user in ('authenticated', 'anon') or new.updated_by is null then
      new.updated_by := v_uid;
    end if;
  else
    new.id := old.id;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.origem_cadastro := old.origem_cadastro;

    -- T03.07: Bloquear mutação direta de campos de domínio por CRUD genérico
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
      new.updated_by := v_uid;
    end if;
  end if;

  return new;
end;
$$;

-- 6. Trigger de auditoria automática em public.auditoria_acesso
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
    v_evento := 'CRIACAO_ANIMAL';
    v_detalhes := jsonb_strip_nulls(jsonb_build_object(
      'entidade', 'ANIMAL',
      'registro_id', new.id,
      'sexo', new.sexo,
      'categoria', new.categoria,
      'origem_cadastro', new.origem_cadastro,
      'raca_id', new.raca_id,
      'pasto_id', new.pasto_id,
      'mae_id', new.mae_id,
      'dia_nascimento', new.dia_nascimento,
      'mes_nascimento', new.mes_nascimento
    ));
  else
    if new.raca_id is distinct from old.raca_id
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

drop trigger if exists trg_animais_prepare on public.animais;
create trigger trg_animais_prepare
  before insert or update on public.animais
  for each row execute function private.prepare_animal();

drop trigger if exists trg_animais_audit on public.animais;
create trigger trg_animais_audit
  after insert or update on public.animais
  for each row execute function private.audit_animal();

revoke all on function private.prepare_animal() from public, anon, authenticated;
grant execute on function private.prepare_animal() to authenticated;

revoke all on function private.audit_animal() from public, anon, authenticated;

-- 7. Grants mínimos e RLS em public.animais (sem DELETE físico)
revoke all on table public.animais from public, anon, authenticated;
grant select, insert, update on table public.animais to authenticated;

alter table public.animais enable row level security;

drop policy if exists animais_select_authorized on public.animais;
create policy animais_select_authorized
  on public.animais
  for select
  to authenticated
  using ((select private.usuario_tem_tela('ANIMAIS')));

drop policy if exists animais_insert_authorized on public.animais;
create policy animais_insert_authorized
  on public.animais
  for insert
  to authenticated
  with check ((select private.usuario_tem_tela('ANIMAIS')));

drop policy if exists animais_update_authorized on public.animais;
create policy animais_update_authorized
  on public.animais
  for update
  to authenticated
  using ((select private.usuario_tem_tela('ANIMAIS')))
  with check ((select private.usuario_tem_tela('ANIMAIS')));

-- 8. Seletores de projeção mínima (SECURITY DEFINER em private + wrapper SECURITY INVOKER em public)
create or replace function private.listar_racas_seletor_animais()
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
  if not private.usuario_tem_tela('ANIMAIS') then
    raise exception 'Acesso negado aos seletores do cadastro de animais.' using errcode = '42501';
  end if;

  return query
  select r.id, r.nome, r.ativo
    from public.racas r
   order by r.nome asc;
end;
$$;

create or replace function private.listar_pastos_seletor_animais()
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
  if not private.usuario_tem_tela('ANIMAIS') then
    raise exception 'Acesso negado aos seletores do cadastro de animais.' using errcode = '42501';
  end if;

  return query
  select p.id, p.nome, p.fazenda, p.ativo
    from public.pastos p
   order by p.fazenda asc, p.nome asc;
end;
$$;

revoke all on function private.listar_racas_seletor_animais() from public, anon, authenticated;
grant execute on function private.listar_racas_seletor_animais() to authenticated;

revoke all on function private.listar_pastos_seletor_animais() from public, anon, authenticated;
grant execute on function private.listar_pastos_seletor_animais() to authenticated;

create or replace function public.ger_listar_racas_seletor_animais()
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
  select id, nome, ativo from private.listar_racas_seletor_animais();
$$;

create or replace function public.ger_listar_pastos_seletor_animais()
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
  select id, nome, fazenda, ativo from private.listar_pastos_seletor_animais();
$$;

revoke all on function public.ger_listar_racas_seletor_animais() from public, anon;
grant execute on function public.ger_listar_racas_seletor_animais() to authenticated;

revoke all on function public.ger_listar_pastos_seletor_animais() from public, anon;
grant execute on function public.ger_listar_pastos_seletor_animais() to authenticated;

-- 9. RPCs operacionais da SPEC-03 (SECURITY INVOKER, search_path fixo)
create or replace function public.ger_cadastrar_solteiro(
  p_sexo text,
  p_raca_id uuid,
  p_pasto_id uuid,
  p_dia_nascimento smallint default null,
  p_mes_nascimento smallint default null,
  p_mae_id uuid default null
)
returns public.animais
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sexo text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_sexo, '')));
  v_row public.animais%rowtype;
begin
  if not private.usuario_tem_tela('ANIMAIS') then
    raise exception 'Acesso negado ao cadastro de animais.' using errcode = '42501';
  end if;

  if v_sexo not in ('M', 'F') then
    raise exception 'Informe o sexo do animal (Macho ou Fêmea).' using errcode = '22023';
  end if;

  if p_raca_id is null then
    raise exception 'Informe a raça do animal.' using errcode = '22023';
  end if;

  if p_pasto_id is null then
    raise exception 'Informe o pasto atual do animal.' using errcode = '22023';
  end if;

  insert into public.animais (
    sexo,
    categoria,
    origem_cadastro,
    raca_id,
    mae_id,
    pasto_id,
    dia_nascimento,
    mes_nascimento
  )
  values (
    v_sexo,
    'SOLTEIRO',
    'LEGADO',
    p_raca_id,
    p_mae_id,
    p_pasto_id,
    p_dia_nascimento,
    p_mes_nascimento
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.ger_atualizar_dados_basicos_animal(
  p_id uuid,
  p_raca_id uuid,
  p_dia_nascimento smallint default null,
  p_mes_nascimento smallint default null
)
returns public.animais
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.animais%rowtype;
begin
  if not private.usuario_tem_tela('ANIMAIS') then
    raise exception 'Acesso negado ao cadastro de animais.' using errcode = '42501';
  end if;

  if p_id is null or p_raca_id is null then
    raise exception 'Identificador do animal e raça são obrigatórios.' using errcode = '22023';
  end if;

  select * into v_row from public.animais where id = p_id for update;
  if not found then
    raise exception 'Animal não encontrado.' using errcode = 'P0002';
  end if;

  update public.animais
     set raca_id = p_raca_id,
         dia_nascimento = p_dia_nascimento,
         mes_nascimento = p_mes_nascimento
   where id = p_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.ger_cadastrar_solteiro(text, uuid, uuid, smallint, smallint, uuid) from public, anon;
grant execute on function public.ger_cadastrar_solteiro(text, uuid, uuid, smallint, smallint, uuid) to authenticated;

revoke all on function public.ger_atualizar_dados_basicos_animal(uuid, uuid, smallint, smallint) from public, anon;
grant execute on function public.ger_atualizar_dados_basicos_animal(uuid, uuid, smallint, smallint) to authenticated;

