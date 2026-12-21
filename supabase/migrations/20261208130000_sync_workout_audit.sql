-- =====================================================================
-- Arreglos de la auditoría de flujos antiguos: subir entrenos (sync_workout)
-- y días faltados (record_missed_days).
--
-- 1. Una serie que cambia de número conservaba su id y chocaba con la clave
--    primaria: ahora la fila vieja se quita antes (todas a la vez, para poder
--    intercambiar números).
-- 2. Acceso EN PAUSA: un cliente de alta cuyo acceso está parado recibe
--    `access_paused` y no `not_allowed`; la app deja el entreno pendiente y no
--    lo pierde. Nada se acepta mientras dura la pausa (ningún permiso se relaja).
-- 3. `record_missed_days` ignora fechas con un entreno de ese cliente en esa
--    rutina, y `sync_workout` borra el día faltado de la fecha del entreno.
-- 6. Si cambia el ejercicio de un `workout_exercise`, se quitan las series del
--    anterior que no vienen en el envío.
-- 9. Los calentamientos que ya no vienen (solo los apuntados hasta la última serie del envío) en el envío se quitan (si se borra
--    uno y los demás cambian de número, estrenan id y dejarían una fila huérfana).
-- 8. `program_day_exercise_id` conserva lo que había si el envío no lo trae.
--
-- Las dos funciones se redefinen desde su última versión
-- (20261125100000_warmup_sets y 20261117100000_missed_days).
-- =====================================================================

create or replace function public.sync_workout(p_tenant uuid, p_workout jsonb)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id         uuid        := (p_workout ->> 'id')::uuid;
  v_started    timestamptz := (p_workout ->> 'started_at')::timestamptz;
  v_changed    timestamptz := (p_workout ->> 'last_changed_at')::timestamptz;
  v_closed     timestamptz := (p_workout ->> 'closed_at')::timestamptz;
  v_since      timestamptz := (p_workout ->> 'device_since')::timestamptz;
  v_performed  date        := (p_workout ->> 'performed_on')::date;
  v_note       text        := nullif(btrim(p_workout ->> 'note'), '');
  v_items      jsonb       := coalesce(p_workout -> 'exercises', '[]'::jsonb);
  -- Un día de margen por si el reloj del móvil va adelantado.
  v_limit      timestamptz := now() + interval '1 day';
  v_stored     public.workouts;
  v_new        public.workouts;
  v_program    uuid;
  v_changes      int := 0;
  v_note_changed boolean := false;
  v_rows         int;
  v_item       jsonb;
  v_item_id    uuid;
  v_exercise   public.exercises;
  v_set        jsonb;
  v_side       text;
  v_is_warmup  boolean;
  v_set_id     uuid;
  v_old_exercise uuid;
  v_set_ids    uuid[];
begin
  if not public.is_member(p_tenant, array['client']) then
    -- Acceso EN PAUSA (negocio suspendido, prueba terminada o bloqueo por impago):
    -- sigue siendo cliente de alta, así que el entreno no se acepta pero tampoco se
    -- pierde: la app lo deja pendiente hasta que se levante la pausa. Un cliente dado
    -- de baja (o que nunca lo fue) sigue recibiendo `not_allowed`.
    if exists (select 1 from public.tenant_members m
               where m.tenant_id = p_tenant and m.user_id = auth.uid()
                 and m.role = 'client' and m.status = 'active') then
      raise exception 'access_paused';
    end if;
    raise exception 'not_allowed';
  end if;
  if v_id is null or v_started is null or v_changed is null or v_performed is null
     or greatest(v_started, v_changed, v_closed, v_since) > v_limit
     or v_performed not between (v_started at time zone 'utc')::date - 1
                            and (now() at time zone 'utc')::date + 1
     or jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) > 30 then
    raise exception 'invalid_workout';
  end if;

  select * into v_stored from public.workouts where id = v_id for update;
  if found and (v_stored.tenant_id <> p_tenant or v_stored.client_id <> auth.uid()) then
    raise exception 'not_allowed';
  end if;

  if v_stored.id is null then
    v_program := (p_workout ->> 'program_id')::uuid;
    if not exists (select 1 from public.programs
                   where id = v_program and tenant_id = p_tenant and client_id = auth.uid()) then
      raise exception 'program_not_found';
    end if;
    v_new.block_id := (select id from public.program_blocks
                       where id = (p_workout ->> 'block_id')::uuid and program_id = v_program);
    v_new.program_day_id := (select id from public.program_days
                             where id = (p_workout ->> 'program_day_id')::uuid
                               and program_id = v_program and block_id = v_new.block_id);
    insert into public.workouts
      (id, tenant_id, client_id, program_id, block_id, program_day_id, day_number, performed_on,
       started_at, last_changed_at, closed_at, close_reason, open_device_id, device_since, note)
    values (v_id, p_tenant, auth.uid(), v_program, v_new.block_id, v_new.program_day_id,
            (p_workout ->> 'day_number')::int, v_performed, v_started, v_changed, v_closed,
            p_workout ->> 'close_reason',
            case when v_closed is null then nullif(p_workout ->> 'device_id', '') end,
            case when v_closed is null then v_since end,
            v_note);
    v_changes := 1;
  else
    v_program := v_stored.program_id;
    v_new := v_stored;
    v_new.started_at := least(v_stored.started_at, v_started);
    if v_changed > v_stored.last_changed_at then
      v_new.performed_on := v_performed;
      v_new.last_changed_at := v_changed;
      if p_workout ? 'note' then
        v_new.note := v_note;
      end if;
    end if;
    if v_since > coalesce(v_stored.device_since, '-infinity') then
      v_new.open_device_id := nullif(p_workout ->> 'device_id', '');
      v_new.device_since := v_since;
    end if;
    if v_stored.closed_at is null and v_closed is not null then
      v_new.closed_at := v_closed;
      v_new.close_reason := p_workout ->> 'close_reason';
    end if;
    if v_new.closed_at is not null then
      v_new.open_device_id := null;
      v_new.device_since := null;
    end if;
    if (v_new.started_at, v_new.performed_on, v_new.last_changed_at, v_new.closed_at,
        v_new.close_reason, v_new.open_device_id, v_new.device_since, v_new.note)
       is distinct from
       (v_stored.started_at, v_stored.performed_on, v_stored.last_changed_at, v_stored.closed_at,
        v_stored.close_reason, v_stored.open_device_id, v_stored.device_since, v_stored.note) then
      v_note_changed := v_new.note is distinct from v_stored.note;
      update public.workouts
      set started_at = v_new.started_at, performed_on = v_new.performed_on,
          last_changed_at = v_new.last_changed_at, closed_at = v_new.closed_at,
          close_reason = v_new.close_reason, open_device_id = v_new.open_device_id,
          device_since = v_new.device_since, note = v_new.note
      where id = v_id;
      if v_stored.closed_at is null
         or (v_new.started_at, v_new.performed_on, v_new.closed_at, v_new.close_reason, v_new.open_device_id, v_new.device_since)
            is distinct from
            (v_stored.started_at, v_stored.performed_on, v_stored.closed_at, v_stored.close_reason, v_stored.open_device_id, v_stored.device_since) then
        v_changes := 1;
      end if;
    end if;
  end if;

  for v_item in select value from jsonb_array_elements(v_items) loop
    v_item_id := (v_item ->> 'id')::uuid;
    select * into v_exercise from public.exercises
    where id = (v_item ->> 'exercise_id')::uuid and tenant_id = p_tenant;
    if not found then
      raise exception 'exercise_not_found';
    end if;
    if (v_item ->> 'changed_at')::timestamptz > v_limit then
      raise exception 'invalid_workout';
    end if;

    select exercise_id into v_old_exercise from public.workout_exercises
    where id = v_item_id and workout_id = v_id;

    insert into public.workout_exercises as we
      (id, tenant_id, workout_id, position, exercise_id, program_day_exercise_id, superset_group,
       prescribed_sets, prescribed_rest_seconds, coach_note, is_skipped, replaces_exercise_id,
       day_note, changed_at)
    values (
      v_item_id, p_tenant, v_id, (v_item ->> 'position')::int, v_exercise.id,
      (select id from public.program_day_exercises
       where id = (v_item ->> 'program_day_exercise_id')::uuid and program_id = v_program),
      (v_item ->> 'superset_group')::int,
      coalesce(v_item -> 'prescribed_sets', '[]'::jsonb),
      (v_item ->> 'prescribed_rest_seconds')::int,
      nullif(btrim(v_item ->> 'coach_note'), ''),
      coalesce((v_item ->> 'is_skipped')::boolean, false),
      (v_item ->> 'replaces_exercise_id')::uuid,
      nullif(btrim(v_item ->> 'day_note'), ''),
      (v_item ->> 'changed_at')::timestamptz)
    on conflict (id) do update
    set position = excluded.position, exercise_id = excluded.exercise_id,
        -- Una corrección que no trae el ejercicio del día no lo borra (auditoría).
        program_day_exercise_id = coalesce(excluded.program_day_exercise_id,
                                           we.program_day_exercise_id),
        superset_group = excluded.superset_group, prescribed_sets = excluded.prescribed_sets,
        prescribed_rest_seconds = excluded.prescribed_rest_seconds,
        coach_note = excluded.coach_note, is_skipped = excluded.is_skipped,
        replaces_exercise_id = excluded.replaces_exercise_id, day_note = excluded.day_note,
        changed_at = excluded.changed_at
    where we.workout_id = excluded.workout_id and we.changed_at < excluded.changed_at;
    get diagnostics v_rows = row_count;
    v_changes := v_changes + v_rows;
    if not exists (select 1 from public.workout_exercises where id = v_item_id and workout_id = v_id) then
      raise exception 'invalid_reference';
    end if;

    -- Si el ejercicio cambió, las series del anterior que no vienen en este envío se
    -- quitan: no pueden quedar colgando del ejercicio nuevo (auditoría).
    v_set_ids := array(select (s ->> 'id')::uuid
                       from jsonb_array_elements(coalesce(v_item -> 'sets', '[]'::jsonb)) s);
    if v_rows = 1 and v_old_exercise is not null and v_old_exercise <> v_exercise.id then
      -- Solo lo apuntado ANTES del cambio: lo que otro móvil apuntó después se queda.
      delete from public.workout_sets
      where workout_exercise_id = v_item_id and not (id = any (v_set_ids))
        and recorded_at < (v_item ->> 'changed_at')::timestamptz;
      get diagnostics v_rows = row_count;
      v_changes := v_changes + v_rows;
    end if;

    -- Los calentamientos que ya no vienen en el envío se quitan: si el cliente borra uno y
    -- los siguientes cambian de número, estrenan id y la fila vieja quedaría huérfana (el
    -- coach vería un calentamiento de más). Lo quitado nunca llegó a subirse y lo
    -- desmarcado se sigue enviando. Solo si el envío trae series y el ejercicio no viene
    -- saltado (un saltado llega con la lista vacía), y solo lo apuntado hasta la última
    -- serie del envío: un envío viejo (otro móvil, o una petición lenta) no borra lo
    -- apuntado después.
    if cardinality(v_set_ids) > 0 and not coalesce((v_item ->> 'is_skipped')::boolean, false) then
      delete from public.workout_sets
      where workout_exercise_id = v_item_id and is_warmup and not (id = any (v_set_ids))
        and recorded_at <= (select max((s ->> 'recorded_at')::timestamptz)
                            from jsonb_array_elements(v_item -> 'sets') s);
      get diagnostics v_rows = row_count;
      v_changes := v_changes + v_rows;
    end if;

    -- Una serie que cambia de número (o de lado o de calentamiento) conserva su id: la
    -- fila vieja se quita antes, o la clave primaria chocaría con la nueva posición.
    -- Se hace para todas a la vez para que dos series puedan intercambiar sus números.
    delete from public.workout_sets ws
    using jsonb_array_elements(coalesce(v_item -> 'sets', '[]'::jsonb)) s
    where ws.id = (s.value ->> 'id')::uuid and ws.workout_id = v_id
      and ws.recorded_at < (s.value ->> 'recorded_at')::timestamptz
      and (ws.workout_exercise_id, ws.is_warmup, ws.set_number, ws.side)
          is distinct from
          (v_item_id, coalesce((s.value ->> 'is_warmup')::boolean, false),
           (s.value ->> 'set_number')::int, coalesce(s.value ->> 'side', 'none'))
      -- Si la posición nueva la ocupa otra serie igual de nueva o más, no se borra: el
      -- upsert no la sustituiría y se perdería.
      and not exists (
        select 1 from public.workout_sets o
        where o.workout_exercise_id = v_item_id and o.id <> ws.id
          and (o.is_warmup, o.set_number, o.side)
              = (coalesce((s.value ->> 'is_warmup')::boolean, false),
                 (s.value ->> 'set_number')::int, coalesce(s.value ->> 'side', 'none'))
          and o.recorded_at >= (s.value ->> 'recorded_at')::timestamptz);
    get diagnostics v_rows = row_count;
    v_changes := v_changes + v_rows;

    for v_set in select value from jsonb_array_elements(coalesce(v_item -> 'sets', '[]'::jsonb)) loop
      v_side := coalesce(v_set ->> 'side', 'none');
      v_is_warmup := coalesce((v_set ->> 'is_warmup')::boolean, false);
      -- El calentamiento no va por lado (D-ideas-2); las efectivas sí en unilaterales (D-121).
      if v_is_warmup then
        if v_side <> 'none' then
          raise exception 'invalid_side';
        end if;
      else
        if (v_side = 'none') = v_exercise.is_unilateral then
          raise exception 'invalid_side';
        end if;
      end if;
      -- Lo apuntado tiene que casar con la forma de medir (D-072).
      if (v_exercise.measurement in ('weight_reps','bodyweight_reps')
            and num_nonnulls(v_set ->> 'duration_seconds', v_set ->> 'distance_meters') > 0)
         or (v_exercise.measurement = 'time'
            and num_nonnulls(v_set ->> 'reps', v_set ->> 'distance_meters') > 0)
         or (v_exercise.measurement = 'distance'
            and num_nonnulls(v_set ->> 'reps', v_set ->> 'duration_seconds') > 0) then
        raise exception 'invalid_set_value';
      end if;
      if (v_set ->> 'recorded_at')::timestamptz > v_limit then
        raise exception 'invalid_workout';
      end if;

      -- Si su id sigue en otra posición (el envío es más viejo que lo guardado), se salta.
      v_set_id := (v_set ->> 'id')::uuid;
      if exists (select 1 from public.workout_sets
                 where id = v_set_id
                   and (workout_exercise_id, is_warmup, set_number, side)
                       is distinct from
                       (v_item_id, v_is_warmup, (v_set ->> 'set_number')::int, v_side)) then
        continue;
      end if;

      insert into public.workout_sets as ws
        (id, tenant_id, workout_id, workout_exercise_id, set_number, side, weight_kg, reps,
         duration_seconds, distance_meters, intensity_type, intensity_value, is_extra, is_warmup,
         is_done, recorded_at)
      values (
        (v_set ->> 'id')::uuid, p_tenant, v_id, v_item_id, (v_set ->> 'set_number')::int, v_side,
        (v_set ->> 'weight_kg')::numeric, (v_set ->> 'reps')::int,
        (v_set ->> 'duration_seconds')::int, (v_set ->> 'distance_meters')::int,
        v_set ->> 'intensity_type', (v_set ->> 'intensity_value')::numeric,
        coalesce((v_set ->> 'is_extra')::boolean, false),
        v_is_warmup,
        coalesce((v_set ->> 'is_done')::boolean, true),
        (v_set ->> 'recorded_at')::timestamptz)
      -- La serie es (ejercicio, is_warmup, número, lado) (D-124, D-ideas-2).
      on conflict (workout_exercise_id, is_warmup, set_number, side) do update
      set weight_kg = excluded.weight_kg, reps = excluded.reps,
          duration_seconds = excluded.duration_seconds, distance_meters = excluded.distance_meters,
          intensity_type = excluded.intensity_type, intensity_value = excluded.intensity_value,
          is_extra = excluded.is_extra, is_done = excluded.is_done, recorded_at = excluded.recorded_at
      where ws.recorded_at < excluded.recorded_at;
      get diagnostics v_rows = row_count;
      v_changes := v_changes + v_rows;
    end loop;
  end loop;

  -- Un día con entreno ya no está faltado: los faltados falsos salen cuando la app aún
  -- no tenía subido el entreno (auditoría).
  delete from public.program_missed_days
  where program_id = v_program and missed_on = coalesce(v_new.performed_on, v_performed);

  -- Corregir un entreno ya cerrado (D-124): hasta 7 días; cambiar solo la nota
  -- respeta el límite de 7 días pero no lo marca como "Editado" (D-ideas-10).
  if v_stored.closed_at is not null and (v_changes > 0 or v_note_changed) then
    if v_stored.closed_at < now() - interval '7 days' then
      raise exception 'workout_locked';
    end if;
    if v_changes > 0 then
      update public.workouts set edited_at = now() where id = v_id;
    end if;
  end if;
end;
$$;
revoke all on function public.sync_workout(uuid, jsonb) from public, anon;
grant execute on function public.sync_workout(uuid, jsonb) to authenticated;


create or replace function public.record_missed_days(p_tenant uuid, p_program uuid, p_days jsonb, p_today date)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_program public.programs;
  v_day     public.program_days;
  v_item    jsonb;
  v_date    date;
begin
  if not public.is_member(p_tenant, array['client']) then
    raise exception 'not_allowed';
  end if;
  select * into v_program from public.programs
  where id = p_program and tenant_id = p_tenant and client_id = auth.uid();
  if not found then
    raise exception 'program_not_found';
  end if;
  perform private.assert_program_start(p_today, v_program.mode, p_today);
  if v_program.mode <> 'calendar' then
    raise exception 'invalid_mode';
  end if;
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) > 100 then
    raise exception 'invalid_days';
  end if;

  for v_item in select value from jsonb_array_elements(p_days) loop
    v_date := (v_item ->> 'missed_on')::date;
    if v_date is null or v_date < v_program.starts_on or v_date >= p_today then
      raise exception 'invalid_date';
    end if;
    select * into v_day from public.program_days
    where id = (v_item ->> 'program_day_id')::uuid and program_id = p_program and kind = 'training';
    if not found then
      raise exception 'invalid_reference';
    end if;
    -- Ese día ya tiene un entreno suyo en esta rutina: no faltó.
    if exists (select 1 from public.workouts
               where tenant_id = p_tenant and client_id = auth.uid()
                 and program_id = p_program and performed_on = v_date) then
      continue;
    end if;
    insert into public.program_missed_days
      (tenant_id, program_id, block_id, program_day_id, day_number, missed_on)
    values (p_tenant, p_program, v_day.block_id, v_day.id, v_day.day_number, v_date)
    on conflict (program_id, missed_on) do nothing;
  end loop;
end;
$$;
revoke all on function public.record_missed_days(uuid, uuid, jsonb, date) from public, anon;
grant execute on function public.record_missed_days(uuid, uuid, jsonb, date) to authenticated;
