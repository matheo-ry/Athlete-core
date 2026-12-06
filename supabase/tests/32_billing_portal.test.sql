-- =====================================================================
-- Portal de facturación y facturas (PR 5.16, migración 20261206130000).
-- Usuarios inventados: I es la coach de "Iron"; A, clienta de Iron;
-- N, la coach de "Norte".
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(6);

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

-- Iron tiene cliente en el proveedor; el flag, solo para Iron.
set local role postgres;
update public.tenant_subscriptions set provider_customer_id = 'cus_1'
where tenant_id = current_setting('t.iron')::uuid;

-- Sin el flag (apagado por defecto), no hay portal.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok($$ select public.billing_customer_context(current_setting('t.iron')::uuid) $$,
  'P0001', 'checkout_disabled', 'con el flag apagado (por defecto) no hay portal');
set local role postgres;
insert into public.tenant_features (tenant_id, feature_key, enabled)
values (current_setting('t.iron')::uuid, 'billing_checkout', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(public.billing_customer_context(current_setting('t.iron')::uuid) ->> 'customer_id', 'cus_1',
  'el dueño ve su cliente del proveedor');
set local role postgres;
update public.tenant_subscriptions set provider_customer_id = null
where tenant_id = current_setting('t.iron')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok($$ select public.billing_customer_context(current_setting('t.iron')::uuid) $$,
  'P0001', 'no_customer', 'sin cliente todavía, no hay portal');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select throws_ok($$ select public.billing_customer_context(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'una clienta no puede');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select throws_ok($$ select public.billing_customer_context(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'la coach de otro negocio tampoco');
set local role anon;
select throws_ok($$ select public.billing_customer_context(current_setting('t.iron')::uuid) $$,
  '42501', null, 'anon no puede');

select * from finish();
rollback;
