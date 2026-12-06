-- =====================================================================
-- Borrar los negocios cancelados hace más de 90 días (PR 5.17, migración
-- 20261206150000). Se llama a la función directamente: nada la programa.
--
-- Usuarios inventados: I es la coach de "Iron" (cancelado); N, la de
-- "Norte" (al día). A es clienta de Iron y de Norte. Las pruebas del
-- límite mueven canceled_at atrás en el tiempo.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(31);

-- Sin depender de lo que haya en la base: ningún otro negocio cancelado.
update public.tenants set status = 'active' where status = 'canceled';

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);

-- Un entreno y un peso inventados en un negocio.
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
  insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
  values (p_tenant, p_user, now(), 'test-1');
  insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
  values (p_tenant, p_user, current_date, 70);
end;
$fn$;
create function pg_temp.rows_in(p_tenant uuid) returns int language sql as $fn$
  select ((select count(*) from public.tenant_members where tenant_id = p_tenant)
        + (select count(*) from public.workouts where tenant_id = p_tenant)
        + (select count(*) from public.programs where tenant_id = p_tenant)
        + (select count(*) from public.body_weights where tenant_id = p_tenant)
        + (select count(*) from public.exercises where tenant_id = p_tenant)
        + (select count(*) from public.tenant_invites where tenant_id = p_tenant))::int
$fn$;

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
set local role postgres;
select set_config('t.code_iron', (select code from public.tenant_invites
  where tenant_id = current_setting('t.iron')::uuid and is_active), true);
select set_config('t.code_norte', (select code from public.tenant_invites
  where tenant_id = current_setting('t.norte')::uuid and is_active), true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
select public.join_tenant_with_code(current_setting('t.code_norte'));
set local role postgres;
set local request.jwt.claims to '{}';
select pg_temp.fill(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000c1');
select pg_temp.fill(current_setting('t.norte')::uuid, '00000000-0000-4000-8000-0000000000c1');

-- ----- Permisos: nadie lo llama desde la app -----
set local role authenticated;
select throws_ok($$ select * from private.purge_canceled_tenants(false) $$, '42501', null,
  'authenticated no puede borrar negocios');
select throws_ok($$ select * from private.canceled_tenants_to_purge() $$, '42501', null,
  'ni listarlos');
set local role anon;
select throws_ok($$ select * from private.purge_canceled_tenants(false) $$, '42501', null,
  'anon tampoco');
set local role postgres;

-- ----- canceled_at sigue al estado -----
select is((select canceled_at from public.tenants where id = current_setting('t.iron')::uuid), null,
  'un negocio al día no tiene fecha de cancelación');
update public.tenants set status = 'canceled' where id = current_setting('t.iron')::uuid;
select ok((select canceled_at from public.tenants where id = current_setting('t.iron')::uuid)
          between now() - interval '1 minute' and now(), 'al cancelar se apunta la fecha');
update public.tenants set status = 'active' where id = current_setting('t.iron')::uuid;
select is((select canceled_at from public.tenants where id = current_setting('t.iron')::uuid), null,
  'al volver a pagar se quita');
update public.tenants set status = 'canceled' where id = current_setting('t.iron')::uuid;
select ok((select canceled_at from public.tenants where id = current_setting('t.iron')::uuid) > now() - interval '1 minute',
  'otra cancelación empieza de nuevo');

-- ----- El plazo: 90 días completos -----
select is((select count(*)::int from private.canceled_tenants_to_purge()), 0,
  'recién cancelado no sale');
update public.tenants set canceled_at = now() - interval '90 days' + interval '1 hour'
where id = current_setting('t.iron')::uuid;
select is((select count(*)::int from private.canceled_tenants_to_purge()), 0,
  '90 días menos 1 hora: no sale');
select is((select count(*)::int from private.purge_canceled_tenants(false, 5)), 0,
  'y borrar de verdad no hace nada');
select ok(pg_temp.rows_in(current_setting('t.iron')::uuid) > 0, 'sus datos siguen');

-- Fin del periodo ya pagado: cuenta desde ahí si es posterior.
update public.tenants set canceled_at = now() - interval '100 days'
where id = current_setting('t.iron')::uuid;
update public.tenant_subscriptions set current_period_end = now() - interval '89 days'
where tenant_id = current_setting('t.iron')::uuid;
select is((select count(*)::int from private.canceled_tenants_to_purge()), 0,
  'cancelado hace 100 días pero con el periodo pagado hasta hace 89: no sale');
update public.tenant_subscriptions set current_period_end = now() - interval '91 days'
where tenant_id = current_setting('t.iron')::uuid;

-- Falla cerrado: sin fecha de cancelación no se borra.
update public.tenants set canceled_at = null where id = current_setting('t.iron')::uuid;
select is((select count(*)::int from private.canceled_tenants_to_purge()), 0,
  'sin fecha de cancelación no sale (falla cerrado)');
select is((select count(*)::int from private.purge_canceled_tenants(false, 5)), 0,
  'ni se borra');
update public.tenants set canceled_at = now() - interval '91 days'
where id = current_setting('t.iron')::uuid;

-- Solo los cancelados.
update public.tenants set status = 'suspended', canceled_at = now() - interval '200 days'
where id = current_setting('t.norte')::uuid;
update public.tenants set canceled_at = now() - interval '200 days'
where id = current_setting('t.norte')::uuid;
select is((select count(*)::int from private.canceled_tenants_to_purge()), 1,
  'un negocio suspendido (aunque lleve meses) no sale: solo los cancelados');
update public.tenants set status = 'active' where id = current_setting('t.norte')::uuid;

-- ----- En seco (por defecto) -----
select is((select tenant_id from private.canceled_tenants_to_purge()), current_setting('t.iron')::uuid,
  'Iron, a los 91 días, sale en la lista');
select is((select active_clients from private.canceled_tenants_to_purge()), 1,
  'con su número de clientes activos');
select is((select action from private.purge_canceled_tenants()), 'would_delete',
  'por defecto solo dice qué borraría');
select is((select action from private.purge_canceled_tenants(true, 5)), 'would_delete',
  'en seco, también con tope');
select ok(pg_temp.rows_in(current_setting('t.iron')::uuid) > 0, 'y no ha borrado nada');
select is((select count(*)::int from private.purged_tenants_log), 0, 'ni apuntado nada');

-- Volver a pagar entre medias lo salva.
update public.tenants set status = 'active' where id = current_setting('t.iron')::uuid;
select is((select count(*)::int from private.purge_canceled_tenants(false, 5)), 0,
  'si volvió a pagar, no se borra');
update public.tenants set status = 'canceled' where id = current_setting('t.iron')::uuid;
update public.tenants set canceled_at = now() - interval '91 days'
where id = current_setting('t.iron')::uuid;

-- ----- Borrar de verdad -----
select is((select action from private.purge_canceled_tenants(false)), 'deleted',
  'borra el negocio cancelado hace más de 90 días');
select is((select count(*)::int from public.tenants where id = current_setting('t.iron')::uuid), 0,
  'el negocio ya no está');
select is(pg_temp.rows_in(current_setting('t.iron')::uuid), 0,
  'ni sus miembros, rutinas, entrenos, peso, ejercicios ni códigos');
select is((select count(*)::int from public.health_consents where tenant_id = current_setting('t.iron')::uuid), 0,
  'ni los consentimientos de salud');
select ok(pg_temp.rows_in(current_setting('t.norte')::uuid) > 0, 'el otro negocio sigue entero');
select is((select count(*)::int from public.workouts
           where tenant_id = current_setting('t.norte')::uuid
             and client_id = '00000000-0000-4000-8000-0000000000c1'), 1,
  'y los datos de A en el otro negocio');
select is((select count(*)::int from auth.users where id in
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1')), 2,
  'las cuentas del dueño y de A siguen');
select is((select count(*)::int from private.purged_tenants_log
           where tenant_id = current_setting('t.iron')::uuid), 1,
  'queda apuntado solo el id del negocio y las fechas');
select is((select count(*)::int from private.purge_canceled_tenants(false, 5)), 0,
  'una segunda vez no hay nada más');

select * from finish();
rollback;
