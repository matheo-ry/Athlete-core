-- =====================================================================
-- Borrar la propia cuenta y descargar los propios datos (PR 4.3b).
-- DECISIONES D-fase4-9, D-fase4-10 y D-fase4-11.
--
-- Usuarios inventados: I es la coach de "Iron"; N, la de "Norte"; Z, la
-- de "Zeta". A es clienta de Iron y de Norte; B, cliente de Iron; F,
-- clienta de Norte y dada de baja en Zeta (Zeta no tiene clientes
-- activos).
-- =====================================================================
begin;
-- Igual que el test 23: en staging hay que asumir postgres y dejar
-- pgTAP disponible tras cualquier "reset role;".
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'coach-zeta@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'client-fran@example.test');

select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.z', '{"sub":"00000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.f', '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select set_config('t.coach_iron', '00000000-0000-4000-8000-0000000000a1', true);
select set_config('t.coach_zeta', '00000000-0000-4000-8000-0000000000a3', true);
select set_config('t.ana',   '00000000-0000-4000-8000-0000000000c1', true);
select set_config('t.bruno', '00000000-0000-4000-8000-0000000000c2', true);
select set_config('t.fran',  '00000000-0000-4000-8000-0000000000c3', true);

-- Todo lo que un cliente puede tener en un negocio (como en el test 23):
-- rutina con día faltado y regla, entreno con una serie, consentimiento
-- de salud, peso, medida y set-up.
create function pg_temp.fill(p_tenant uuid, p_user uuid) returns void language plpgsql as $fn$
declare
  v_ex  uuid;
  v_pr  uuid;
  v_w   uuid := gen_random_uuid();
  v_we  uuid := gen_random_uuid();
begin
  insert into public.exercises (tenant_id, name, measurement)
  values (p_tenant, 'Sentadilla ' || right(p_user::text, 4), 'weight_reps') returning id into v_ex;
  insert into public.programs (tenant_id, name, client_id, starts_on)
  values (p_tenant, 'Rutina de prueba', p_user, current_date) returning id into v_pr;
  insert into public.program_blocks (tenant_id, program_id, position, cycle_days)
  values (p_tenant, v_pr, 1, 7);
  insert into public.program_missed_day_rules (tenant_id, program_id, rule, starts_on)
  values (p_tenant, v_pr, 'lose', current_date);
  insert into public.program_missed_days (tenant_id, program_id, day_number, missed_on)
  values (p_tenant, v_pr, 1, current_date - 1);
  insert into public.workouts (id, tenant_id, client_id, program_id, day_number, performed_on,
                               started_at, last_changed_at)
  values (v_w, p_tenant, p_user, v_pr, 1, current_date, now() - interval '1 hour', now());
  insert into public.workout_exercises (id, tenant_id, workout_id, position, exercise_id, changed_at)
  values (v_we, p_tenant, v_w, 1, v_ex, now());
  insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number,
                                   weight_kg, reps, recorded_at)
  values (gen_random_uuid(), p_tenant, v_w, v_we, 1, 100, 5, now());
  insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
  values (p_tenant, p_user, now(), 'test-1');
  insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
  values (p_tenant, p_user, current_date, 70);
  insert into public.body_measurements (tenant_id, user_id, measured_on, kind, value_cm)
  values (p_tenant, p_user, current_date, 'waist', 80);
  insert into public.client_exercise_setups (tenant_id, client_id, exercise_id, setup)
  values (p_tenant, p_user, v_ex, 'Asiento 2');
end;
$fn$;

-- Cuántas filas de todas las tablas de public mencionan este uuid en
-- cualquier columna (también dentro de un jsonb como audit_log.meta).
-- Recorre las tablas que haya: una tabla nueva entra sola.
create function pg_temp.mentions(p_id uuid) returns int language plpgsql as $fn$
declare
  v_table text;
  v_n     int;
  v_total int := 0;
begin
  for v_table in
    select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
  loop
    execute format('select count(*) from public.%I x where x::text like $1', v_table)
      into v_n using '%' || p_id::text || '%';
    v_total := v_total + v_n;
  end loop;
  return v_total;
end;
$fn$;

-- ----- Los negocios y sus clientes -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.z'), true);
select set_config('t.zeta', public.create_tenant('Zeta', 'test-terms')::text, true);
set local role postgres;
select set_config('t.code_iron',
  (select code from public.tenant_invites where tenant_id = current_setting('t.iron')::uuid and is_active), true);
select set_config('t.code_norte',
  (select code from public.tenant_invites where tenant_id = current_setting('t.norte')::uuid and is_active), true);
select set_config('t.code_zeta',
  (select code from public.tenant_invites where tenant_id = current_setting('t.zeta')::uuid and is_active), true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
select public.join_tenant_with_code(current_setting('t.code_norte'));
select set_config('request.jwt.claims', current_setting('t.b'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
select set_config('request.jwt.claims', current_setting('t.f'), true);
select public.join_tenant_with_code(current_setting('t.code_norte'));
select public.join_tenant_with_code(current_setting('t.code_zeta'));
set local role postgres;

select pg_temp.fill(current_setting('t.iron')::uuid,  current_setting('t.ana')::uuid);
select pg_temp.fill(current_setting('t.norte')::uuid, current_setting('t.ana')::uuid);
select pg_temp.fill(current_setting('t.iron')::uuid,  current_setting('t.bruno')::uuid);
select pg_temp.fill(current_setting('t.norte')::uuid, current_setting('t.fran')::uuid);
select pg_temp.fill(current_setting('t.zeta')::uuid,  current_setting('t.fran')::uuid);

-- Zeta da de baja a F: se queda sin clientes activos.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.z'), true);
select public.archive_client(current_setting('t.zeta')::uuid, current_setting('t.fran')::uuid);
set local role postgres;

select set_config('t.bruno_before', pg_temp.mentions(current_setting('t.bruno')::uuid)::text, true);
select set_config('t.iron_before',  pg_temp.mentions(current_setting('t.iron')::uuid)::text, true);
select set_config('t.norte_before', pg_temp.mentions(current_setting('t.norte')::uuid)::text, true);

-- ----- Criterio 4: export_my_data de A -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select set_config('t.export', public.export_my_data()::text, true);
set local role postgres;

select is((current_setting('t.export')::jsonb ->> 'schema_version')::int, 1,
  'D-fase4-10: el JSON lleva schema_version');
select ok((current_setting('t.export')::jsonb ->> 'generated_at') is not null,
  'D-fase4-10: el JSON lleva generated_at');
select is(jsonb_array_length(current_setting('t.export')::jsonb -> 'workouts'), 2,
  'D-fase4-10: trae los entrenos de A en sus dos negocios');
select is(
  current_setting('t.export')::jsonb #>> '{workouts,0,exercises,0,sets,0,weight_kg}', '100.00',
  'D-fase4-10: los entrenos llevan sus ejercicios y sus series');
select is(jsonb_array_length(current_setting('t.export')::jsonb -> 'body_weights'), 2,
  'D-fase4-10: trae el peso de A');
select ok(
  jsonb_array_length(current_setting('t.export')::jsonb -> 'spaces') = 2
  and jsonb_array_length(current_setting('t.export')::jsonb -> 'programs') = 2
  and jsonb_array_length(current_setting('t.export')::jsonb -> 'missed_days') = 2
  and jsonb_array_length(current_setting('t.export')::jsonb -> 'exercise_setups') = 2
  and jsonb_array_length(current_setting('t.export')::jsonb -> 'body_measurements') = 2
  and jsonb_array_length(current_setting('t.export') ::jsonb #> '{consents,health}') = 2,
  'D-fase4-10: trae espacios, rutinas, días faltados, set-ups, medidas y consentimientos');
select ok(
  position(current_setting('t.bruno') in current_setting('t.export')) = 0
  and position(current_setting('t.fran') in current_setting('t.export')) = 0
  and position(current_setting('t.zeta') in current_setting('t.export')) = 0
  and position(current_setting('t.coach_iron') in current_setting('t.export')) = 0,
  'D-fase4-10: ninguna fila de B, de F, de otro negocio ni de su coach');

-- ----- Criterio 1: la dueña con clientes activos no se borra -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok('select public.delete_my_account()',
  'P0001', 'owner_has_active_clients', 'D-fase4-9: I tiene clientes activos y no puede borrarse');
set local role postgres;
select ok(exists (select 1 from auth.users where id = current_setting('t.coach_iron')::uuid)
          and exists (select 1 from public.tenants where id = current_setting('t.iron')::uuid),
  'D-fase4-9: la cuenta de I y su negocio siguen');
select is(pg_temp.mentions(current_setting('t.iron')::uuid)::text, current_setting('t.iron_before'),
  'D-fase4-9: no se ha borrado nada de Iron');

-- ----- Criterio 2: A borra su cuenta -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select lives_ok('select public.delete_my_account()', 'D-fase4-9: A borra su cuenta');
set local role postgres;
select is(pg_temp.mentions(current_setting('t.ana')::uuid), 0,
  'D-fase4-9: no queda ninguna fila con el uuid de A en public');
select ok(not exists (select 1 from auth.users where id = current_setting('t.ana')::uuid),
  'D-fase4-9: A ya no está en auth.users');
select is(pg_temp.mentions(current_setting('t.bruno')::uuid)::text, current_setting('t.bruno_before'),
  'D-fase4-9: los datos de B siguen todos');
select is(
  (select count(*)::int from public.audit_log
   where action = 'member.account_deleted' and meta = '{}'::jsonb and actor_id is null
     and tenant_id in (current_setting('t.iron')::uuid, current_setting('t.norte')::uuid)),
  2, 'D-fase4-9: member.account_deleted en cada negocio, sin datos personales');

-- ----- Criterio 3: Z, sin clientes activos, borra su cuenta -----
select set_config('t.norte_mid', pg_temp.mentions(current_setting('t.norte')::uuid)::text, true);
select set_config('t.iron_mid',  pg_temp.mentions(current_setting('t.iron')::uuid)::text, true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.z'), true);
select lives_ok('select public.delete_my_account()', 'D-fase4-9: Z, sin clientes activos, borra su cuenta');
set local role postgres;
select is(pg_temp.mentions(current_setting('t.zeta')::uuid) + pg_temp.mentions(current_setting('t.coach_zeta')::uuid), 0,
  'D-fase4-9: Zeta desaparece con todas sus filas y no queda rastro de Z');
select ok(
  pg_temp.mentions(current_setting('t.norte')::uuid)::text = current_setting('t.norte_mid')
  and pg_temp.mentions(current_setting('t.iron')::uuid)::text = current_setting('t.iron_mid')
  and exists (select 1 from auth.users where id = current_setting('t.fran')::uuid)
  and (select count(*) from public.workouts
       where client_id = current_setting('t.fran')::uuid
         and tenant_id = current_setting('t.norte')::uuid) = 1,
  'D-fase4-9: los otros negocios no cambian y F sigue con sus datos en Norte');

-- ----- Criterio 5: sin sesión no se llama a nada -----
set local request.jwt.claims to '{}';
set local role anon;
select throws_ok('select public.delete_my_account()',
  '42501', null, 'D-fase4-11: anon no puede llamar a delete_my_account');
select throws_ok('select public.export_my_data()',
  '42501', null, 'D-fase4-11: anon no puede llamar a export_my_data');
set local role postgres;

select * from finish();
rollback;
