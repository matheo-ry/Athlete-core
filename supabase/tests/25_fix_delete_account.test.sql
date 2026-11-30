-- =====================================================================
-- Arreglos de seguridad al borrar la cuenta (rama
-- fix/seguridad-borrar-cuenta, migración 20261130100000).
--
-- Usuarios inventados: I es la coach de "Iron"; N, la de "Norte". A y B
-- son clientes de Iron. A ha dado su consentimiento de salud en Iron.
-- =====================================================================
begin;
-- Igual que los tests 23 y 24: en staging hay que asumir postgres y
-- dejar pgTAP disponible tras cualquier "reset role;".
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test');

select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.ana', '00000000-0000-4000-8000-0000000000c1', true);

-- ----- Negocios y clientes -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
set local role postgres;
select set_config('t.code_iron',
  (select code from public.tenant_invites where tenant_id = current_setting('t.iron')::uuid and is_active), true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
-- Un código equivocado: deja una fila de límite de intentos con su usuario.
select public.join_tenant_with_code('ZZZZ-ZZZZ');
select public.join_tenant_with_code(current_setting('t.code_iron'));
select set_config('request.jwt.claims', current_setting('t.b'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
set local role postgres;

-- Consentimiento de A y un entreno con nota, una serie efectiva y una de
-- calentamiento con el mismo número (la efectiva se guarda primero).
create function pg_temp.fill(p_tenant uuid, p_user uuid) returns void language plpgsql as $fn$
declare
  v_ex  uuid;
  v_pr  uuid;
  v_w   uuid := gen_random_uuid();
  v_we  uuid := gen_random_uuid();
begin
  insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
  values (p_tenant, p_user, now(), 'test-1');
  insert into public.exercises (tenant_id, name, measurement)
  values (p_tenant, 'Sentadilla de prueba', 'weight_reps') returning id into v_ex;
  insert into public.programs (tenant_id, name, client_id, starts_on)
  values (p_tenant, 'Rutina de prueba', p_user, current_date) returning id into v_pr;
  insert into public.workouts (id, tenant_id, client_id, program_id, day_number, performed_on,
                               started_at, last_changed_at, note)
  values (v_w, p_tenant, p_user, v_pr, 1, current_date, now() - interval '1 hour', now(),
          'Nota inventada');
  insert into public.workout_exercises (id, tenant_id, workout_id, position, exercise_id, changed_at)
  values (v_we, p_tenant, v_w, 1, v_ex, now());
  insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number,
                                   weight_kg, reps, recorded_at)
  values (gen_random_uuid(), p_tenant, v_w, v_we, 1, 100, 5, now());
  insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number,
                                   weight_kg, reps, is_warmup, recorded_at)
  values (gen_random_uuid(), p_tenant, v_w, v_we, 1, 40, 10, true, now());
end;
$fn$;
-- Sin sesión, como el servidor: los datos de prueba no se escriben "como B".
set local request.jwt.claims to '{}';
select pg_temp.fill(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid);

-- ----- has_health_consent: solo para quien puede saberlo -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.b'), true);
select is(public.has_health_consent(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid),
  false, 'B, cliente del mismo negocio, no puede saber si A dio su consentimiento');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select is(public.has_health_consent(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid),
  false, 'N, coach de otro negocio, no puede saber si A dio su consentimiento');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is(public.has_health_consent(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid),
  true, 'A sabe si dio su consentimiento');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(public.has_health_consent(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid),
  true, 'I, su coach, sabe si A dio su consentimiento');
select ok(exists (select 1 from public.workouts where note = 'Nota inventada'),
  'I, su coach, sigue leyendo la nota del entreno de A');

-- ----- export_my_data: nota, calentamiento y orden de las series -----
select set_config('request.jwt.claims', current_setting('t.a'), true);
select set_config('t.export', public.export_my_data()::text, true);
set local role postgres;
select is(current_setting('t.export')::jsonb #>> '{workouts,0,note}', 'Nota inventada',
  'la exportación trae workouts.note');
select is(jsonb_array_length(current_setting('t.export')::jsonb #> '{workouts,0,exercises,0,sets}'), 2,
  'la exportación trae la serie efectiva y la de calentamiento');
select is(current_setting('t.export')::jsonb #>> '{workouts,0,exercises,0,sets,0,is_warmup}', 'true',
  'el calentamiento sale primero');
select is(current_setting('t.export')::jsonb #>> '{workouts,0,exercises,0,sets,1,is_warmup}', 'false',
  'la serie efectiva con el mismo número sale después');

-- ----- delete_my_account bloquea sus negocios antes de comprobar -----
-- La carrera con join_tenant_with_code necesita dos sesiones; aquí se
-- comprueba que el bloqueo está, antes de la comprobación de clientes.
select ok(
  pg_get_functiondef('public.delete_my_account()'::regprocedure)
    ~ 'from public\.tenants t\s+where[^;]*for update;[\s\S]*owner_has_active_clients',
  'delete_my_account bloquea sus filas de tenants antes de comprobar los clientes activos');

-- ----- delete_my_account borra sus filas de límite de intentos -----
select is((select count(*)::int from private.rate_limit_hits
           where key = 'user:' || current_setting('t.ana')),
  1, 'el código equivocado de A dejó una fila de límite de intentos');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.delete_my_account();
set local role postgres;
select is((select count(*)::int from private.rate_limit_hits
           where key like '%' || current_setting('t.ana') || '%'),
  0, 'al borrar la cuenta de A no queda ninguna fila suya de límite de intentos');

-- ----- Sin sesión no se llama -----
set local request.jwt.claims to '{}';
set local role anon;
select throws_ok(
  format('select public.has_health_consent(%L, %L)', current_setting('t.iron'), current_setting('t.ana')),
  '42501', null, 'anon no puede llamar a has_health_consent');
set local role postgres;

select * from finish();
rollback;
