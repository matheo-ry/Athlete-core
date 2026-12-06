-- =====================================================================
-- Migración 32: borrado automático de las pruebas que no contratan
-- (Fase 5, PR 5.5)
--
-- DECISIONES D-ideas-5, D-fase5-12 y D-fase5-14. BORRA DATOS (D-148).
-- P5-D9 (borrado, solo local y staging, nunca producción) y P5-D10
-- (pg_cron) las decidió el chat orquestador (Claude) por delegación del
-- propietario: docs/cambios/fase-5-decisiones-delegadas.md.
--
-- Por eso el borrado NACE APAGADO: esta migración llega también a
-- producción, y allí no debe borrar nada. Cada entorno lo enciende a
-- propósito (D-5.5-1):
--   select private.set_trial_purge(true);
-- En local lo enciende el seed. A staging no llega el seed (db push):
-- lo tiene que hacer el 5.12.
--
-- FALLA CERRADO: sin fila de ajustes, sin fecha de encendido o con
-- cualquier dato que falte, no se borra nada.
--
-- Nadie se borra sin 7 días completos para decidir, contados desde LO
-- ÚLTIMO de: fin de su prueba, encendido del borrado, vuelta del negocio
-- de suspendido o cancelado y su propia reactivación (D-5.5-4).
--
-- 1. private.trial_purge_settings: el interruptor.
-- 2. tenants.resumed_at y tenant_members.reactivated_at.
-- 3. private.trial_purge_due: cuándo se borraría a alguien (o null).
-- 4. private.purge_expired_trials(): el borrado.
-- 5. Tarea diaria de pg_cron (03:15 UTC). Sin pg_cron no falla.
-- 6. get_trial_summary: purge_at con la misma cuenta.
-- 7. join_tenant_with_code: sin carrera con el borrado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. EL INTERRUPTOR (esquema private, no expuesto)
-- ---------------------------------------------------------------------
create table private.trial_purge_settings (
  id          boolean primary key default true check (id),   -- una sola fila
  is_enabled  boolean not null default false,
  enabled_at  timestamptz,                                   -- desde cuándo
  updated_at  timestamptz not null default now()
);
insert into private.trial_purge_settings (id) values (true);
alter table private.trial_purge_settings enable row level security;
revoke all on private.trial_purge_settings from public, anon, authenticated;

-- Encender apunta la fecha (si ya estaba encendido, la conserva).
create function private.set_trial_purge(p_enabled boolean)
returns void
language sql volatile security definer set search_path = '' as $$
  insert into private.trial_purge_settings as s (id, is_enabled, enabled_at)
  values (true, coalesce(p_enabled, false), case when p_enabled then now() end)
  on conflict (id) do update set
    is_enabled = excluded.is_enabled,
    enabled_at = case
      when not excluded.is_enabled then null
      when s.is_enabled then coalesce(s.enabled_at, now())
      else now()
    end,
    updated_at = now();
$$;
revoke all on function private.set_trial_purge(boolean) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. DESDE CUÁNDO VUELVE A CONTAR EL PLAZO
--    Con triggers, para que valga también un cambio a mano. La app no
--    puede escribir ninguna de las dos columnas (no hay grant).
-- ---------------------------------------------------------------------
alter table public.tenants add column resumed_at timestamptz;
alter table public.tenant_members add column reactivated_at timestamptz;

create function private.mark_tenant_resumed()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status not in ('active', 'past_due') and new.status in ('active', 'past_due') then
    new.resumed_at := now();
  end if;
  return new;
end;
$$;
revoke all on function private.mark_tenant_resumed() from public, anon, authenticated;
create trigger tenants_mark_resumed
  before update of status on public.tenants
  for each row execute function private.mark_tenant_resumed();

create function private.mark_member_reactivated()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status <> 'active' and new.status = 'active' then
    new.reactivated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function private.mark_member_reactivated() from public, anon, authenticated;
create trigger tenant_members_mark_reactivated
  before update of status on public.tenant_members
  for each row execute function private.mark_member_reactivated();


-- ---------------------------------------------------------------------
-- 3. CUÁNDO SE BORRARÍA A ALGUIEN
--    null = no se le borra: borrado apagado, no es un cliente ACTIVO en
--    prueba (un dado de baja conserva sus datos, D-055), o su negocio
--    está suspendido o cancelado (no puede contratar). greatest ignora
--    los null de resumed_at y reactivated_at.
-- ---------------------------------------------------------------------
create function private.trial_purge_due(p_tenant uuid, p_user uuid)
returns timestamptz
language sql stable security definer set search_path = '' as $$
  select greatest(m.trial_ends_at, s.enabled_at, t.resumed_at, m.reactivated_at)
         + interval '7 days'
  from private.trial_purge_settings s
  join public.tenant_members m on m.tenant_id = p_tenant and m.user_id = p_user
  join public.tenants t on t.id = m.tenant_id
  where coalesce(s.is_enabled, false)
    and s.enabled_at is not null
    and m.role = 'client'
    and m.status = 'active'
    and m.trial_ends_at is not null
    and t.status in ('active', 'past_due');
$$;
revoke all on function private.trial_purge_due(uuid, uuid) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. EL BORRADO
--    private.purge_member_data (el del 4.3a; no toca trial_usages ni la
--    cuenta) y audit_log 'member.trial_purged' con su uuid y nada más.
--    Los que contrataron ya no tienen trial_ends_at. Devuelve cuántos.
-- ---------------------------------------------------------------------
create function private.purge_expired_trials()
returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_row   record;
  v_count integer := 0;
begin
  if not coalesce((select s.is_enabled from private.trial_purge_settings s), false) then
    return 0;
  end if;

  for v_row in
    select m.tenant_id, m.user_id
    from public.tenant_members m
    where m.role = 'client' and m.status = 'active'
      and m.trial_ends_at < now() - interval '7 days'
    order by m.tenant_id, m.user_id
  loop
    -- Mismo orden de bloqueo que unirse con código (negocio y después la
    -- fila): quien contrata justo ahora o entra antes, o ya no está.
    perform 1 from public.tenants t where t.id = v_row.tenant_id for update;
    perform 1 from public.tenant_members m
    where m.tenant_id = v_row.tenant_id and m.user_id = v_row.user_id
    for update;

    -- Con las filas bloqueadas, la cuenta completa. null no es "menor".
    if not coalesce(private.trial_purge_due(v_row.tenant_id, v_row.user_id) < now(), false) then
      continue;
    end if;

    perform private.purge_member_data(v_row.tenant_id, v_row.user_id);
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (v_row.tenant_id, null, 'member.trial_purged',
            jsonb_build_object('user_id', v_row.user_id));
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
revoke all on function private.purge_expired_trials() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 5. LA TAREA DIARIA (pg_cron, P5-D10)
--    Sin pg_cron (o sin permiso para crearlo) se avisa y se sigue: la
--    función existe y se puede llamar a mano.
-- ---------------------------------------------------------------------
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('purge-expired-trials', '15 3 * * *',
                        'select private.purge_expired_trials()');
exception when others then
  raise warning 'pg_cron no está disponible (%): el borrado de pruebas no queda programado',
    sqlerrm;
end;
$$;

-- ¿Se va a borrar de verdad? Encendido y con la tarea programada.
create function private.trial_purge_active()
returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_scheduled boolean;
begin
  if not coalesce((select s.is_enabled from private.trial_purge_settings s), false) then
    return false;
  end if;
  if to_regclass('cron.job') is null then
    return false;
  end if;
  execute 'select exists (select 1 from cron.job where jobname = $1 and active)'
    into v_scheduled using 'purge-expired-trials';
  return v_scheduled;
end;
$$;
revoke all on function private.trial_purge_active() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 6. RESUMEN DE LA PRUEBA: igual que en la migración 30, con purge_at
--    (la misma cuenta que el borrado) si el borrado está activo; si no, o
--    con el negocio en pausa, null (D-5.4-6, D-5.5-3).
-- ---------------------------------------------------------------------
create or replace function public.get_trial_summary(p_tenant_id uuid)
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
      'purge_at',         case when private.trial_purge_active()
                               then private.trial_purge_due(p_tenant_id, v_user) end,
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


-- ---------------------------------------------------------------------
-- 7. UNIRSE CON CÓDIGO: igual que en la migración 30, salvo que bloquea
--    el negocio antes de leer la pertenencia. Antes, si el borrado de
--    pruebas quitaba la fila mientras se contrataba, respondía
--    'archived'.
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

  -- El negocio se bloquea ANTES de leer la pertenencia: el borrado de
  -- pruebas bloquea la misma fila, así que no puede borrar la suya entre
  -- que se lee y se cambia.
  select t.status into v_tenant_status
  from public.tenants t where t.id = v_tenant for update;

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

  -- El bloqueo de arriba evita además que dos altas se salten el límite.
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
