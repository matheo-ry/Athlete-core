-- =====================================================================
-- Auditoría: un cliente dado de baja lee su propia fila de consentimiento de salud;
-- el coach no. Migración 20261209140000.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);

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
from unnest(array['00000000-0000-4000-8000-0000000000c1'::uuid, '00000000-0000-4000-8000-0000000000c2'::uuid]) u;

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.leave_coach(current_setting('t.iron')::uuid);
select is((select count(*)::int from public.health_consents), 1,
  'A, que dejó al coach, sigue leyendo su propia fila de consentimiento');
select is((select withdrawn_at from public.health_consents), null, 'y ve que sigue vigente');
select set_config('request.jwt.claims', current_setting('t.b'), true);
select is((select count(*)::int from public.health_consents), 1, 'B (de alta) lee la suya y no la de A');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.health_consents), 1,
  'el coach ve solo el consentimiento de B, que está de alta');
select is((select count(*)::int from public.health_consents where user_id = '00000000-0000-4000-8000-0000000000c1'), 0,
  'y nada del de A, que se fue');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select count(*)::int from public.health_consents where user_id = '00000000-0000-4000-8000-0000000000c2'), 0,
  'A no ve el consentimiento de nadie más');

select * from finish();
rollback;
