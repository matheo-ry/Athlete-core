-- =====================================================================
-- Borrado automático de las pruebas que no contratan (PR 5.5, migración
-- 20261206100000). La función se llama directamente: no se espera al cron.
--
-- Usuarios inventados: I es la coach de "Iron"; N, la de "Norte".
-- En Iron: E (prueba acabada hace 8 días), R (hace 6 días), P (hizo la
-- prueba y contrató) y C (cliente normal). E es además clienta de Norte.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(38);

-- Sin depender de lo que haya en la base: ninguna otra prueba caducada
-- (todo se deshace al final).
update public.tenant_members set trial_ends_at = null where trial_ends_at is not null;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000e1', 'trial-expired@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'trial-recent@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'trial-converted@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-normal@example.test');

select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.e', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
select set_config('t.eid', '00000000-0000-4000-8000-0000000000e1', true);

-- Un entreno inventado con rutina, serie, consentimiento y peso.
create function pg_temp.fill(p_tenant uuid, p_user uuid) returns void language plpgsql as $fn$
declare
  v_ex uuid; v_pr uuid; v_w uuid := gen_random_uuid(); v_we uuid := gen_random_uuid();
begin
  insert into public.exercises (tenant_id, name, measurement)
  values (p_tenant, 'Prueba ' || gen_random_uuid()::text, 'weight_reps') returning id into v_ex;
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
  insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
  values (p_tenant, p_user, now(), 'test-1');
  insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
  values (p_tenant, p_user, current_date, 70);
end;
$fn$;

-- Filas de ese usuario en ese negocio, sumando las tablas de la purga.
create function pg_temp.rows_of(p_tenant uuid, p_user uuid) returns int language sql as $fn$
  select ((select count(*) from public.tenant_members where tenant_id = p_tenant and user_id = p_user)
        + (select count(*) from public.workouts where tenant_id = p_tenant and client_id = p_user)
        + (select count(*) from public.programs where tenant_id = p_tenant and client_id = p_user)
        + (select count(*) from public.body_weights where tenant_id = p_tenant and user_id = p_user)
        + (select count(*) from public.health_consents where tenant_id = p_tenant and user_id = p_user))::int
$fn$;

-- ----- Negocios, pruebas y clientes -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('t.trial', public.create_trial_invite(current_setting('t.iron')::uuid, 7), true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
set local role postgres;
select set_config('t.code_iron', (select code from public.tenant_invites
  where tenant_id = current_setting('t.iron')::uuid and is_active and trial_days is null), true);
select set_config('t.code_norte', (select code from public.tenant_invites
  where tenant_id = current_setting('t.norte')::uuid and is_active), true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.e'), true);
select public.join_tenant_with_code(current_setting('t.trial'));
select public.join_tenant_with_code(current_setting('t.code_norte'));
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
select public.join_tenant_with_code(current_setting('t.trial'));
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e3","role":"authenticated"}', true);
select public.join_tenant_with_code(current_setting('t.trial'));
select public.join_tenant_with_code(current_setting('t.code_iron'));
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
set local role postgres;
set local request.jwt.claims to '{}';

select pg_temp.fill(current_setting('t.iron')::uuid, current_setting('t.eid')::uuid);
select pg_temp.fill(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000e2');
select pg_temp.fill(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000e3');
select pg_temp.fill(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000c1');
select pg_temp.fill(current_setting('t.norte')::uuid, current_setting('t.eid')::uuid);

update public.tenant_members set trial_ends_at = now() - interval '8 days'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.eid')::uuid;
update public.tenant_members set trial_ends_at = now() - interval '6 days'
where tenant_id = current_setting('t.iron')::uuid and user_id = '00000000-0000-4000-8000-0000000000e2';

-- ----- Nadie lo llama desde la app -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok($$ select private.purge_expired_trials() $$, '42501', null,
  'la coach no puede lanzar el borrado');
select throws_ok($$ select private.set_trial_purge(true) $$, '42501', null,
  'ni encenderlo');
set local role anon;
select throws_ok($$ select private.purge_expired_trials() $$, '42501', null,
  'anon tampoco');
set local role postgres;

-- ----- El interruptor nace apagado y falla cerrado -----
select is(
  (select column_default from information_schema.columns
   where table_schema = 'private' and table_name = 'trial_purge_settings'
     and column_name = 'is_enabled'),
  'false', 'is_enabled nace en false por defecto');
-- Como lo deja la migración, sin el seed.
delete from private.trial_purge_settings;
insert into private.trial_purge_settings (id) values (true);
select is((select is_enabled from private.trial_purge_settings), false,
  'la fila que crea la migración está apagada');
delete from private.trial_purge_settings;
select is(private.purge_expired_trials(), 0, 'sin fila de ajustes no borra nada');
select ok(pg_temp.rows_of(current_setting('t.iron')::uuid, current_setting('t.eid')::uuid) > 0,
  'los datos siguen');
select is(private.trial_purge_active(), false, 'y no se da por activo');
select private.set_trial_purge(true);
select is((select is_enabled from private.trial_purge_settings), true,
  'set_trial_purge crea la fila si no existe');

-- ----- Apagado (como en producción): no borra nada y no promete fecha -----
select private.set_trial_purge(false);
select is(private.purge_expired_trials(), 0, 'apagado, no borra nada');
select ok(pg_temp.rows_of(current_setting('t.iron')::uuid, current_setting('t.eid')::uuid) > 0,
  'los datos de la prueba caducada siguen');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.e'), true);
select is(public.get_trial_summary(current_setting('t.iron')::uuid) -> 'purge_at', 'null'::jsonb,
  'apagado, purge_at es null');
set local role postgres;
set local request.jwt.claims to '{}';

-- ----- Encender no se lleva lo atrasado: 7 días desde el encendido -----
select private.set_trial_purge(true);
select is(private.purge_expired_trials(), 0,
  'recién encendido no borra ni la prueba acabada hace 8 días');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.e'), true);
select is(
  (public.get_trial_summary(current_setting('t.iron')::uuid) ->> 'purge_at')::timestamptz,
  now() + interval '7 days', 'y purge_at son 7 días desde el encendido');
set local role postgres;
set local request.jwt.claims to '{}';
-- Encendido desde hace un mes.
update private.trial_purge_settings set enabled_at = now() - interval '30 days';

select is((select schedule || ' | ' || command from cron.job where jobname = 'purge-expired-trials'),
  '15 3 * * * | select private.purge_expired_trials()', 'la tarea diaria está en cron.job');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.e'), true);
select is(
  (public.get_trial_summary(current_setting('t.iron')::uuid) ->> 'purge_at')::timestamptz,
  (public.get_trial_summary(current_setting('t.iron')::uuid) ->> 'trial_ends_at')::timestamptz
    + interval '7 days',
  'encendido hace tiempo, purge_at es el fin de la prueba + 7 días');
set local role postgres;
set local request.jwt.claims to '{}';

-- ----- El límite: 7 días completos -----
update public.tenant_members set trial_ends_at = now() - interval '7 days' + interval '1 hour'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.eid')::uuid;
select is(private.purge_expired_trials(), 0, '7 días menos 1 hora: no borra');
update public.tenant_members set trial_ends_at = now() - interval '8 days'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.eid')::uuid;

-- ----- Negocio en pausa: ni borra ni promete -----
update public.tenants set status = 'suspended' where id = current_setting('t.iron')::uuid;
select is(private.purge_expired_trials(), 0, 'con el negocio suspendido no se borra');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.e'), true);
select is(public.get_trial_summary(current_setting('t.iron')::uuid) -> 'purge_at', 'null'::jsonb,
  'y purge_at es null');
set local role postgres;
set local request.jwt.claims to '{}';
update public.tenants set status = 'canceled' where id = current_setting('t.iron')::uuid;
select is(private.purge_expired_trials(), 0, 'cancelado tampoco');
update public.tenants set status = 'active' where id = current_setting('t.iron')::uuid;
select is(private.purge_expired_trials(), 0, 'al volver, otros 7 días completos para decidir');
update public.tenants set resumed_at = now() - interval '8 days'
where id = current_setting('t.iron')::uuid;

-- ----- Dado de baja: sus datos se conservan (D-055); reactivado, plazo nuevo -----
update public.tenant_members set status = 'archived'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.eid')::uuid;
select is(private.purge_expired_trials(), 0, 'una prueba dada de baja no se borra');
select ok(pg_temp.rows_of(current_setting('t.iron')::uuid, current_setting('t.eid')::uuid) >= 5,
  'sus datos siguen');
update public.tenant_members set status = 'active'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.eid')::uuid;
select is(private.purge_expired_trials(), 0, 'reactivada hoy: no se borra esta noche');
update public.tenant_members set reactivated_at = now() - interval '7 days' + interval '1 hour'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.eid')::uuid;
select is(private.purge_expired_trials(), 0, 'ni a falta de 1 hora de sus 7 días');
update public.tenant_members set reactivated_at = now() - interval '8 days'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.eid')::uuid;

-- ----- Con pago pendiente sí se borra -----
update public.tenants set status = 'past_due' where id = current_setting('t.iron')::uuid;
select is(private.purge_expired_trials(), 1, 'past_due: borra una sola prueba, la de hace 8 días');
select is(pg_temp.rows_of(current_setting('t.iron')::uuid, current_setting('t.eid')::uuid), 0,
  'de E no queda ninguna fila en Iron');
select is((select count(*)::int from public.trial_usages
           where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.eid')::uuid),
  1, 'salvo trial_usages: no puede repetir prueba');
select is(
  (select meta from public.audit_log
   where tenant_id = current_setting('t.iron')::uuid and action = 'member.trial_purged'),
  jsonb_build_object('user_id', current_setting('t.eid')::uuid),
  'queda member.trial_purged con el uuid y nada más');
select is((select count(*)::int from auth.users where id = current_setting('t.eid')::uuid), 1,
  'su cuenta sigue');
select ok(pg_temp.rows_of(current_setting('t.norte')::uuid, current_setting('t.eid')::uuid) >= 5,
  'y sus datos en Norte siguen');
select ok(pg_temp.rows_of(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000e2') >= 5,
  'la prueba de hace 6 días no se toca');
select ok(pg_temp.rows_of(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000e3') >= 5,
  'quien contrató no se toca');
select ok(pg_temp.rows_of(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000c1') >= 5,
  'un cliente normal no se toca');
select is(private.purge_expired_trials(), 0, 'una segunda pasada no borra nada');

-- La que no contrató no puede repetir prueba, y el código normal la admite como nueva.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.e'), true);
select is(public.join_tenant_with_code(current_setting('t.trial')) ->> 'status', 'trial_already_used',
  'tras el borrado no repite prueba');
select throws_ok($$ select public.get_trial_summary(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'y ya no hay resumen');
select is(public.join_tenant_with_code(current_setting('t.code_iron')) ->> 'status', 'joined',
  'con el código normal entra de cero');

select * from finish();
rollback;
