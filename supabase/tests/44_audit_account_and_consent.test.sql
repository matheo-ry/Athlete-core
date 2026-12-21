-- =====================================================================
-- Auditoría (parte 1): borrar la cuenta con una suscripción de pago viva y
-- consentimiento de salud al dejar al coach. Migración 20261209100000.
-- I es el coach de "Iron"; A y B, clientes con peso y consentimiento.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.ana',   '00000000-0000-4000-8000-0000000000c1', true);
select set_config('t.bruno', '00000000-0000-4000-8000-0000000000c2', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
set local role postgres;
select set_config('t.code',
  (select code from public.tenant_invites where tenant_id = current_setting('t.iron')::uuid and is_active), true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.b'), true);
select public.join_tenant_with_code(current_setting('t.code'));
set local role postgres;
insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
select current_setting('t.iron')::uuid, u, now(), 'test-1'
from unnest(array[current_setting('t.ana')::uuid, current_setting('t.bruno')::uuid]) u;
insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
select current_setting('t.iron')::uuid, u, current_date, 70
from unnest(array[current_setting('t.ana')::uuid, current_setting('t.bruno')::uuid]) u;
insert into public.body_measurements (tenant_id, user_id, measured_on, kind, value_cm)
select current_setting('t.iron')::uuid, u, current_date, 'waist', 80
from unnest(array[current_setting('t.ana')::uuid, current_setting('t.bruno')::uuid]) u;

-- ----- Dejar al coach: nada se borra, pero el coach deja de ver su salud -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.body_weights), 2, 'el coach lee el peso de sus dos clientes');
select is((select count(*)::int from public.health_consents), 2, 'y ve los dos consentimientos');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.leave_coach(current_setting('t.iron')::uuid);
set local role postgres;
select is((select count(*)::int from public.body_weights where user_id = current_setting('t.ana')::uuid)
        + (select count(*)::int from public.body_measurements where user_id = current_setting('t.ana')::uuid)
        + (select count(*)::int from public.health_consents
           where user_id = current_setting('t.ana')::uuid and withdrawn_at is null),
  3, 'al dejar al coach no se borra ni se retira nada (D-055: se guarda por si vuelve)');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.body_weights where user_id = current_setting('t.ana')::uuid), 0,
  'pero el coach ya no lee el peso de A');
select is((select count(*)::int from public.health_consents where user_id = current_setting('t.ana')::uuid), 0,
  'ni ve su consentimiento como dado');
select is((select count(*)::int from public.body_weights), 1, 'y sigue leyendo el de B');

-- B sigue con consentimiento, pero lo dan de baja: el coach ya no ve su peso.
set local role postgres;
update public.tenant_members set status = 'archived'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.bruno')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.body_weights), 0,
  'con el cliente dado de baja, el coach no lee su peso aunque el consentimiento siga');
select is((select count(*)::int from public.body_measurements), 0, 'ni sus medidas');

-- ----- Borrar la cuenta con una suscripción viva -----
set local role postgres;
update public.tenant_subscriptions set status = 'active', cancel_at_period_end = false
where tenant_id = current_setting('t.iron')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok($$ select public.delete_my_account() $$, 'P0001', 'owner_has_active_subscription',
  'con una suscripción activa, no se puede borrar la cuenta');
set local role postgres;
update public.tenant_subscriptions set status = 'past_due' where tenant_id = current_setting('t.iron')::uuid;
set local role authenticated;
select throws_ok($$ select public.delete_my_account() $$, 'P0001', 'owner_has_active_subscription',
  'con el pago pendiente tampoco');
select is((select count(*)::int from public.tenants where id = current_setting('t.iron')::uuid), 1,
  'y el negocio sigue ahí');
set local role postgres;
update public.tenant_subscriptions set cancel_at_period_end = true where tenant_id = current_setting('t.iron')::uuid;
set local role authenticated;
select lives_ok($$ select public.delete_my_account() $$,
  'con la cancelación ya pedida para el fin del periodo, sí se puede borrar');

select * from finish();
rollback;
