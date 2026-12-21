-- =====================================================================
-- El estado del negocio decide quién entra (PR 5.2, migración
-- 20261130130000).
--
-- Usuarios inventados: I es la coach de "Iron"; N, la de "Norte". A es
-- clienta de Iron y de Norte; S es staff de Iron; U, una usuaria nueva
-- sin negocio.
-- El estado del negocio se cambia como lo hará el proveedor: con
-- private.apply_subscription_change.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(45);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', 'staff-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000c9', 'new-user@example.test');

create function pg_temp.template(p_exercise uuid) returns jsonb language sql as $fn$
  select jsonb_build_object('name', 'Plantilla', 'blocks', jsonb_build_array(
    jsonb_build_object('cycle_days', 7, 'laps', null, 'days',
      (select jsonb_agg(jsonb_build_object(
         'day_number', n, 'kind', case when n = 1 then 'training' else 'rest' end,
         'exercises', case when n = 1 then jsonb_build_array(jsonb_build_object(
           'exercise_id', p_exercise, 'rest_seconds', 120, 'sets',
           (select jsonb_agg(jsonb_build_object('reps_min', 8, 'reps_max', 12))
            from generate_series(1, 3)))) else '[]'::jsonb end) order by n)
       from generate_series(1, 7) n))))
$fn$;

-- Un entreno de A en Iron (cambia el id para no pisar el anterior).
create function pg_temp.sync(p_id text) returns void language sql as $fn$
  select public.sync_workout(current_setting('t.iron')::uuid, jsonb_build_object(
    'id', p_id,
    'program_id', current_setting('t.p'), 'block_id', current_setting('t.blk'),
    'program_day_id', current_setting('t.day'), 'day_number', 1,
    'performed_on', current_setting('t.today'), 'started_at', current_setting('t.t0'),
    'last_changed_at', current_setting('t.t0'), 'closed_at', current_setting('t.t0'),
    'close_reason', 'completed',
    'device_id', 'phone-a', 'device_since', current_setting('t.t0'),
    'exercises', jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid(), 'position', 1,
      'exercise_id', current_setting('t.ex'), 'program_day_exercise_id', current_setting('t.pde'),
      'prescribed_sets', '[{"reps_min":8,"reps_max":12}]'::jsonb, 'prescribed_rest_seconds', 120,
      'changed_at', current_setting('t.t0'), 'sets', '[]'::jsonb))))
$fn$;

-- Cambia el estado de Iron como lo haría el proveedor.
create function pg_temp.set_iron(
  p_event text, p_status text, p_tenant_status text default null,
  p_event_at timestamptz default null, p_plan text default 'pro'
) returns text language sql as $fn$
  select private.apply_subscription_change(
    p_event, 'test', current_setting('t.iron')::uuid, p_plan, p_status,
    p_tenant_status => p_tenant_status, p_event_at => p_event_at)
$fn$;
create function pg_temp.iron_status() returns text language sql as $fn$
  select status from public.tenants where id = current_setting('t.iron')::uuid
$fn$;
grant execute on all functions in schema pg_temp to authenticated;

select set_config('t.t0', (now() - interval '2 hours')::text, true);
select set_config('t.today', ((now() - interval '2 hours') at time zone 'utc')::date::text, true);
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.s', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select set_config('t.u', '{"sub":"00000000-0000-4000-8000-0000000000c9","role":"authenticated"}', true);

-- ----- Negocios, clientes, staff, rutina, entreno y peso -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('t.ex', (select id from public.exercises
  where library_key = 'back_squat' and tenant_id = current_setting('t.iron')::uuid)::text, true);
select set_config('t.tpl', public.save_program(current_setting('t.iron')::uuid,
  pg_temp.template(current_setting('t.ex')::uuid)) ->> 'id', true);
set local role postgres;
select set_config('t.code_iron',
  (select code from public.tenant_invites where tenant_id = current_setting('t.iron')::uuid and is_active), true);
select set_config('t.code_norte',
  (select code from public.tenant_invites where tenant_id = current_setting('t.norte')::uuid and is_active), true);
-- Todavía no hay alta de staff en la app: se crea a mano.
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000b1', 'staff');

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
select public.join_tenant_with_code(current_setting('t.code_norte'));
select public.grant_health_consent(current_setting('t.iron')::uuid, 'test-1');

select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.p', public.assign_program(
  current_setting('t.iron')::uuid, current_setting('t.tpl')::uuid,
  array['00000000-0000-4000-8000-0000000000c1'::uuid], current_setting('t.today')::date, 'calendar',
  current_setting('t.today')::date) -> 0 ->> 'program_id', true);
select set_config('t.blk', (select id from public.program_blocks where program_id = current_setting('t.p')::uuid)::text, true);
select set_config('t.day', (select id from public.program_days where program_id = current_setting('t.p')::uuid and day_number = 1)::text, true);
select set_config('t.pde', (select id from public.program_day_exercises where program_id = current_setting('t.p')::uuid)::text, true);

select set_config('request.jwt.claims', current_setting('t.a'), true);
select pg_temp.sync('10000000-0000-4000-8000-000000000001');
insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
values (current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000c1', current_date, 70);

-- ----- 1. past_due: todo sigue funcionando -----
set local role postgres;
select is(pg_temp.set_iron('evt_past_due', 'past_due'), 'applied', 'el aviso de pago pendiente se aplica');
select is(pg_temp.iron_status(), 'past_due', 'Iron pasa a past_due');

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select count(*)::int from public.workouts where tenant_id = current_setting('t.iron')::uuid), 1,
  'con past_due, A sigue leyendo sus entrenos');
select lives_ok($$ select pg_temp.sync('10000000-0000-4000-8000-000000000002') $$,
  'con past_due, sync_workout funciona');
select set_config('request.jwt.claims', current_setting('t.s'), true);
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and role = 'client'), 1,
  'con past_due, S (staff) lee los clientes de Iron');

-- ----- 2. suspended -----
set local role postgres;
select is(pg_temp.set_iron('evt_suspended', 'past_due', 'suspended'), 'applied',
  'agotados los reintentos, el aviso suspende el negocio');
select is(pg_temp.iron_status(), 'suspended', 'Iron pasa a suspended');
select is(
  (select meta from public.audit_log
   where tenant_id = current_setting('t.iron')::uuid and action = 'billing.status_changed'
   order by id desc limit 1),
  '{"from": "past_due", "to": "suspended"}'::jsonb,
  'billing.status_changed guarda el estado anterior y el nuevo');

-- ----- 3. suspended no se pierde con un aviso que no es un pago (D-5.2-5) -----
select is(pg_temp.set_iron('evt_past_due_again', 'past_due'), 'applied',
  'llega otro aviso de pago pendiente');
select is(pg_temp.iron_status(), 'suspended', 'y Iron sigue suspendido');
select pg_temp.set_iron('evt_plan_change', 'none', p_plan => 'studio');
select is(pg_temp.iron_status(), 'suspended', 'un cambio de plan sin pago tampoco lo saca de suspended');

-- ----- 4. suspended: A no lee ni escribe nada de Iron -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select count(*)::int from public.workouts where tenant_id = current_setting('t.iron')::uuid), 0,
  'con Iron suspendido, A no lee sus entrenos de Iron');
select is((select count(*)::int from public.programs where tenant_id = current_setting('t.iron')::uuid), 0,
  'ni sus rutinas');
select is((select count(*)::int from public.body_weights where tenant_id = current_setting('t.iron')::uuid), 0,
  'ni su peso');
select is((select count(*)::int from public.tenants where id = current_setting('t.iron')::uuid), 0,
  'ni el negocio');
select throws_ok($$ select pg_temp.sync('10000000-0000-4000-8000-000000000003') $$,
  'P0001', 'access_paused', 'ni puede subir un entreno (access_paused: la app lo deja pendiente, no lo pierde)');
select throws_ok(
  $$ insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
     values (current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000c1',
             current_date - 1, 71) $$,
  '42501', null, 'ni apuntar su peso');
select is((select count(*)::int from public.tenants where id = current_setting('t.norte')::uuid), 1,
  'en Norte (al día) A sigue entrando');
select is(
  (select tenant_status from public.my_spaces() where tenant_id = current_setting('t.iron')::uuid),
  'suspended', 'my_spaces le dice a A que Iron está suspendido');
select is(
  (select tenant_status from public.my_spaces() where tenant_id = current_setting('t.norte')::uuid),
  'active', 'y que Norte está activo');

-- ----- 5. suspended: el staff tampoco entra -----
select set_config('request.jwt.claims', current_setting('t.s'), true);
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and role = 'client'), 0,
  'con Iron suspendido, S (staff) no lee sus clientes');

-- ----- 6. suspended: la dueña sí -----
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and role = 'client'), 1,
  'con Iron suspendido, I (dueña) sigue leyendo sus clientes');
select is((select count(*)::int from public.workouts where tenant_id = current_setting('t.iron')::uuid), 2,
  'y sus entrenos');
select ok(public.get_billing_overview(current_setting('t.iron')::uuid) is not null,
  'y su plan y facturación');
select is((select count(*)::int from public.body_weights where tenant_id = current_setting('t.iron')::uuid), 1,
  'y el peso de A, que dio su consentimiento');

-- ----- 7. suspended: la vista previa sin sesión dice tenant_inactive -----
set local role postgres;
select set_config('t.hits', (select count(*)::text from private.rate_limit_hits), true);
set local role anon;
select is(public.preview_invite(current_setting('t.code_iron')),
  '{"status": "tenant_inactive"}'::jsonb, 'sin sesión, el código de Iron suspendido dice tenant_inactive, sin nombre');
set local role postgres;
select is((select count(*)::text from private.rate_limit_hits), current_setting('t.hits'),
  'y no cuenta como intento fallido');

-- ----- 8. suspended: unirse dice tenant_inactive -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.u'), true);
select is(public.join_tenant_with_code(current_setting('t.code_iron')),
  '{"status": "tenant_inactive"}'::jsonb, 'unirse a Iron suspendido devuelve tenant_inactive');
set local role postgres;
select is((select count(*)::int from public.tenant_members
           where user_id = '00000000-0000-4000-8000-0000000000c9'), 0,
  'y no crea la fila');
select is((select count(*)::int from private.rate_limit_hits
           where key = 'user:00000000-0000-4000-8000-0000000000c9'), 0,
  'ni cuenta como intento fallido');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(public.join_tenant_with_code(current_setting('t.code_iron')) ->> 'status', 'own_business',
  'la dueña con su propio código sigue viendo own_business (D-5.2-7)');

-- ----- 9. suspended: reactivar dice tenant_inactive -----
set local role postgres;
update public.tenant_members set status = 'archived'
where tenant_id = current_setting('t.iron')::uuid and user_id = '00000000-0000-4000-8000-0000000000c1';
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  $$ select public.reactivate_client(current_setting('t.iron')::uuid,
                                     '00000000-0000-4000-8000-0000000000c1') $$,
  'P0001', 'tenant_inactive', 'con Iron suspendido, I no puede reactivar a A');
set local role postgres;
update public.tenant_members set status = 'active'
where tenant_id = current_setting('t.iron')::uuid and user_id = '00000000-0000-4000-8000-0000000000c1';

-- ----- 10. suspended: A puede retirar su consentimiento (RGPD art. 7.3) -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select lives_ok($$ select public.withdraw_health_consent(current_setting('t.iron')::uuid) $$,
  'con Iron suspendido, A retira su consentimiento de salud');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.body_weights where tenant_id = current_setting('t.iron')::uuid), 0,
  'y la dueña deja de leer su peso');

-- ----- 11. Con un pago vuelve a active; un aviso viejo no cambia nada (D-5.2-6) -----
set local role postgres;
select is(pg_temp.set_iron('evt_active', 'active', p_event_at => now()), 'applied',
  'el aviso de pago se aplica');
select is(pg_temp.iron_status(), 'active', 'y saca a Iron de suspended');
select is(pg_temp.set_iron('evt_old_past_due', 'past_due', p_event_at => now() - interval '1 hour'),
  'stale', 'un aviso de pago pendiente más viejo que el último llega tarde: stale');
select is(pg_temp.iron_status(), 'active', 'y no cambia el estado');

-- ----- 12. canceled: igual que suspended, y solo un pago lo saca -----
select pg_temp.set_iron('evt_canceled', 'canceled');
select is(pg_temp.iron_status(), 'canceled', 'el aviso de cancelación cancela el negocio');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select count(*)::int from public.workouts where tenant_id = current_setting('t.iron')::uuid), 0,
  'con Iron cancelado, A no lee sus entrenos');
set local role postgres;
select pg_temp.set_iron('evt_late_past_due', 'past_due');
select is(pg_temp.iron_status(), 'canceled', 'un pago pendiente que llega después no lo saca de canceled');
select pg_temp.set_iron('evt_new_subscription', 'active');
select is(pg_temp.iron_status(), 'active', 'una suscripción nueva en active lo devuelve a active');

-- ----- 13. De vuelta en active, A recupera todo sin perder nada -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select count(*)::int from public.workouts where tenant_id = current_setting('t.iron')::uuid), 2,
  'A vuelve a leer sus dos entrenos');
select is((select count(*)::int from public.programs where tenant_id = current_setting('t.iron')::uuid), 1,
  'y su rutina');
select lives_ok($$ select pg_temp.sync('10000000-0000-4000-8000-000000000004') $$,
  'y sync_workout vuelve a funcionar');

select * from finish();
rollback;
