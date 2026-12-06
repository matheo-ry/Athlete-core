-- =====================================================================
-- Migración 32: borrado automático de las pruebas que no contratan
-- (Fase 5, PR 5.5)
--
-- DECISIONES D-ideas-5, D-fase5-12 y D-fase5-14. BORRA DATOS (D-148):
-- OK de P5-D9 por delegación del propietario (2026-12-06), SOLO en local
-- y staging, NUNCA en producción. pg_cron: P5-D10.
--
-- Por eso el borrado NACE APAGADO: esta migración llega también a
-- producción, y allí no debe borrar nada. Cada entorno lo enciende a
-- propósito (D-5.5-1):
--   select private.set_trial_purge(true);
-- En local lo enciende el seed; en staging, el 5.12.
--
-- 1. private.trial_purge_settings: el interruptor (apagado).
-- 2. private.purge_expired_trials(): borra los datos de las pruebas que
--    acabaron hace más de 7 días sin contratar. Apagado, no hace nada.
-- 3. Tarea diaria de pg_cron (03:15 UTC). Sin pg_cron, la migración no
--    falla.
-- 4. get_trial_summary vuelve a dar purge_at, solo si el borrado está
--    encendido y programado: no se promete lo que nadie va a hacer.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. EL INTERRUPTOR (esquema private, no expuesto)
-- ---------------------------------------------------------------------
create table private.trial_purge_settings (
  id          boolean primary key default true check (id),   -- una sola fila
  is_enabled  boolean not null default false,
  updated_at  timestamptz not null default now()
);
insert into private.trial_purge_settings (id) values (true);
alter table private.trial_purge_settings enable row level security;
revoke all on private.trial_purge_settings from public, anon, authenticated;

create function private.set_trial_purge(p_enabled boolean)
returns void
language sql volatile security definer set search_path = '' as $$
  update private.trial_purge_settings set is_enabled = p_enabled, updated_at = now();
$$;
revoke all on function private.set_trial_purge(boolean) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. EL BORRADO
--    Para cada miembro con trial_ends_at + 7 días < ahora:
--    private.purge_member_data (el del 4.3a; no toca trial_usages ni la
--    cuenta) y audit_log 'member.trial_purged' con su uuid y nada más.
--    Los que contrataron ya no tienen trial_ends_at.
--    No se borra si el negocio está suspendido o cancelado: entonces la
--    persona no puede pasar a cliente (D-5.5-2).
--    Devuelve cuántos borró.
-- ---------------------------------------------------------------------
create function private.purge_expired_trials()
returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_row   record;
  v_count integer := 0;
begin
  if not (select s.is_enabled from private.trial_purge_settings s) then
    return 0;
  end if;

  for v_row in
    select m.tenant_id, m.user_id
    from public.tenant_members m
    where m.role = 'client' and m.trial_ends_at < now() - interval '7 days'
    order by m.tenant_id, m.user_id
  loop
    -- Mismo orden de bloqueo que unirse con código (negocio y después la
    -- fila): quien contrata justo ahora o entra antes, o ya no está.
    perform 1 from public.tenants t
    where t.id = v_row.tenant_id and t.status in ('active', 'past_due')
    for update;
    if not found then
      continue;
    end if;

    perform 1 from public.tenant_members m
    where m.tenant_id = v_row.tenant_id and m.user_id = v_row.user_id
      and m.role = 'client' and m.trial_ends_at < now() - interval '7 days'
    for update;
    if not found then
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
-- 3. LA TAREA DIARIA (pg_cron, P5-D10)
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
  if not (select s.is_enabled from private.trial_purge_settings s) then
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
-- 4. RESUMEN DE LA PRUEBA: igual que en la migración 30, con purge_at
--    (fin de la prueba + 7 días) si el borrado está activo; si no, null
--    (D-5.4-6).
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
                               then v_trial_ends + interval '7 days' end,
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
