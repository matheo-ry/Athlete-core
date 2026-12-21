-- =====================================================================
-- Auditoría (parte 3): list_tenant_members. Migración 20261209120000.
-- I es el coach de "Iron"; N, la de "Norte"; A, clienta de Iron.
-- Además, 1.200 clientes de relleno: la función devuelve todas las filas (la
-- lectura por páginas es de la app) y en un orden estable.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
update public.profiles set display_name = 'Ana' where user_id = '00000000-0000-4000-8000-0000000000c1';

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
set local role postgres;
select set_config('t.code',
  (select code from public.tenant_invites where tenant_id = current_setting('t.iron')::uuid and is_active), true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code'));

-- ----- El coach ve a todos con su nombre -----
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.list_tenant_members(current_setting('t.iron')::uuid)), 2,
  'el coach lista a la coach y a la clienta');
select is((select display_name from public.list_tenant_members(current_setting('t.iron')::uuid)
           where role = 'client'), 'Ana', 'con el nombre del perfil, unido en el servidor');
select is((select role from public.list_tenant_members(current_setting('t.iron')::uuid) limit 1), 'owner',
  'ordenados por alta: primero quien creó el negocio');

-- ----- Aislamiento: el RLS de siempre -----
select set_config('request.jwt.claims', current_setting('t.n'), true);
select is((select count(*)::int from public.list_tenant_members(current_setting('t.iron')::uuid)), 0,
  'otra coach no ve a nadie de Iron');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select count(*)::int from public.list_tenant_members(current_setting('t.iron')::uuid)
           where user_id <> '00000000-0000-4000-8000-0000000000c1'), 0,
  'una clienta no ve a los demás miembros');

-- ----- Más de 1.000 miembros -----
set local role postgres;
insert into auth.users (id, email)
select ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid, 'bulk' || g || '@example.test'
from generate_series(1, 1200) g;
insert into public.tenant_members (tenant_id, user_id, role, status, created_at)
select current_setting('t.iron')::uuid, ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid,
       'client', 'archived', now() + (g || ' seconds')::interval
from generate_series(1, 1200) g;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select count(*)::int from public.list_tenant_members(current_setting('t.iron')::uuid)), 1202,
  'con 1.200 clientes más, la función devuelve todas las filas');
select is((select count(*)::int from (
             select user_id from public.list_tenant_members(current_setting('t.iron')::uuid)
             offset 1000 limit 1000) page), 202,
  'y se leen por páginas (la segunda trae el resto)');
select is((select user_id::text from public.list_tenant_members(current_setting('t.iron')::uuid) offset 1201 limit 1),
  '00000000-0000-4000-9000-000000001200', 'el orden es estable: la última es la de más reciente');
select is((select count(*)::int from (
             select user_id from public.list_tenant_members(current_setting('t.iron')::uuid)
             group by user_id having count(*) > 1) d), 0, 'sin filas repetidas entre páginas');

select * from finish();
rollback;
