-- =====================================================================
-- Endurecimientos de los cobros (PR 5.15b, migración 20261206160000).
-- Usuarios inventados: I es la coach de "Iron"; N, la coach de "Norte";
-- S, staff de Iron; A, clienta de Iron.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(27);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', 'staff-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.s', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);

set local role postgres;
select set_config('t.code', (select code from public.tenant_invites
  where tenant_id = current_setting('t.iron')::uuid and is_active), true);
-- Todavía no hay alta de staff en la app: se crea a mano.
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000b1', 'staff');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code'));

-- Precios enlazados a identificadores inventados; el flag, solo para Iron.
set local role postgres;
update public.plan_prices set provider_price_id = 'price_' || plan || '_' || billing_interval
where is_active and plan in ('starter', 'pro');
select set_config('t.p_pro_m', (select id::text from public.plan_prices
  where plan = 'pro' and billing_interval = 'month' and is_active), true);
select set_config('t.p_pro_y', (select id::text from public.plan_prices
  where plan = 'pro' and billing_interval = 'year' and is_active), true);
insert into public.tenant_features (tenant_id, feature_key, enabled)
values (current_setting('t.iron')::uuid, 'billing_checkout', true);

-- ----- Quién puede pedir el contexto de pago -----
set local role anon;
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  '42501', null, 'anon no puede pedir el contexto de pago');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.s'), true);
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'not_allowed', 'el staff no puede: solo el dueño');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'not_allowed', 'la coach de otro negocio no puede');
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.norte')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'checkout_disabled', 'con el flag encendido solo para otro negocio, el suyo sigue apagado');

-- ----- Lo privado sigue privado -----
select throws_ok($$ select count(*) from private.billing_events $$,
  '42501', null, 'authenticated no lee los avisos aplicados');
select throws_ok($$ select count(*) from private.billing_anomalies $$,
  '42501', null, 'ni los avisos que no cuadran');

-- ----- Un aviso aplicado (punto de partida) -----
set local role postgres;
select is(
  public.billing_apply_event('e1', 'customer.subscription.created', 1000,
    current_setting('t.iron')::uuid, 'sub_1', 'cus_1', 'price_pro_month', 'active',
    extract(epoch from now() + interval '30 days')::bigint, false),
  'applied', 'Iron queda en pro mensual, activo');

-- ----- billing_checkout_context: ya en ese plan, precios inactivos, moneda, suspendido -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'already_on_plan', 'pedir el plan y el intervalo que ya tiene');
select is(
  public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_y')::uuid)
    ->> 'provider_price_id',
  'price_pro_year', 'el mismo plan en otro intervalo sí se ofrece');

set local role postgres;
update public.plan_prices set is_active = false where id = current_setting('t.p_pro_y')::uuid;
set local role authenticated;
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_y')::uuid) $$,
  'P0001', 'price_not_found', 'un precio inactivo no se ofrece');

set local role postgres;
insert into public.plan_prices (plan, billing_interval, currency, amount_cents, tax_behavior, provider_price_id)
select plan, billing_interval, 'USD', amount_cents, tax_behavior, 'price_pro_month_usd'
from public.plan_prices where id = current_setting('t.p_pro_m')::uuid;
select set_config('t.p_usd', (select id::text from public.plan_prices
  where provider_price_id = 'price_pro_month_usd'), true);
set local role authenticated;
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_usd')::uuid) $$,
  'P0001', 'currency_not_supported', 'un precio que no es en EUR no se ofrece');

set local role postgres;
update public.tenants set status = 'suspended' where id = current_setting('t.iron')::uuid;
set local role authenticated;
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'tenant_suspended', 'un negocio suspendido no abre un pago nuevo');
set local role postgres;
update public.tenants set status = 'active' where id = current_setting('t.iron')::uuid;

-- ----- Únicos del proveedor -----
select throws_ok(
  $$ update public.plan_prices set provider_price_id = 'price_pro_month'
     where plan = 'starter' and billing_interval = 'month' and is_active $$,
  '23505', null, 'dos precios no pueden llevar el mismo identificador del proveedor');
select throws_ok(
  $$ update public.tenant_subscriptions set provider_subscription_id = 'sub_1'
     where tenant_id = current_setting('t.norte')::uuid $$,
  '23505', null, 'dos negocios no pueden tener la misma suscripción del proveedor');

-- ----- billing_apply_event: otra suscripción mientras la guardada sigue viva -----
select is(
  public.billing_apply_event('e2', 'customer.subscription.updated', 1500,
    current_setting('t.iron')::uuid, 'sub_otra', 'cus_1', 'price_pro_month', 'unpaid', null, false),
  'other_subscription', 'un unpaid de otra suscripción no se aplica');
select is((select status from public.tenants where id = current_setting('t.iron')::uuid), 'active',
  'y no suspende el negocio');
select is(
  public.billing_apply_event('e3', 'customer.subscription.updated', 1600,
    current_setting('t.iron')::uuid, 'sub_otra', 'cus_1', 'price_pro_month', 'past_due', null, false),
  'other_subscription', 'un past_due de otra suscripción tampoco');

-- ----- billing_apply_event: el negocio no cuadra -----
select is(
  public.billing_apply_event('e4', 'customer.subscription.updated', 1700,
    current_setting('t.norte')::uuid, 'sub_1', 'cus_1', 'price_pro_month', 'canceled', null, false),
  'tenant_mismatch', 'metadatos de Norte sobre la suscripción de Iron: no se aplica');
select is(
  public.billing_apply_event('e5', 'customer.subscription.updated', 1800,
    current_setting('t.norte')::uuid, 'sub_nueva', 'cus_1', 'price_pro_month', 'active', null, false),
  'tenant_mismatch', 'metadatos de Norte con el cliente de Iron: tampoco');
select is((select count(*)::int from private.billing_anomalies where kind = 'tenant_mismatch'), 2,
  'las dos discrepancias quedan apuntadas');
select is((select plan || '/' || status from public.tenants where id = current_setting('t.iron')::uuid),
  'pro/active', 'y Iron no cambió');

-- ----- billing_apply_event: el mismo segundo -----
select is(
  public.billing_apply_event('e6', 'customer.subscription.deleted', 2000,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'canceled', null, false),
  'applied', 'se cancela la suscripción');
select is(
  public.billing_apply_event('e7', 'customer.subscription.updated', 2000,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'active', null, false),
  'stale', 'un active del mismo segundo no la reactiva');
select is((select status from public.tenant_subscriptions where tenant_id = current_setting('t.iron')::uuid),
  'canceled', 'sigue cancelada');
select is(
  public.billing_apply_event('e8', 'customer.subscription.updated', 2001,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'active', null, false),
  'applied', 'uno posterior sí la reactiva');

-- ----- El portal con el negocio suspendido (regularizar el pago) -----
set local role postgres;
update public.tenants set status = 'suspended' where id = current_setting('t.iron')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(public.billing_customer_context(current_setting('t.iron')::uuid) ->> 'customer_id', 'cus_1',
  'suspendido, el dueño sigue recibiendo su cliente del proveedor (para regularizar el pago)');
select set_config('request.jwt.claims', current_setting('t.s'), true);
select throws_ok($$ select public.billing_customer_context(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'y el staff, con el negocio suspendido, no');

select * from finish();
rollback;
