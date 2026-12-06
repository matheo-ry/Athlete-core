-- =====================================================================
-- Funciones del proveedor de pagos (PR 5.15, migración
-- 20261206120000). Sin proveedor real: se llaman como lo hará la Edge
-- Function. Usuarios inventados: I es la coach de "Iron"; A, clienta de
-- Iron; N, la coach de "Norte".
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(34);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
set local role postgres;
select set_config('t.code', (select code from public.tenant_invites
  where tenant_id = current_setting('t.iron')::uuid and is_active), true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code'));

-- Precios enlazados a identificadores inventados del proveedor.
set local role postgres;
update public.plan_prices set provider_price_id = 'price_' || plan || '_' || billing_interval
where is_active and plan in ('starter', 'pro');
select set_config('t.p_pro_m', (select id::text from public.plan_prices
  where plan = 'pro' and billing_interval = 'month' and is_active), true);
select set_config('t.p_free', (select id::text from public.plan_prices
  where plan = 'max' and billing_interval = 'year' and is_active), true);

-- ----- Permisos -----
set local role authenticated;
select throws_ok(
  $$ select public.billing_apply_event('e0', 't', 1, null, 's', 'c', 'p', 'active', null, false) $$,
  '42501', null, 'authenticated no puede aplicar avisos del proveedor');
set local role anon;
select throws_ok(
  $$ select public.billing_apply_event('e0', 't', 1, null, 's', 'c', 'p', 'active', null, false) $$,
  '42501', null, 'anon tampoco');
set local role service_role;
select is(
  public.billing_apply_event('e0', 'customer.subscription.created', 1000,
    current_setting('t.iron')::uuid, 'sub_1', 'cus_1', 'price_pro_month', 'incomplete', null, false),
  'ignored', 'service_role sí puede; incomplete se ignora');
set local role postgres;

-- ----- Aplicar avisos -----
select is(
  public.billing_apply_event('e1', 'customer.subscription.created', 1000,
    current_setting('t.iron')::uuid, 'sub_1', 'cus_1', 'price_pro_month', 'active',
    extract(epoch from now() + interval '30 days')::bigint, false),
  'applied', 'un aviso de suscripción activa se aplica');
select is((select plan from public.tenants where id = current_setting('t.iron')::uuid), 'pro',
  'el plan del negocio pasa a pro');
select is((select status || '/' || billing_interval || '/' || currency || '/' || provider
           from public.tenant_subscriptions where tenant_id = current_setting('t.iron')::uuid),
  'active/month/EUR/stripe', 'la suscripción lleva estado, intervalo, moneda y proveedor');
select is((select provider_customer_id || '/' || provider_subscription_id
           from public.tenant_subscriptions where tenant_id = current_setting('t.iron')::uuid),
  'cus_1/sub_1', 'y los identificadores del proveedor');
select is(
  public.billing_apply_event('e1', 'customer.subscription.created', 1000,
    current_setting('t.iron')::uuid, 'sub_1', 'cus_1', 'price_pro_month', 'active', null, false),
  'duplicate', 'el mismo aviso otra vez no se aplica (D-fase5-7)');
select is((select payload from private.billing_events where event_id = 'e1'),
  '{"type": "customer.subscription.created", "subscription": "sub_1"}'::jsonb,
  'del aviso solo se guarda el tipo y la suscripción');

-- Sin metadatos: el negocio sale de la suscripción ya guardada.
select is(
  public.billing_apply_event('e2', 'customer.subscription.updated', 2000,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'past_due', null, false),
  'applied', 'sin metadatos, el negocio sale de la suscripción guardada');
select is((select status from public.tenants where id = current_setting('t.iron')::uuid), 'past_due',
  'past_due: el negocio pasa a pago pendiente');

-- unpaid: suspendido, y un past_due posterior no lo suelta (D-5.2-5).
select public.billing_apply_event('e3', 'customer.subscription.updated', 3000,
  null, 'sub_1', 'cus_1', 'price_pro_month', 'unpaid', null, false);
select is((select status from public.tenants where id = current_setting('t.iron')::uuid), 'suspended',
  'unpaid: el negocio queda suspendido');
select is((select status from public.tenant_subscriptions where tenant_id = current_setting('t.iron')::uuid),
  'past_due', 'y la suscripción, en pago pendiente');
select public.billing_apply_event('e4', 'customer.subscription.updated', 4000,
  null, 'sub_1', 'cus_1', 'price_pro_month', 'past_due', null, false);
select is((select status from public.tenants where id = current_setting('t.iron')::uuid), 'suspended',
  'otro past_due no lo suelta');

-- Un aviso atrasado no cambia nada.
select is(
  public.billing_apply_event('e5', 'customer.subscription.updated', 500,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'active', null, false),
  'stale', 'un aviso anterior al último aplicado se descarta');
select is((select status from public.tenants where id = current_setting('t.iron')::uuid), 'suspended',
  'y no reactiva el negocio');

-- Pagar lo devuelve a active.
select public.billing_apply_event('e6', 'customer.subscription.updated', 5000,
  null, 'sub_1', 'cus_1', 'price_pro_month', 'active', null, false);
select is((select status from public.tenants where id = current_setting('t.iron')::uuid), 'active',
  'el pago devuelve el negocio a active');

-- Cambio de plan por el proveedor.
select public.billing_apply_event('e7', 'customer.subscription.updated', 6000,
  null, 'sub_1', 'cus_1', 'price_starter_year', 'active', null, false);
select is((select plan from public.tenants where id = current_setting('t.iron')::uuid), 'starter',
  'un cambio de precio cambia el plan');

-- Casos raros.
select is(
  public.billing_apply_event('e8', 'customer.subscription.updated', 7000,
    null, 'sub_1', 'cus_1', 'price_desconocido', 'active', null, false),
  'unknown_price', 'un precio sin enlazar no se aplica');
select is((select count(*)::int from private.billing_events where event_id = 'e8'), 0,
  'y no se guarda como aplicado: el proveedor lo reintentará');
select is(
  public.billing_apply_event('e9', 'customer.subscription.updated', 7000,
    null, 'sub_x', 'cus_x', 'price_pro_month', 'active', null, false),
  'tenant_not_found', 'sin negocio, no se aplica');
select is(
  public.billing_apply_event('e10', 'customer.subscription.deleted', 7000,
    current_setting('t.iron')::uuid, 'sub_vieja', 'cus_1', 'price_pro_month', 'canceled', null, false),
  'other_subscription', 'cancelar una suscripción vieja no cancela la actual');
select is(
  public.billing_apply_event('e11', 'customer.subscription.deleted', 8000,
    null, 'sub_1', 'cus_1', 'price_starter_year', 'canceled', null, false),
  'applied', 'cancelar la actual sí');
select is((select status from public.tenants where id = current_setting('t.iron')::uuid), 'canceled',
  'el negocio pasa a cancelado');

-- ----- billing_checkout_context -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'checkout_disabled', 'con el flag apagado (por defecto) no se puede');
set local role postgres;
insert into public.tenant_features (tenant_id, feature_key, enabled)
values (current_setting('t.iron')::uuid, 'billing_checkout', true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'not_allowed', 'una clienta no puede');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'not_allowed', 'la coach de otro negocio tampoco');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, gen_random_uuid()) $$,
  'P0001', 'price_not_found', 'un precio que no existe');
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_free')::uuid) $$,
  'P0001', 'price_not_linked', 'un precio sin identificador del proveedor');
select is(
  public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid)
    ->> 'provider_price_id',
  'price_pro_month', 'el dueño, con el flag encendido y un precio enlazado, recibe el del proveedor');
select is(
  public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid)
    ->> 'customer_id',
  'cus_1', 'y su cliente en el proveedor');

-- Plazas: más clientes activos que las del plan nuevo no se ofrece (D-fase5-10).
set local role postgres;
update public.plans set max_clients = 0 where key = 'pro';
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  $$ select public.billing_checkout_context(current_setting('t.iron')::uuid, current_setting('t.p_pro_m')::uuid) $$,
  'P0001', 'not_enough_seats', 'un plan con menos plazas que clientes no se ofrece');

-- ----- get_billing_overview lleva el id de cada precio -----
select ok((public.get_billing_overview(current_setting('t.iron')::uuid) -> 'prices' -> 0) ? 'id',
  'el resumen de facturación lleva el id de cada precio');
select is((public.get_billing_overview(current_setting('t.iron')::uuid) -> 'prices' -> 0 ->> 'id')::uuid,
  (select id from public.plan_prices p join public.plans l on l.key = p.plan
   where p.is_active order by l.sort_order, p.currency, p.billing_interval limit 1),
  'y es el del primer precio activo');

select * from finish();
rollback;
