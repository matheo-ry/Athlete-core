-- =====================================================================
-- Precios en céntimos y suscripción del negocio (PR 5.1, migración
-- 20261130120000).
--
-- Usuarios inventados: I es la coach de "Iron"; N, la de "Norte". A y B
-- son clientes de Iron.
-- =====================================================================
begin;
-- Igual que los tests 23 a 25: en staging hay que asumir postgres y
-- dejar pgTAP disponible tras cualquier "reset role;".
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(27);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test');

select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);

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
select public.join_tenant_with_code(current_setting('t.code_iron'));
select set_config('request.jwt.claims', current_setting('t.b'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
set local role postgres;

-- Un precio de prueba, aparte de los del seed (si los hay).
insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
values ('pro', 'month', 'USD', 4200);

-- ----- 1. Precios: solo enteros positivos y moneda en mayúsculas -----
select throws_ok(
  $$ insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'month', 'GBP', 0) $$,
  '23514', null, 'un precio de 0 céntimos falla');
select throws_ok(
  $$ insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'month', 'GBP', -100) $$,
  '23514', null, 'un precio negativo falla');
-- Así llega un decimal desde la API (texto): no se redondea, falla.
select throws_ok(
  $$ insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'month', 'GBP', '29.5') $$,
  '22P02', null, 'un precio con decimales falla');
select throws_ok(
  $$ insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'month', 'eur', 2900) $$,
  '23514', null, 'una moneda en minúsculas falla');
select throws_ok(
  $$ insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'week', 'GBP', 2900) $$,
  '23514', null, 'un intervalo que no es month ni year falla');
select throws_ok(
  $$ insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'month', 'USD', 4500) $$,
  '23505', null, 'no hay dos precios activos para el mismo plan, intervalo y moneda');
select lives_ok(
  $$ update public.plan_prices set is_active = false
     where plan = 'pro' and billing_interval = 'month' and currency = 'USD';
     insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'month', 'USD', 4500) $$,
  'desactivado el antiguo, se puede poner un precio nuevo');

-- ----- 2. Todos leen los precios; nadie los escribe -----
set local role anon;
select ok((select count(*) from public.plan_prices where currency = 'USD') = 2,
  'anon lee los precios (la página de precios es pública)');
select throws_ok(
  $$ insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'year', 'GBP', 2900) $$,
  '42501', null, 'anon no puede crear precios');

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select ok((select count(*) from public.plan_prices where currency = 'USD') = 2,
  'A (cliente) lee los precios');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  $$ insert into public.plan_prices (plan, billing_interval, currency, amount_cents)
     values ('pro', 'year', 'GBP', 2900) $$,
  '42501', null, 'la coach no puede crear precios');
select throws_ok(
  $$ update public.plan_prices set amount_cents = 1 $$,
  '42501', null, 'la coach no puede cambiar precios');

-- ----- 3. La suscripción: solo la lee el dueño de ese negocio -----
select is((select count(*)::int from public.tenant_subscriptions), 1,
  'I ve una sola suscripción');
select is((select tenant_id from public.tenant_subscriptions), current_setting('t.iron')::uuid,
  'I lee la suscripción de Iron y no la de Norte');
select is((select status from public.tenant_subscriptions), 'none',
  'un negocio nuevo nace con su suscripción en "none"');
select throws_ok(
  $$ update public.tenant_subscriptions set status = 'active' $$,
  '42501', null, 'la coach no puede cambiar su suscripción');
select throws_ok(
  $$ insert into public.tenant_subscriptions (tenant_id, plan, status)
     values (current_setting('t.iron')::uuid, 'studio', 'active') $$,
  '42501', null, 'la coach no puede crear una suscripción');
select throws_ok(
  $$ update public.tenants set plan = 'studio' where id = current_setting('t.iron')::uuid $$,
  '42501', null, 'la coach no puede subirse de plan ella sola');

select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select count(*)::int from public.tenant_subscriptions), 0,
  'A (cliente) no lee ninguna suscripción');

-- ----- 5. Nadie llama a apply_subscription_change desde la app -----
select throws_ok(
  $$ select private.apply_subscription_change('evt_hack', 'x',
       current_setting('t.iron')::uuid, 'studio', 'active') $$,
  '42501', null, 'authenticated no puede llamar a apply_subscription_change');

-- ----- 4. apply_subscription_change es idempotente por id de evento -----
set local role postgres;
select is(
  private.apply_subscription_change('evt_1', 'subscription.updated',
    current_setting('t.iron')::uuid, 'pro', 'active', 'month', 'EUR',
    now() + interval '30 days', false, 'manual', 'cus_inventado', 'sub_inventada'),
  'applied', 'el primer aviso se aplica');
-- Entre los dos, el propietario lo devuelve a mano a free: si el aviso
-- repetido se aplicase, volvería a pro.
update public.tenants set plan = 'free' where id = current_setting('t.iron')::uuid;
select is(
  private.apply_subscription_change('evt_1', 'subscription.updated',
    current_setting('t.iron')::uuid, 'pro', 'active', 'month', 'EUR',
    now() + interval '30 days', false, 'manual', 'cus_inventado', 'sub_inventada'),
  'duplicate', 'el mismo aviso otra vez no se aplica');
select is((select plan from public.tenants where id = current_setting('t.iron')::uuid), 'free',
  'el aviso repetido no ha vuelto a cambiar el plan');
select is(
  (select count(*)::int from public.audit_log
   where tenant_id = current_setting('t.iron')::uuid and action = 'billing.plan_changed'),
  1, 'un solo billing.plan_changed');
select is(
  (select meta from public.audit_log
   where tenant_id = current_setting('t.iron')::uuid and action = 'billing.plan_changed'),
  '{"from": "free", "to": "pro"}'::jsonb,
  'billing.plan_changed guarda el plan anterior y el nuevo, sin importes');
update public.tenants set plan = 'pro' where id = current_setting('t.iron')::uuid;

-- ----- 6. get_billing_overview: plazas reales y solo para el dueño -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(
  public.get_billing_overview(current_setting('t.iron')::uuid) -> 'seats',
  '{"used": 2, "max": 30}'::jsonb,
  'I ve sus plazas usadas reales (A y B) y las máximas de su plan');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select throws_ok(
  $$ select public.get_billing_overview(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'N no puede pedir el resumen de Iron');

select * from finish();
rollback;
