-- =====================================================================
-- public.clients_trained_before (migración 20261208120000): el radar de
-- abandono. Usuarios inventados: A es la coach de "Alfa" con los clientes
-- C1 (entrenó hace meses), C2 (solo un entreno sin cerrar) y C3 (entrenó
-- hace poco); B es la coach de "Beta" con el cliente C4.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-alfa@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-beta@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-1@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-2@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'client-3@example.test'),
  ('00000000-0000-4000-8000-0000000000c4', 'client-4@example.test'),
  ('00000000-0000-4000-8000-0000000000c5', 'client-5@example.test');
select set_config('t.a',  '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.b',  '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.c1', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.c5', '{"sub":"00000000-0000-4000-8000-0000000000c5","role":"authenticated"}', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select set_config('t.alfa', public.create_tenant('Alfa', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.b'), true);
select set_config('t.beta', public.create_tenant('Beta', 'test-terms')::text, true);
set local role postgres;
insert into public.tenant_members (tenant_id, user_id, role) values
  (current_setting('t.alfa')::uuid, '00000000-0000-4000-8000-0000000000c1', 'client'),
  (current_setting('t.alfa')::uuid, '00000000-0000-4000-8000-0000000000c2', 'client'),
  (current_setting('t.alfa')::uuid, '00000000-0000-4000-8000-0000000000c3', 'client'),
  (current_setting('t.alfa')::uuid, '00000000-0000-4000-8000-0000000000c5', 'client'),
  (current_setting('t.beta')::uuid, '00000000-0000-4000-8000-0000000000c4', 'client');

-- Cuatro entrenos de C1, todos viejos (uno solo bastaría): la función da UNA fila por cliente.
-- (C5 es un cliente nuevo de Alfa sin ningún entreno.)
insert into public.workouts (id, tenant_id, client_id, day_number, performed_on, started_at,
                             last_changed_at, closed_at, close_reason)
select gen_random_uuid(), current_setting('t.alfa')::uuid, '00000000-0000-4000-8000-0000000000c1',
       1, current_date - 200 - n, now() - interval '200 days' - n * interval '1 day',
       now() - interval '200 days' - n * interval '1 day',
       now() - interval '200 days' - n * interval '1 day' + interval '1 hour', 'completed'
from generate_series(1, 4) n;
-- C2: un entreno viejo SIN cerrar (no cuenta).
insert into public.workouts (id, tenant_id, client_id, day_number, performed_on, started_at, last_changed_at)
values (gen_random_uuid(), current_setting('t.alfa')::uuid, '00000000-0000-4000-8000-0000000000c2',
        1, current_date - 100, now() - interval '100 days', now() - interval '100 days');
-- C3: solo uno reciente (de ayer).
insert into public.workouts (id, tenant_id, client_id, day_number, performed_on, started_at,
                             last_changed_at, closed_at, close_reason)
values (gen_random_uuid(), current_setting('t.alfa')::uuid, '00000000-0000-4000-8000-0000000000c3',
        1, current_date - 1, now() - interval '1 day', now() - interval '1 day',
        now() - interval '1 day' + interval '1 hour', 'completed');
-- C3 también tiene uno viejo: ha vuelto a entrenar, así que no es un inactivo.
insert into public.workouts (id, tenant_id, client_id, day_number, performed_on, started_at,
                             last_changed_at, closed_at, close_reason)
values (gen_random_uuid(), current_setting('t.alfa')::uuid, '00000000-0000-4000-8000-0000000000c3',
        1, current_date - 150, now() - interval '150 days', now() - interval '150 days',
        now() - interval '150 days' + interval '1 hour', 'completed');
-- C4, de otro negocio, también viejo.
insert into public.workouts (id, tenant_id, client_id, day_number, performed_on, started_at,
                             last_changed_at, closed_at, close_reason)
values (gen_random_uuid(), current_setting('t.beta')::uuid, '00000000-0000-4000-8000-0000000000c4',
        1, current_date - 300, now() - interval '300 days', now() - interval '300 days',
        now() - interval '300 days' + interval '1 hour', 'completed');

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((select array_agg(c order by c) from public.clients_trained_before(
             current_setting('t.alfa')::uuid, current_date - 84) c),
  array['00000000-0000-4000-8000-0000000000c1']::uuid[],
  'la coach de Alfa ve solo a C1: una fila por cliente, sin el entreno sin cerrar ni el reciente');
select is((select count(*)::int from public.clients_trained_before(
             current_setting('t.alfa')::uuid, current_date - 1000)), 0,
  'con una fecha anterior a todo, nadie');
select is((select count(*)::int from public.clients_trained_before(
             current_setting('t.alfa')::uuid, current_date + 1)), 2,
  'y con una fecha posterior, los dos con algún entreno cerrado (C1 y C3)');
select is((select count(*)::int from public.clients_trained_before(
             current_setting('t.beta')::uuid, current_date - 84)), 0,
  'la coach de Alfa no ve nada del negocio Beta (RLS)');

select set_config('request.jwt.claims', current_setting('t.b'), true);
select is((select count(*)::int from public.clients_trained_before(
             current_setting('t.alfa')::uuid, current_date - 84)), 0,
  'ni la de Beta, el de Alfa');
select is((select count(*)::int from public.clients_trained_before(
             current_setting('t.beta')::uuid, current_date - 84)), 1,
  'pero sí el suyo');

select set_config('request.jwt.claims', current_setting('t.c1'), true);
select is((select count(*)::int from public.clients_trained_before(
             current_setting('t.alfa')::uuid, current_date - 84)), 1,
  'un cliente solo se ve a sí mismo (C1, con entrenos viejos)');
-- Un cliente SIN entrenos viejos no ve a nadie: demuestra que el RLS filtra de verdad.
select set_config('request.jwt.claims', current_setting('t.c5'), true);
select is((select count(*)::int from public.clients_trained_before(
             current_setting('t.alfa')::uuid, current_date - 84)), 0,
  'un cliente sin entrenos viejos no ve a C1 ni a nadie (RLS)');

set local role anon;
select throws_ok($$ select public.clients_trained_before(current_setting('t.alfa')::uuid, current_date) $$,
  '42501', null, 'sin sesión no se puede llamar');

select * from finish();
rollback;
