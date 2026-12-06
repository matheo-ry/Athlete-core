-- =====================================================================
-- Códigos de prueba y clientes en prueba (PR 5.4, migración
-- 20261130140000).
--
-- Usuarios inventados: I es la coach de "Iron" (plan free, 3 plazas) y
-- S su staff; N, la coach de "Norte". C1, C2 y C3 son clientes normales.
-- A (Ana) y B (Bruno) entran en Iron con el código de prueba. U es una
-- usuaria nueva.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(55);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', 'staff-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000d1', 'client-1@example.test'),
  ('00000000-0000-4000-8000-0000000000d2', 'client-2@example.test'),
  ('00000000-0000-4000-8000-0000000000d3', 'client-3@example.test'),
  ('00000000-0000-4000-8000-0000000000c9', 'new-user@example.test');

select set_config('t.i',  '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n',  '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.s',  '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select set_config('t.a',  '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b',  '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.c1', '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select set_config('t.c2', '{"sub":"00000000-0000-4000-8000-0000000000d2","role":"authenticated"}', true);
select set_config('t.c3', '{"sub":"00000000-0000-4000-8000-0000000000d3","role":"authenticated"}', true);
select set_config('t.u',  '{"sub":"00000000-0000-4000-8000-0000000000c9","role":"authenticated"}', true);
select set_config('t.ana',   '00000000-0000-4000-8000-0000000000c1', true);
select set_config('t.bruno', '00000000-0000-4000-8000-0000000000c2', true);

-- Un entreno inventado (una serie de calentamiento y una efectiva) y,
-- con consentimiento, un peso corporal. Devuelve el id del entreno.
create function pg_temp.fill(p_tenant uuid, p_user uuid) returns uuid language plpgsql as $fn$
declare
  v_ex uuid;
  v_pr uuid;
  v_w  uuid := gen_random_uuid();
  v_we uuid := gen_random_uuid();
begin
  insert into public.exercises (tenant_id, name, measurement)
  values (p_tenant, 'Sentadilla de prueba ' || left(p_user::text, 4) || right(p_user::text, 4), 'weight_reps')
  returning id into v_ex;
  insert into public.programs (tenant_id, name, client_id, starts_on)
  values (p_tenant, 'Rutina de prueba', p_user, current_date) returning id into v_pr;
  insert into public.workouts (id, tenant_id, client_id, program_id, day_number, performed_on,
                               started_at, last_changed_at)
  values (v_w, p_tenant, p_user, v_pr, 1, current_date, now() - interval '1 hour', now());
  insert into public.workout_exercises (id, tenant_id, workout_id, position, exercise_id, changed_at)
  values (v_we, p_tenant, v_w, 1, v_ex, now());
  insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number,
                                   weight_kg, reps, recorded_at)
  values (gen_random_uuid(), p_tenant, v_w, v_we, 1, 100, 5, now());
  insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number,
                                   weight_kg, reps, is_warmup, recorded_at)
  values (gen_random_uuid(), p_tenant, v_w, v_we, 1, 40, 10, true, now());
  insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
  values (p_tenant, p_user, now(), 'test-1');
  insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
  values (p_tenant, p_user, current_date, 70);
  return v_w;
end;
$fn$;

-- El borrado automático (5.5) apagado, como en producción: así purge_at es
-- null. El caso encendido lo prueba el test 29.
select private.set_trial_purge(false);

-- ----- Negocios: Iron (free, 3 plazas) con C1 y C2; S es su staff -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
select set_config('t.trial_norte', public.create_trial_invite(current_setting('t.norte')::uuid, 10), true);
set local role postgres;
select set_config('t.code_iron',
  (select code from public.tenant_invites
   where tenant_id = current_setting('t.iron')::uuid and is_active and trial_days is null), true);
-- Todavía no hay alta de staff en la app: se crea a mano.
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000b1', 'staff');

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c1'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
select set_config('request.jwt.claims', current_setting('t.c2'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));

-- ----- 6. El código de prueba: de 7 a 10 días y solo el dueño -----
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  $$ select public.create_trial_invite(current_setting('t.iron')::uuid, 6) $$,
  'P0001', 'invalid_trial_days', 'un código de prueba de 6 días falla');
select throws_ok(
  $$ select public.create_trial_invite(current_setting('t.iron')::uuid, 11) $$,
  'P0001', 'invalid_trial_days', 'un código de prueba de 11 días falla');
select set_config('t.trial_iron', public.create_trial_invite(current_setting('t.iron')::uuid, 7), true);
select is(
  (select trial_days::int from public.tenant_invites where code = current_setting('t.trial_iron')),
  7, 'la dueña crea un código de prueba de 7 días');
select set_config('t.code_iron', public.regenerate_invite_code(current_setting('t.iron')::uuid), true);
select ok(
  (select is_active from public.tenant_invites where code = current_setting('t.trial_iron')),
  'regenerar el código normal no desactiva el de prueba');
select is(
  (select count(*)::int from public.tenant_invites
   where tenant_id = current_setting('t.iron')::uuid and is_active),
  2, 'Iron tiene dos códigos activos: el normal y el de prueba');
select set_config('request.jwt.claims', current_setting('t.s'), true);
select throws_ok(
  $$ select public.create_trial_invite(current_setting('t.iron')::uuid, 7) $$,
  'P0001', 'not_allowed', 'S (staff) no puede crear un código de prueba');
set local role postgres;
select throws_ok(
  $$ insert into public.tenant_invites (code, tenant_id, trial_days)
     values ('TRIAL11X', current_setting('t.iron')::uuid, 11) $$,
  '23514', null, 'la base de datos tampoco acepta 11 días');
set local role anon;
select throws_ok(
  $$ select public.create_trial_invite(current_setting('t.iron')::uuid, 7) $$,
  '42501', null, 'anon no puede crear códigos de prueba');
select throws_ok(
  $$ select public.get_trial_summary(current_setting('t.iron')::uuid) $$,
  '42501', null, 'anon no puede pedir un resumen de prueba');

-- ----- 1. La prueba entra sin gastar plaza -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.u'), true);
select is(public.preview_invite(current_setting('t.trial_iron')) ->> 'trial_days', '7',
  'la vista previa del código de prueba dice sus días');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is(public.join_tenant_with_code(current_setting('t.trial_iron')) ->> 'status', 'joined',
  'A entra con el código de prueba');
select is(public.join_tenant_with_code(current_setting('t.trial_iron')) ->> 'status', 'already_member',
  'durante la prueba, el código de prueba otra vez dice already_member');
select ok(
  (select trial_ends_at between now() + interval '7 days' - interval '1 minute'
                            and now() + interval '7 days'
   from public.my_spaces() where tenant_id = current_setting('t.iron')::uuid),
  'my_spaces le dice a A cuándo acaba su prueba (ahora + 7 días)');
select throws_ok(
  $$ select public.create_trial_invite(current_setting('t.iron')::uuid, 7) $$,
  'P0001', 'not_allowed', 'A (clienta en prueba de Iron) no puede crear un código de prueba');
select throws_ok(
  $$ select public.get_trial_summary(current_setting('t.norte')::uuid) $$,
  'P0001', 'not_allowed', 'A, en prueba en Iron, no puede pedir el resumen de Norte');
select set_config('request.jwt.claims', current_setting('t.b'), true);
select is(public.join_tenant_with_code(current_setting('t.trial_iron')) ->> 'status', 'joined',
  'B también entra en prueba');

-- Iron: C1 y C2 (2 plazas) más A y B en prueba. U entra con el normal:
-- sin el filtro de trial_ends_at, ya serían 4 y daría plan_full.
select set_config('request.jwt.claims', current_setting('t.u'), true);
select is(public.join_tenant_with_code(current_setting('t.code_iron')) ->> 'status', 'joined',
  'con 2 clientes y 2 en prueba, U entra con el código normal (las pruebas no ocupan plaza)');
select set_config('request.jwt.claims', current_setting('t.c3'), true);
select is(public.join_tenant_with_code(current_setting('t.code_iron')) ->> 'status', 'plan_full',
  'con C1, C2 y U, Iron está lleno: C3 no entra con el código normal');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(public.get_billing_overview(current_setting('t.iron')::uuid) -> 'seats',
  '{"used": 3, "max": 3}'::jsonb, 'las plazas usadas no cuentan a A ni a B');

-- Reactivar: con C1 de baja quedan C2, U y las dos pruebas. Sin el filtro
-- serían 4 y reactivar fallaría con plan_limit_reached.
select public.archive_client(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000d1');
select lives_ok(
  $$ select public.reactivate_client(current_setting('t.iron')::uuid,
                                     '00000000-0000-4000-8000-0000000000d1') $$,
  'con 2 clientes y 2 en prueba, la dueña puede reactivar a C1');
select is(public.get_billing_overview(current_setting('t.iron')::uuid) -> 'seats',
  '{"used": 3, "max": 3}'::jsonb, 'y vuelve a estar lleno');

set local role postgres;
select set_config('t.w_ana',   pg_temp.fill(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid)::text, true);
select set_config('t.w_bruno', pg_temp.fill(current_setting('t.iron')::uuid, current_setting('t.bruno')::uuid)::text, true);

-- ----- trial_usages: cada uno lo suyo; el coach, lo de su negocio -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.trial_usages), 2, 'I ve las dos pruebas de Iron');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select is((select count(*)::int from public.trial_usages), 0, 'N no ve las pruebas de Iron');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select user_id from public.trial_usages), current_setting('t.ana')::uuid,
  'A solo ve la suya');
select throws_ok(
  $$ delete from public.trial_usages $$,
  '42501', null, 'A no puede borrar su marca de "ya probó"');

-- ----- "Cómo contactarme" (D-fase5-13) -----
select set_config('request.jwt.claims', current_setting('t.i'), true);
select lives_ok(
  $$ update public.tenants set contact_link = 'https://wa.me/34600000000'
     where id = current_setting('t.iron')::uuid $$,
  'la dueña pone su enlace de contacto');
select throws_ok(
  $$ update public.tenants set contact_link = 'javascript:alert(1)'
     where id = current_setting('t.iron')::uuid $$,
  '23514', null, 'un enlace que no es https://, tel: ni mailto: falla');
select set_config('request.jwt.claims', current_setting('t.a'), true);
update public.tenants set contact_link = 'https://example.test/hack' where id = current_setting('t.iron')::uuid;
select is((select contact_link from public.tenants where id = current_setting('t.iron')::uuid),
  'https://wa.me/34600000000', 'A lee el enlace de su coach y no puede cambiarlo');

-- ----- 4. Prueba caducada: no lee nada; get_trial_summary, sí -----
set local role postgres;
update public.tenant_members set trial_ends_at = now() - interval '1 day'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.ana')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select count(*)::int from public.workouts where tenant_id = current_setting('t.iron')::uuid), 0,
  'con la prueba caducada, A no lee sus entrenos');
select is((select count(*)::int from public.tenants where id = current_setting('t.iron')::uuid), 0,
  'ni el negocio');
select throws_ok(
  $$ insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
     values (current_setting('t.iron')::uuid, current_setting('t.ana')::uuid, current_date - 1, 71) $$,
  '42501', null, 'ni apunta su peso');
select set_config('t.summary', public.get_trial_summary(current_setting('t.iron')::uuid)::text, true);
select is(current_setting('t.summary')::jsonb ->> 'tenant_name', 'Iron',
  'get_trial_summary sí le responde');
select is(current_setting('t.summary')::jsonb ->> 'contact_link', 'https://wa.me/34600000000',
  'con el contacto de su coach');
select is(jsonb_array_length(current_setting('t.summary')::jsonb -> 'workouts'), 1,
  'con su único entreno');
select is(current_setting('t.summary')::jsonb -> 'workouts' -> 0 ->> 'id', current_setting('t.w_ana'),
  'que es el suyo');
select ok(position(current_setting('t.w_bruno') in current_setting('t.summary')) = 0,
  'y nada de B');
select is(jsonb_array_length(current_setting('t.summary')::jsonb -> 'workouts' -> 0 -> 'exercises' -> 0 -> 'sets'), 2,
  'con las series en bruto (calentamiento incluido)');
select is(current_setting('t.summary')::jsonb -> 'body_weights',
  jsonb_build_array(jsonb_build_object('measured_on', current_date, 'weight_kg', 70)),
  'y su peso, porque dio su consentimiento');
select is(current_setting('t.summary')::jsonb -> 'purge_at', 'null'::jsonb,
  'con el borrado apagado, purge_at es null: no se promete fecha de borrado (D-5.4-6)');
select is(public.join_tenant_with_code(current_setting('t.trial_iron')),
  '{"status": "trial_already_used"}'::jsonb, 'con la prueba caducada, el código de prueba no la repite');
select set_config('request.jwt.claims', current_setting('t.u'), true);
select throws_ok(
  $$ select public.get_trial_summary(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'quien no estuvo en prueba en Iron no puede pedir el resumen');

-- ----- 3. Pasar a cliente con el código normal -----
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is(public.join_tenant_with_code(current_setting('t.code_iron')) ->> 'status', 'plan_full',
  'con Iron lleno, A no puede pasar a cliente');
select ok((select trial_ends_at is not null from public.my_spaces()
           where tenant_id = current_setting('t.iron')::uuid),
  'y sigue en prueba');
set local role postgres;
select private.apply_subscription_change('evt_pro', 'test', current_setting('t.iron')::uuid,
  'pro', 'active');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is(public.join_tenant_with_code(current_setting('t.code_iron')),
  jsonb_build_object('status', 'joined', 'tenant_id', current_setting('t.iron')::uuid),
  'con plazas, A pasa a cliente con el código normal');
select ok((select trial_ends_at is null from public.my_spaces()
           where tenant_id = current_setting('t.iron')::uuid),
  'ya no está en prueba');
select is((select id::text from public.workouts where tenant_id = current_setting('t.iron')::uuid),
  current_setting('t.w_ana'), 'y conserva su entreno (el mismo id)');
select throws_ok(
  $$ select public.get_trial_summary(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'ya como cliente, el resumen de la prueba no aplica');

-- ----- 5 y 2. Tras purgarla, la misma cuenta no repite prueba en Iron; en Norte, sí -----
select set_config('request.jwt.claims', current_setting('t.i'), true);
select public.archive_client(current_setting('t.iron')::uuid, current_setting('t.bruno')::uuid);
select public.purge_client_data(current_setting('t.iron')::uuid, current_setting('t.bruno')::uuid);
set local role postgres;
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.bruno')::uuid),
  0, 'la purga borra la pertenencia de B');
select is((select count(*)::int from public.trial_usages
           where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.bruno')::uuid),
  1, 'pero no su marca de "ya probó"');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.b'), true);
select is(public.join_tenant_with_code(current_setting('t.trial_iron')),
  '{"status": "trial_already_used"}'::jsonb, 'tras la purga, B no puede repetir prueba con Iron');
select is(public.join_tenant_with_code(current_setting('t.trial_norte')) ->> 'status', 'joined',
  'con Norte, B sí puede probar');

-- ----- Una prueba caducada no impide al dueño borrar su cuenta (D-5.4-7) -----
select set_config('request.jwt.claims', current_setting('t.n'), true);
select throws_ok(
  $$ select public.delete_my_account() $$,
  'P0001', 'owner_has_active_clients', 'con B en prueba en Norte, N no puede borrar su cuenta');
set local role postgres;
update public.tenant_members set trial_ends_at = now() - interval '1 day'
where tenant_id = current_setting('t.norte')::uuid and user_id = current_setting('t.bruno')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.n'), true);
select lives_ok($$ select public.delete_my_account() $$,
  'con la prueba de B caducada, N sí puede borrar su cuenta');
set local role postgres;
select is((select count(*)::int from public.tenants where id = current_setting('t.norte')::uuid), 0,
  'y Norte se borra entero');

-- ----- Borrar la cuenta sí borra la marca de "ya probó" -----
delete from auth.users where id = current_setting('t.bruno')::uuid;
select is((select count(*)::int from public.trial_usages where user_id = current_setting('t.bruno')::uuid),
  0, 'al borrar la cuenta de B, se van sus marcas de "ya probó"');

select * from finish();
rollback;
