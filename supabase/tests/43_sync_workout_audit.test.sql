-- =====================================================================
-- Arreglos de la auditoría de flujos antiguos (migración 20261208130000):
-- sync_workout (series que cambian de número, acceso en pausa, ejercicio
-- cambiado, ejercicio del día conservado) y record_missed_days.
-- Mismos usuarios que 16_workouts: A y B son coaches; C y D, clientes de A.
-- =====================================================================
begin;
-- En staging, el usuario temporal de la CLI (cli_login_postgres) es miembro
-- de postgres pero no asume el rol automáticamente ni tiene permisos sobre
-- "extensions" ni "auth". Asumimos postgres y concedemos uso de "extensions"
-- a public para que pgTAP siga disponible tras cualquier "reset role;".
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(18);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'coach-a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'coach-b@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'client-c@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'client-d@example.test');

-- Una plantilla semanal: el lunes, sentadilla con 3 series; el resto, descanso.
create function pg_temp.template(p_exercise uuid) returns jsonb language sql as $fn$
  select jsonb_build_object('name', 'Plantilla A', 'blocks', jsonb_build_array(
    jsonb_build_object('cycle_days', 7, 'laps', null, 'days',
      (select jsonb_agg(jsonb_build_object(
         'day_number', n, 'kind', case when n = 1 then 'training' else 'rest' end,
         'exercises', case when n = 1 then jsonb_build_array(jsonb_build_object(
           'exercise_id', p_exercise, 'rest_seconds', 120, 'sets',
           (select jsonb_agg(jsonb_build_object('reps_min', 8, 'reps_max', 12))
            from generate_series(1, 3)))) else '[]'::jsonb end) order by n)
       from generate_series(1, 7) n))))
$fn$;
-- Una serie de sentadilla, apuntada tantos minutos después de empezar.
create function pg_temp.s(p_id int, p_number int, p_weight numeric, p_minutes int,
                          p_done boolean default true) returns jsonb language sql as $fn$
  select jsonb_build_object('id', '30000000-0000-4000-8000-' || lpad(p_id::text, 12, '0'),
    'set_number', p_number, 'side', 'none', 'weight_kg', p_weight, 'reps', 8,
    'intensity_type', 'rir', 'intensity_value', 2, 'is_done', p_done,
    'recorded_at', current_setting('t.t0')::timestamptz + make_interval(mins => p_minutes))
$fn$;
-- El entreno p_workout del lunes de C, con esas series y lo que se añada.
create function pg_temp.w(p_workout int, p_sets jsonb, p_extra jsonb default '{}')
returns jsonb language sql as $fn$
  select jsonb_build_object(
    'id', '10000000-0000-4000-8000-' || lpad(p_workout::text, 12, '0'),
    'program_id', current_setting('t.p'), 'block_id', current_setting('t.blk'),
    'program_day_id', current_setting('t.day'), 'day_number', 1,
    'performed_on', current_setting('t.today'), 'started_at', current_setting('t.t0'),
    'last_changed_at', coalesce((select max((s ->> 'recorded_at')::timestamptz)
                                 from jsonb_array_elements(p_sets) s), current_setting('t.t0')::timestamptz),
    'device_id', 'phone-a', 'device_since', current_setting('t.t0'),
    'exercises', jsonb_build_array(jsonb_build_object(
      'id', '20000000-0000-4000-8000-' || lpad(p_workout::text, 12, '0'), 'position', 1,
      'exercise_id', current_setting('t.ex'), 'program_day_exercise_id', current_setting('t.pde'),
      'prescribed_sets', '[{"reps_min":8,"reps_max":12}]'::jsonb, 'prescribed_rest_seconds', 120,
      'changed_at', current_setting('t.t0'), 'sets', p_sets))) || p_extra
$fn$;
create function pg_temp.sync(p_payload jsonb) returns void language sql as $fn$
  select public.sync_workout(current_setting('t.ta')::uuid, p_payload)
$fn$;
-- Cuántos entrenos, ejercicios y series ve quien llama.
create function pg_temp.seen() returns int[] language sql as $fn$
  select array[(select count(*)::int from public.workouts),
               (select count(*)::int from public.workout_exercises),
               (select count(*)::int from public.workout_sets)]
$fn$;
create function pg_temp.set1() returns public.workout_sets language sql as $fn$
  select * from public.workout_sets
  where workout_exercise_id = '20000000-0000-4000-8000-000000000001' and set_number = 1
$fn$;
grant execute on all functions in schema pg_temp to authenticated;

select set_config('t.t0', (now() - interval '1 hour')::text, true);
select set_config('t.today', ((now() - interval '1 hour') at time zone 'utc')::date::text, true);
select set_config('t.w1', '10000000-0000-4000-8000-000000000001', true);
select set_config('t.c', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select set_config('t.d', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

-- ----- A y B crean su negocio; C y D se unen a A; C recibe una rutina -----
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
select set_config('t.tb', public.create_tenant('Coach B', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.a'), true);
select set_config('t.ta', public.create_tenant('Coach A', 'test-terms')::text, true);
select set_config('t.ex', (select id from public.exercises where library_key = 'back_squat')::text, true);
select set_config('t.code_a',
  (select code from public.tenant_invites where is_active and tenant_id = current_setting('t.ta')::uuid), true);
select set_config('t.tpl', public.save_program(current_setting('t.ta')::uuid,
  pg_temp.template(current_setting('t.ex')::uuid)) ->> 'id', true);
select set_config('request.jwt.claims', current_setting('t.c'), true);
select public.join_tenant_with_code(current_setting('t.code_a'));
select set_config('request.jwt.claims', current_setting('t.d'), true);
select public.join_tenant_with_code(current_setting('t.code_a'));
select set_config('request.jwt.claims', current_setting('t.a'), true);
select set_config('t.p', public.assign_program(current_setting('t.ta')::uuid, current_setting('t.tpl')::uuid,
  array['00000000-0000-4000-8000-00000000000c'::uuid], current_setting('t.today')::date, 'calendar',
  current_setting('t.today')::date) -> 0 ->> 'program_id', true);
select set_config('t.blk', (select id from public.program_blocks where program_id = current_setting('t.p')::uuid)::text, true);
select set_config('t.day', (select id from public.program_days
  where program_id = current_setting('t.p')::uuid and day_number = 1)::text, true);
select set_config('t.pde', (select id from public.program_day_exercises
  where program_id = current_setting('t.p')::uuid)::text, true);


set local role postgres;
select set_config('t.ex2', (select id::text from public.exercises
  where tenant_id = current_setting('t.ta')::uuid and library_key <> 'back_squat'
    and measurement = 'weight_reps' and not is_unilateral
  order by library_key limit 1), true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c'), true);

-- ===== 1. Una serie que cambia de número conserva su id =====
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(1, 1, 40, 5))));
select lives_ok($$ select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(1, 2, 40, 10)))) $$,
  'una serie que pasa del número 1 al 2 con el mismo id no falla');
select is((select array[count(*)::int, min(set_number)::int] from public.workout_sets), array[1, 2],
  'y queda una sola fila, ahora la serie 2');
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(1, 1, 41, 20), pg_temp.s(2, 2, 42, 21))));
select lives_ok($$ select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(1, 2, 41, 30), pg_temp.s(2, 1, 42, 31)))) $$,
  'dos series pueden intercambiar sus números');
select is((select string_agg(right(id::text, 1) || ':' || set_number, ',' order by id) from public.workout_sets),
  '1:2,2:1', 'cada una con su id y su nuevo número');

-- ===== 6. Si cambia el ejercicio, las series del anterior se quitan =====
select pg_temp.sync(jsonb_set(jsonb_set(jsonb_set(
  pg_temp.w(1, jsonb_build_array(pg_temp.s(3, 1, 20, 40))),
  '{exercises,0,exercise_id}', to_jsonb(current_setting('t.ex2'))),
  '{exercises,0,changed_at}', to_jsonb((current_setting('t.t0')::timestamptz + interval '35 minutes')::text)),
  '{last_changed_at}', to_jsonb((current_setting('t.t0')::timestamptz + interval '41 minutes')::text)));
select is((select string_agg(right(id::text, 1), ',' order by id) from public.workout_sets), '3',
  'al cambiar de ejercicio, las series del anterior que no vienen se quitan');

-- ===== 8. El ejercicio del día se conserva si el envío no lo trae =====
select pg_temp.sync(jsonb_set(jsonb_set(
  pg_temp.w(1, jsonb_build_array(pg_temp.s(3, 1, 21, 50))) #- '{exercises,0,program_day_exercise_id}',
  '{exercises,0,changed_at}', to_jsonb((current_setting('t.t0')::timestamptz + interval '45 minutes')::text)),
  '{exercises,0,exercise_id}', to_jsonb(current_setting('t.ex2'))));
select is((select program_day_exercise_id::text from public.workout_exercises), current_setting('t.pde'),
  'una corrección sin program_day_exercise_id no lo pone a null');

-- ===== 9. Calentamientos quitados: no queda la fila vieja huérfana =====
create function pg_temp.wu(p_id int, p_number int, p_minutes int) returns jsonb language sql as $fn$
  select jsonb_set(pg_temp.s(p_id, p_number, 20, p_minutes), '{is_warmup}', 'true'::jsonb)
         - 'intensity_type' - 'intensity_value'
$fn$;
grant execute on function pg_temp.wu(int, int, int) to authenticated;
-- Suben el calentamiento 1 (id 11) y el 3 (id 13); el cliente quita el 2 y el 3 sube como el 2 con id nuevo (14).
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(3, 1, 21, 52), pg_temp.wu(11, 1, 52), pg_temp.wu(13, 3, 53))));
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(3, 1, 21, 52), pg_temp.wu(11, 1, 52), pg_temp.wu(14, 2, 54))));
select is((select string_agg(right(id::text, 2) || '@' || set_number, ',' order by set_number) from public.workout_sets
           where is_warmup), '11@1,14@2',
  'en la nube quedan exactamente 2 calentamientos: el 13 viejo ya no está');

-- ===== 3. Días faltados =====
set local role postgres;
insert into public.program_missed_days (tenant_id, program_id, block_id, program_day_id, day_number, missed_on)
values (current_setting('t.ta')::uuid, current_setting('t.p')::uuid, current_setting('t.blk')::uuid,
        current_setting('t.day')::uuid, 1, current_setting('t.today')::date);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c'), true);
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(3, 1, 21, 51))));
select is((select count(*)::int from public.program_missed_days), 0,
  'subir un entreno borra el día faltado de esa fecha');
select public.record_missed_days(current_setting('t.ta')::uuid, current_setting('t.p')::uuid,
  jsonb_build_array(jsonb_build_object('program_day_id', current_setting('t.day'),
                                       'missed_on', current_setting('t.today'))),
  (current_setting('t.today')::date + 1));
select is((select count(*)::int from public.program_missed_days), 0,
  'y apuntar como faltada una fecha que ya tiene entreno no hace nada');

-- ===== Un envío viejo no borra lo más nuevo =====
-- (2) Un envío más viejo (solo la serie 3, apuntada hace poco) no quita los calentamientos
-- apuntados después.
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(3, 1, 21, 10))));
select is((select count(*)::int from public.workout_sets where is_warmup), 2,
  'un envío viejo no borra los calentamientos apuntados después');
-- (5) Un ejercicio saltado llega con la lista vacía: sus calentamientos se quedan.
select pg_temp.sync(jsonb_set(jsonb_set(jsonb_set(pg_temp.w(1, '[]'),
  '{exercises,0,exercise_id}', to_jsonb(current_setting('t.ex2'))),
  '{exercises,0,is_skipped}', 'true'::jsonb),
  '{exercises,0,changed_at}', to_jsonb((current_setting('t.t0')::timestamptz + interval '46 minutes')::text)));
select is((select count(*)::int from public.workout_sets where is_warmup), 2,
  'un ejercicio saltado (sets vacío) no borra sus calentamientos');
-- (3) Cambiar de ejercicio no borra lo que otro móvil apuntó después del cambio.
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(6, 2, 30, 70))));
select pg_temp.sync(jsonb_set(jsonb_set(
  pg_temp.w(1, jsonb_build_array(pg_temp.s(5, 1, 25, 61))),
  '{exercises,0,exercise_id}', to_jsonb(current_setting('t.ex'))),
  '{exercises,0,changed_at}', to_jsonb((current_setting('t.t0')::timestamptz + interval '60 minutes')::text)));
select is((select string_agg(right(id::text, 1), ',' order by id) from public.workout_sets where not is_warmup),
  '5,6', 'al cambiar de ejercicio se quita lo anterior al cambio (la 3) y se queda lo apuntado después (la 6)');
-- (4) Una serie vieja que se mueve a una posición ocupada por otra más nueva no se pierde.
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(7, 5, 40, 80), pg_temp.s(8, 6, 41, 60))));
select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(8, 5, 42, 65))));
select is((select string_agg(right(id::text, 1) || '@' || set_number, ',' order by id) from public.workout_sets
           where id in ('30000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000008')),
  '7@5,8@6', 'mover una serie a una posición ocupada por otra más nueva no la borra');

-- ===== 2. Acceso en pausa =====
set local role postgres;
update public.tenants set status = 'suspended' where id = current_setting('t.ta')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c'), true);
select throws_ok($$ select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(3, 1, 22, 55)))) $$,
  'P0001', 'access_paused', 'con el negocio suspendido, sube access_paused (la app lo deja pendiente)');
set local role postgres;
select throws_ok($$ select public.discard_workout(current_setting('t.ta')::uuid, current_setting('t.w1')::uuid) $$,
  'P0001', 'access_paused', 'con el negocio suspendido, descartar también da access_paused (migración 20261208140000)');
select is((select count(*)::int from public.workout_sets where weight_kg = 22), 0,
  'y no se acepta nada mientras dura la pausa');
set local role postgres;
update public.tenants set status = 'active' where id = current_setting('t.ta')::uuid;
update public.tenant_members set status = 'archived'
where tenant_id = current_setting('t.ta')::uuid and user_id = '00000000-0000-4000-8000-00000000000c';
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c'), true);
select throws_ok($$ select pg_temp.sync(pg_temp.w(1, jsonb_build_array(pg_temp.s(3, 1, 22, 56)))) $$,
  'P0001', 'not_allowed', 'un cliente dado de baja sigue recibiendo not_allowed');
select throws_ok($$ select public.discard_workout(current_setting('t.ta')::uuid, current_setting('t.w1')::uuid) $$,
  'P0001', 'not_allowed', 'y al descartar también');

select * from finish();
rollback;
