-- =====================================================================
-- El paso de 'studio' a 'max' de la migración 20261206110000 (PR 5.14).
--
-- La migración ya se aplicó al crear la base, así que no hay negocios en
-- 'studio' ni se puede repetir entera. Aquí se repiten SOLO sus tres
-- sentencias de datos (el aviso, la suscripción y el negocio) sobre un
-- negocio puesto a mano en 'studio', y se comprueba lo que promete: nadie
-- pierde plazas y queda su billing.plan_changed. Si esas sentencias cambian
-- en la migración, hay que cambiarlas aquí (D-5.14-2).
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-studio@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-pro@example.test');
select set_config('t.s', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.p', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.s'), true);
select set_config('t.studio', public.create_tenant('Studio', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.p'), true);
select set_config('t.pro', public.create_tenant('Pro', 'test-terms')::text, true);
set local role postgres;

-- Antes de la migración, 'studio' no tenía límite; un negocio con muchos clientes.
update public.plans set max_clients = null where key = 'studio';
update public.tenants set plan = 'studio' where id = current_setting('t.studio')::uuid;
update public.tenant_subscriptions set plan = 'studio' where tenant_id = current_setting('t.studio')::uuid;
update public.tenants set plan = 'pro' where id = current_setting('t.pro')::uuid;
select is((select max_clients from public.plans where key = 'studio'), null,
  'punto de partida: studio sin límite');

-- Las sentencias de datos de la migración, tal cual.
insert into public.audit_log (tenant_id, actor_id, action, meta)
select t.id, null, 'billing.plan_changed', jsonb_build_object('from', 'studio', 'to', 'max')
from public.tenants t
where t.plan = 'studio';
update public.tenant_subscriptions set plan = 'max' where plan = 'studio';
update public.tenants set plan = 'max' where plan = 'studio';
update public.plans set max_clients = 100 where key = 'studio';

select is((select plan from public.tenants where id = current_setting('t.studio')::uuid), 'max',
  'el negocio de studio pasa a max');
select is((select plan from public.tenant_subscriptions where tenant_id = current_setting('t.studio')::uuid),
  'max', 'y su suscripción');
select is((select max_clients from public.plans p join public.tenants t on t.plan = p.key
           where t.id = current_setting('t.studio')::uuid), 500,
  'con 500 plazas: ni uno de los que no tenía límite pierde plazas');
select is(
  (select meta from public.audit_log
   where tenant_id = current_setting('t.studio')::uuid and action = 'billing.plan_changed'),
  '{"from": "studio", "to": "max"}'::jsonb, 'queda billing.plan_changed con el plan anterior y el nuevo');
select is((select count(*)::int from public.audit_log
           where tenant_id = current_setting('t.pro')::uuid and action = 'billing.plan_changed'), 0,
  'un negocio de otro plan no recibe ningún cambio');
select is((select plan from public.tenants where id = current_setting('t.pro')::uuid), 'pro',
  'y sigue en su plan');
select is((select max_clients from public.plans where key = 'studio'), 100,
  'studio queda con 100 plazas, ya con límite');

select * from finish();
rollback;
