-- =====================================================================
-- Endurecimiento 5.15c de los cobros (migración 20261207140000).
-- Usuarios inventados: I es la coach de "Iron".
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);

set local role postgres;
update public.plan_prices set provider_price_id = 'price_' || plan || '_' || billing_interval
where is_active and plan in ('starter', 'pro');
select is(
  public.billing_apply_event('e1', 'customer.subscription.created', 1000,
    current_setting('t.iron')::uuid, 'sub_1', 'cus_1', 'price_pro_month', 'active',
    extract(epoch from now() + interval '30 days')::bigint, false),
  'applied', 'Iron queda en pro mensual, activo');

-- ----- other_subscription queda apuntada, una sola vez por aviso -----
select is(
  public.billing_apply_event('e2', 'customer.subscription.updated', 1500,
    current_setting('t.iron')::uuid, 'sub_otra', 'cus_1', 'price_pro_month', 'unpaid', null, false),
  'other_subscription', 'un unpaid de otra suscripción no se aplica');
select is(
  (select count(*)::int from private.billing_anomalies
   where event_id = 'e2' and kind = 'other_subscription'
     and tenant_in_event = current_setting('t.iron')::uuid
     and tenant_found = current_setting('t.iron')::uuid),
  1, 'y queda apuntada en billing_anomalies');
select is(
  public.billing_apply_event('e2', 'customer.subscription.updated', 1500,
    current_setting('t.iron')::uuid, 'sub_otra', 'cus_1', 'price_pro_month', 'unpaid', null, false),
  'other_subscription', 'el reintento del mismo aviso vuelve a decir lo mismo');
select is((select count(*)::int from private.billing_anomalies where event_id = 'e2'), 1,
  'sin duplicar la anomalía');

-- ----- único (event_id, kind) -----
select throws_ok(
  $$ insert into private.billing_anomalies (event_id, kind) values ('e2', 'other_subscription') $$,
  '23505', null, 'billing_anomalies no admite dos veces el mismo aviso y motivo');
select lives_ok(
  $$ insert into private.billing_anomalies (event_id, kind) values ('e2', 'otro_motivo') $$,
  'pero el mismo aviso con otro motivo sí');

-- ----- el mismo segundo vale para todo estado que no sea canceled -----
select is(
  public.billing_apply_event('e6', 'customer.subscription.deleted', 2000,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'canceled', null, false),
  'applied', 'se cancela la suscripción');
select is(
  public.billing_apply_event('e7', 'customer.subscription.updated', 2000,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'past_due', null, false),
  'stale', 'un past_due del mismo segundo no la revive');
select is(
  public.billing_apply_event('e8', 'customer.subscription.updated', 2000,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'unpaid', null, false),
  'stale', 'un unpaid del mismo segundo tampoco');
select is(
  (select status from public.tenant_subscriptions where tenant_id = current_setting('t.iron')::uuid),
  'canceled', 'sigue cancelada');
select is(
  public.billing_apply_event('e9', 'customer.subscription.updated', 2001,
    null, 'sub_1', 'cus_1', 'price_pro_month', 'past_due', null, false),
  'applied', 'uno posterior sí se aplica');

-- ----- permisos por columna en client_subscriptions -----
set local role authenticated;
select lives_ok($$ select tenant_id, client_id, fee_id, status, current_period_end
  from public.client_subscriptions $$, 'authenticated lee las columnas que usa la app');
select throws_ok($$ select provider_customer_id from public.client_subscriptions $$,
  '42501', null, 'pero no los identificadores del proveedor');

select * from finish();
rollback;
