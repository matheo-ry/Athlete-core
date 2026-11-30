-- =====================================================================
-- Migración 30: códigos de prueba y clientes en prueba
-- (Fase 5, PR 5.4)
--
-- DECISIONES D-ideas-5, D-ideas-8, D-ideas-9, D-fase5-11, D-fase5-12 y
-- D-fase5-13.
--
-- 1. tenant_invites.trial_days (7 a 10; null = código normal) y
--    create_trial_invite: un código de prueba activo por negocio, además
--    del normal. regenerate_invite_code solo toca el normal.
-- 2. tenant_members.trial_ends_at: el cliente en prueba no gasta plaza.
--    Todas las cuentas de plazas cuentan solo a los que lo tienen vacío.
-- 3. trial_usages: "esta cuenta ya probó con este coach". La purga del
--    coach no la borra; el borrado de la cuenta sí (cascada).
-- 4. Pasar a cliente: el código normal vacía trial_ends_at en la misma
--    fila. Sin plaza, 'plan_full' y no cambia nada.
-- 5. Prueba caducada: is_member deja de contarla. get_trial_summary es
--    lo único que puede pedir, con sus propios datos.
-- 6. tenants.contact_link ("Cómo contactarme").
-- 7. my_spaces devuelve trial_ends_at, para las pantallas del 5.8.
-- 8. delete_my_account no cuenta a los clientes con la prueba caducada.
--
-- SIN EL 5.5 (borrado automático, espera P5-D9): los datos de una prueba
-- caducada NO se borran solos. La fila sigue, el coach puede leerla y
-- get_trial_summary devuelve purge_at null (D-5.4-6).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. COLUMNAS NUEVAS
-- ---------------------------------------------------------------------
alter table public.tenant_invites
  add column trial_days smallint check (trial_days between 7 and 10);

alter table public.tenant_members
  add column trial_ends_at timestamptz;

-- D-fase5-13: un enlace que empieza por https://, tel: o mailto:.
alter table public.tenants
  add column contact_link text
  check (char_length(contact_link) <= 200 and contact_link ~ '^(https://|tel:|mailto:)');

-- Lo cambia el dueño (la política tenants_update ya es solo del dueño).
grant update (contact_link) on public.tenants to authenticated;


-- ---------------------------------------------------------------------
-- 2. "ESTA CUENTA YA PROBÓ CON ESTE COACH" (tabla de negocio, AGENTS §5)
--    Solo uuids y una fecha: ni nombre ni email (D-fase5-12). Sin FK a
--    tenant_members: tiene que sobrevivir a la purga del coach.
-- ---------------------------------------------------------------------
create table public.trial_usages (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  used_at    timestamptz not null default now(),
  unique (tenant_id, user_id),
  unique (tenant_id, id)
);

revoke all on public.trial_usages from anon, authenticated;
grant select on public.trial_usages to authenticated;
alter table public.trial_usages enable row level security;

-- Cada uno ve las suyas; el coach, las de su negocio. Nadie escribe
-- desde la app: solo join_tenant_with_code.
create policy trial_usages_read on public.trial_usages for select to authenticated
  using (user_id = auth.uid() or public.is_member(tenant_id, array['owner','staff']));


-- ---------------------------------------------------------------------
-- 3. IS_MEMBER (D-fase5-12)
--    Igual que en la migración 29, más: una prueba caducada no cuenta.
--    Solo quita acceso (a quien tiene trial_ends_at en el pasado).
-- ---------------------------------------------------------------------
create or replace function public.is_member(
  p_tenant uuid,
  p_roles  text[] default array['owner','staff','client']
) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tenant_members m
    join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant
      and m.user_id   = auth.uid()
      and m.status    = 'active'
      and m.role      = any (p_roles)
      and (m.role = 'owner' or t.status in ('active', 'past_due'))
      and (m.trial_ends_at is null or m.trial_ends_at > now())
  );
$$;


-- ---------------------------------------------------------------------
-- 4. CÓDIGOS
-- ---------------------------------------------------------------------
-- Regenerar el código normal ya no desactiva el de prueba.
create or replace function public.regenerate_invite_code(p_tenant uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not public.is_member(p_tenant, array['owner']) then
    raise exception 'not_allowed';
  end if;

  update public.tenant_invites set is_active = false
  where tenant_id = p_tenant and is_active and trial_days is null;

  loop
    begin
      v_code := public.generate_invite_code();
      insert into public.tenant_invites (code, tenant_id, created_by)
      values (v_code, p_tenant, auth.uid());
      exit;
    exception when unique_violation then
      null;
    end;
  end loop;

  insert into public.audit_log (tenant_id, actor_id, action)
  values (p_tenant, auth.uid(), 'invite.regenerated');

  return v_code;
end;
$$;

-- Crea (o cambia) el código de prueba del negocio: el anterior deja de
-- valer, como al regenerar el normal. Solo el dueño.
--   Errores: 'not_allowed', 'invalid_trial_days' (fuera de 7 a 10).
create function public.create_trial_invite(p_tenant_id uuid, p_days integer)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;
  if p_days is null or p_days not between 7 and 10 then
    raise exception 'invalid_trial_days';
  end if;

  update public.tenant_invites set is_active = false
  where tenant_id = p_tenant_id and is_active and trial_days is not null;

  loop
    begin
      v_code := public.generate_invite_code();
      insert into public.tenant_invites (code, tenant_id, created_by, trial_days)
      values (v_code, p_tenant_id, auth.uid(), p_days);
      exit;
    exception when unique_violation then
      null;
    end;
  end loop;

  insert into public.audit_log (tenant_id, actor_id, action, meta)
  values (p_tenant_id, auth.uid(), 'invite.trial_created', jsonb_build_object('days', p_days));

  return v_code;
end;
$$;
revoke all on function public.create_trial_invite(uuid, integer) from public, anon;
grant execute on function public.create_trial_invite(uuid, integer) to authenticated;


-- ---------------------------------------------------------------------
-- 5. VISTA PREVIA: igual que en la migración 29, más trial_days solo en
--    un código de prueba, para que la app diga "prueba de N días". Un
--    código normal responde exactamente igual que antes.
-- ---------------------------------------------------------------------
create or replace function public.preview_invite(p_code text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_key    text := private.invite_attempt_key();
  v_status text;
  v_result jsonb;
begin
  if private.invite_code_locked(v_key) then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  select t.status,
         jsonb_build_object('status', 'ok', 'name', t.name, 'branding', t.branding)
         || case when i.trial_days is null then '{}'::jsonb
                 else jsonb_build_object('trial_days', i.trial_days) end
  into v_status, v_result
  from public.tenant_invites i
  join public.tenants t on t.id = i.tenant_id
  where i.code = private.normalize_invite_code(p_code)
    and i.is_active;

  if v_result is null then
    perform private.record_hit('invite_code', v_key);
    return jsonb_build_object('status', 'invalid_code');
  end if;
  if v_status not in ('active', 'past_due') then
    return jsonb_build_object('status', 'tenant_inactive');
  end if;
  return v_result;
end;
$$;


-- ---------------------------------------------------------------------
-- 6. UNIRSE CON EL CÓDIGO (D-054, D-fase5-9, D-fase5-11, D-fase5-12)
--    Igual que en la migración 29, más:
--    * Código de prueba, alta nueva: entra con trial_ends_at = ahora +
--      días, sin gastar plaza, y queda en trial_usages. Si esa cuenta ya
--      probó con este coach: 'trial_already_used'.
--    * Código de prueba, ya en prueba: 'already_member' mientras dura;
--      caducada, 'trial_already_used'.
--    * Código normal, en prueba (o caducada, mientras exista la fila):
--      pasa a cliente en la misma fila ('joined'). Sin plaza, 'plan_full'
--      y sigue igual.
--    Las plazas cuentan solo a los clientes activos sin trial_ends_at.
-- ---------------------------------------------------------------------
create or replace function public.join_tenant_with_code(p_code text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user          uuid := auth.uid();
  v_key           text;
  v_tenant        uuid;
  v_trial_days    smallint;
  v_tenant_status text;
  v_role          text;
  v_status        text;
  v_trial_ends    timestamptz;
  v_is_member     boolean;
  v_max           int;
  v_count         int;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  v_key := 'user:' || v_user::text;

  if private.invite_code_locked(v_key) then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  select i.tenant_id, i.trial_days into v_tenant, v_trial_days
  from public.tenant_invites i
  where i.code = private.normalize_invite_code(p_code)
    and i.is_active;

  if v_tenant is null then
    perform private.record_hit('invite_code', v_key);
    return jsonb_build_object('status', 'invalid_code');
  end if;

  select m.role, m.status, m.trial_ends_at into v_role, v_status, v_trial_ends
  from public.tenant_members m
  where m.tenant_id = v_tenant and m.user_id = v_user;
  v_is_member := found;

  if v_is_member then
    if v_role <> 'client' then
      return jsonb_build_object('status', 'own_business', 'tenant_id', v_tenant);
    end if;
    if v_status <> 'active' then
      return jsonb_build_object('status', 'archived');
    end if;
    if v_trial_ends is null then
      return jsonb_build_object('status', 'already_member', 'tenant_id', v_tenant);
    end if;
    if v_trial_days is not null then
      -- Código de prueba y ya está (o estuvo) en prueba.
      if v_trial_ends > now() then
        return jsonb_build_object('status', 'already_member', 'tenant_id', v_tenant);
      end if;
      return jsonb_build_object('status', 'trial_already_used');
    end if;
    -- Código normal y está en prueba: sigue abajo para pasar a cliente.
  elsif v_trial_days is not null and exists (
    select 1 from public.trial_usages u where u.tenant_id = v_tenant and u.user_id = v_user
  ) then
    return jsonb_build_object('status', 'trial_already_used');
  end if;

  -- Bloquea el tenant para que dos altas a la vez no se salten el límite.
  select t.status into v_tenant_status
  from public.tenants t where t.id = v_tenant for update;

  if v_tenant_status not in ('active', 'past_due') then
    return jsonb_build_object('status', 'tenant_inactive');
  end if;

  if v_trial_days is not null then
    -- Prueba: no gasta plaza (D-fase5-11).
    insert into public.tenant_members (tenant_id, user_id, role, trial_ends_at)
    values (v_tenant, v_user, 'client', now() + make_interval(days => v_trial_days));
    insert into public.trial_usages (tenant_id, user_id)
    values (v_tenant, v_user)
    on conflict (tenant_id, user_id) do nothing;
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (v_tenant, v_user, 'member.trial_joined', jsonb_build_object('days', v_trial_days));
    return jsonb_build_object('status', 'joined', 'tenant_id', v_tenant);
  end if;

  select p.max_clients into v_max
  from public.tenants t
  join public.plans p on p.key = t.plan
  where t.id = v_tenant;

  select count(*) into v_count
  from public.tenant_members
  where tenant_id = v_tenant and role = 'client' and status = 'active'
    and trial_ends_at is null;

  if v_max is not null and v_count >= v_max then
    return jsonb_build_object('status', 'plan_full');
  end if;

  if v_is_member then
    -- Pasa a cliente: la misma fila, con todos sus datos. Solo si sigue
    -- activa y en prueba: el dueño pudo darla de baja (o otra llamada
    -- convertirla) entre la primera lectura y el bloqueo del negocio.
    update public.tenant_members set trial_ends_at = null
    where tenant_id = v_tenant and user_id = v_user
      and status = 'active' and trial_ends_at is not null;
    if not found then
      select m.status into v_status
      from public.tenant_members m
      where m.tenant_id = v_tenant and m.user_id = v_user;
      if v_status = 'active' then
        return jsonb_build_object('status', 'already_member', 'tenant_id', v_tenant);
      end if;
      return jsonb_build_object('status', 'archived');
    end if;
    insert into public.audit_log (tenant_id, actor_id, action)
    values (v_tenant, v_user, 'member.trial_converted');
    return jsonb_build_object('status', 'joined', 'tenant_id', v_tenant);
  end if;

  insert into public.tenant_members (tenant_id, user_id, role)
  values (v_tenant, v_user, 'client');

  insert into public.audit_log (tenant_id, actor_id, action)
  values (v_tenant, v_user, 'member.joined');

  return jsonb_build_object('status', 'joined', 'tenant_id', v_tenant);
end;
$$;


-- ---------------------------------------------------------------------
-- 7. REACTIVAR: igual que en la migración 29; las plazas no cuentan a
--    los que están en prueba.
-- ---------------------------------------------------------------------
create or replace function public.reactivate_client(p_tenant uuid, p_user uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tenant_status text;
  v_status        text;
  v_max           int;
  v_count         int;
begin
  if not public.is_member(p_tenant, array['owner']) then
    raise exception 'not_allowed';
  end if;

  -- Bloquea el tenant: reactivar y unirse a la vez no pueden saltarse el límite.
  select t.status into v_tenant_status
  from public.tenants t where t.id = p_tenant for update;

  if v_tenant_status not in ('active', 'past_due') then
    raise exception 'tenant_inactive';
  end if;

  select status into v_status
  from public.tenant_members
  where tenant_id = p_tenant and user_id = p_user and role = 'client';

  if not found then
    raise exception 'not_found';
  end if;
  if v_status = 'active' then
    return;
  end if;

  select p.max_clients into v_max
  from public.tenants t
  join public.plans p on p.key = t.plan
  where t.id = p_tenant;

  select count(*) into v_count
  from public.tenant_members
  where tenant_id = p_tenant and role = 'client' and status = 'active'
    and trial_ends_at is null;

  if v_max is not null and v_count >= v_max then
    raise exception 'plan_limit_reached';
  end if;

  update public.tenant_members
  set status = 'active'
  where tenant_id = p_tenant and user_id = p_user;

  insert into public.audit_log (tenant_id, actor_id, action, meta)
  values (p_tenant, auth.uid(), 'member.reactivated', jsonb_build_object('user_id', p_user));
end;
$$;


-- ---------------------------------------------------------------------
-- 8. RESUMEN DE FACTURACIÓN: igual que en la migración 28; las plazas
--    usadas no cuentan a los que están en prueba (D-fase5-11).
-- ---------------------------------------------------------------------
create or replace function public.get_billing_overview(p_tenant_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_result jsonb;
begin
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;

  select jsonb_build_object(
    'plan',                 t.plan,
    'status',               coalesce(s.status, 'none'),
    'billing_interval',     s.billing_interval,
    'currency',             s.currency,
    'current_period_end',   s.current_period_end,
    'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
    'seats', jsonb_build_object(
      'used', (select count(*)
               from public.tenant_members m
               where m.tenant_id = t.id and m.role = 'client' and m.status = 'active'
                 and m.trial_ends_at is null),
      'max',  p.max_clients
    ),
    'prices', coalesce((
      select jsonb_agg(jsonb_build_object(
               'plan',             pp.plan,
               'max_clients',      pl.max_clients,
               'billing_interval', pp.billing_interval,
               'currency',         pp.currency,
               'amount_cents',     pp.amount_cents,
               'tax_behavior',     pp.tax_behavior)
             order by pl.sort_order, pp.currency, pp.billing_interval)
      from public.plan_prices pp
      join public.plans pl on pl.key = pp.plan
      where pp.is_active
    ), '[]'::jsonb)
  ) into v_result
  from public.tenants t
  join public.plans p on p.key = t.plan
  left join public.tenant_subscriptions s on s.tenant_id = t.id
  where t.id = p_tenant_id;

  return v_result;
end;
$$;


-- ---------------------------------------------------------------------
-- 9. LOS ESPACIOS DEL USUARIO: igual que en la migración 29, más
--    trial_ends_at (solo de los activos), para que la app sepa si está
--    en prueba o si caducó (5.8) sin otra consulta.
-- ---------------------------------------------------------------------
drop function public.my_spaces();

create function public.my_spaces()
returns table (
  tenant_id     uuid,
  role          text,
  status        text,
  joined_at     timestamptz,
  tenant_name   text,
  branding      jsonb,
  tenant_status text,
  trial_ends_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select
    m.tenant_id,
    m.role,
    m.status,
    m.created_at,
    t.name,
    case when m.status = 'active' then t.branding end,
    case when m.status = 'active' then t.status end,
    case when m.status = 'active' then m.trial_ends_at end
  from public.tenant_members m
  join public.tenants t on t.id = m.tenant_id
  where m.user_id = auth.uid()
  order by m.created_at;
$$;

grant execute on function public.my_spaces() to authenticated;


-- ---------------------------------------------------------------------
-- 10. RESUMEN DE LA PRUEBA (D-ideas-9, D-fase5-12, D-5.6-1)
--     Lo único que puede pedir quien está o estuvo en prueba, también
--     caducada. Solo sus filas. purge_at es null: sin el borrado
--     automático (5.5) no hay fecha de borrado que prometer; el 5.5 la
--     rellenará (D-5.4-6). La forma la fija el 5.6
--     (src/modules/progress/model/trial-summary-schema.ts): las series
--     van en bruto y las cuentas las hace la app.
--     El peso corporal, solo con su consentimiento de salud vigente
--     (D-126).
--     Errores: 'not_allowed' (no es, ni fue, cliente en prueba de ese
--     negocio, o ya pasó a cliente).
-- ---------------------------------------------------------------------
create function public.get_trial_summary(p_tenant_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user       uuid := auth.uid();
  v_started    timestamptz;
  v_trial_ends timestamptz;
begin
  select m.created_at, m.trial_ends_at into v_started, v_trial_ends
  from public.tenant_members m
  where m.tenant_id = p_tenant_id and m.user_id = v_user
    and m.role = 'client' and m.status = 'active' and m.trial_ends_at is not null;

  if v_user is null or v_trial_ends is null then
    raise exception 'not_allowed';
  end if;

  return (
    select jsonb_build_object(
      'tenant_name',      t.name,
      'contact_link',     t.contact_link,
      'trial_started_at', v_started,
      'trial_ends_at',    v_trial_ends,
      'purge_at',         null,
      'workouts', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id',           w.id,
                 'performed_on', w.performed_on,
                 'exercises', coalesce((
                   select jsonb_agg(jsonb_build_object(
                            'exercise_id', we.exercise_id,
                            'library_key', e.library_key,
                            'name',        e.name,
                            'sets', coalesce((
                              select jsonb_agg(jsonb_build_object(
                                       'weight_kg', s.weight_kg,
                                       'reps',      s.reps,
                                       'is_warmup', s.is_warmup,
                                       'is_done',   s.is_done)
                                     order by s.is_warmup desc, s.set_number, s.side)
                              from public.workout_sets s
                              where s.tenant_id = p_tenant_id and s.workout_exercise_id = we.id
                            ), '[]'::jsonb))
                          order by we.position)
                   from public.workout_exercises we
                   join public.exercises e on e.tenant_id = we.tenant_id and e.id = we.exercise_id
                   where we.tenant_id = p_tenant_id and we.workout_id = w.id
                 ), '[]'::jsonb))
               order by w.performed_on, w.started_at)
        from public.workouts w
        where w.tenant_id = p_tenant_id and w.client_id = v_user
      ), '[]'::jsonb),
      'body_weights', case when public.has_health_consent(p_tenant_id, v_user) then coalesce((
        select jsonb_agg(jsonb_build_object('measured_on', b.measured_on, 'weight_kg', b.weight_kg)
                         order by b.measured_on)
        from public.body_weights b
        where b.tenant_id = p_tenant_id and b.user_id = v_user
      ), '[]'::jsonb) else '[]'::jsonb end
    )
    from public.tenants t
    where t.id = p_tenant_id
  );
end;
$$;
revoke all on function public.get_trial_summary(uuid) from public, anon;
grant execute on function public.get_trial_summary(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 11. BORRAR MI CUENTA: igual que en la migración 27, pero un dueño solo
--     está bloqueado por clientes activos que no tengan la prueba
--     caducada. Sin el 5.5, una prueba caducada no acaba nunca y le
--     impediría borrar su cuenta para siempre (D-5.4-7). Sus datos se
--     van con el negocio, como los de cualquier cliente dado de baja.
-- ---------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user   uuid := auth.uid();
  v_tenant uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  -- Primero, sus negocios: es la misma fila que bloquea
  -- join_tenant_with_code antes de dar de alta a un cliente.
  perform 1
  from public.tenants t
  where t.id in (select o.tenant_id from public.tenant_members o
                 where o.user_id = v_user and o.role = 'owner')
  order by t.id
  for update;

  -- Después, sus pertenencias y las de los clientes de sus negocios.
  perform 1
  from public.tenant_members m
  where m.user_id = v_user
     or m.tenant_id in (select o.tenant_id from public.tenant_members o
                        where o.user_id = v_user and o.role = 'owner')
  for update;

  if exists (
    select 1
    from public.tenant_members o
    join public.tenant_members c on c.tenant_id = o.tenant_id
    where o.user_id = v_user and o.role = 'owner'
      and c.role = 'client' and c.status = 'active'
      and (c.trial_ends_at is null or c.trial_ends_at > now())
  ) then
    raise exception 'owner_has_active_clients';
  end if;

  delete from public.tenants t
  where t.id in (select o.tenant_id from public.tenant_members o
                 where o.user_id = v_user and o.role = 'owner');

  for v_tenant in
    select m.tenant_id from public.tenant_members m where m.user_id = v_user
  loop
    perform private.purge_member_data(v_tenant, v_user);
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (v_tenant, null, 'member.account_deleted', '{}'::jsonb);
  end loop;

  update public.audit_log
  set actor_id = null
  where actor_id = v_user;
  update public.audit_log
  set meta = meta - 'user_id'
  where meta ->> 'user_id' = v_user::text;

  -- La clave es la de private.invite_attempt_key / join_tenant_with_code.
  delete from private.rate_limit_hits where key = 'user:' || v_user::text;

  delete from public.profiles where user_id = v_user;

  delete from auth.users where id = v_user;
end;
$$;
