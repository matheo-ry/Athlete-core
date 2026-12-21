-- =====================================================================
-- Auditoría: client_access_state. Migración 20261209150000.
-- I es el coach de "Iron"; A, clienta de Iron; B, cliente que se va.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'client-carla@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.x', '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);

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

select is(public.client_access_state(current_setting('t.iron')::uuid), 'active', 'un cliente de alta: active');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(public.client_access_state(current_setting('t.iron')::uuid), 'none', 'la coach no es cliente: none');
select set_config('request.jwt.claims', current_setting('t.x'), true);
select is(public.client_access_state(current_setting('t.iron')::uuid), 'none', 'quien no es de ese negocio: none');
select set_config('request.jwt.claims', current_setting('t.b'), true);
select public.leave_coach(current_setting('t.iron')::uuid);
select is(public.client_access_state(current_setting('t.iron')::uuid), 'none', 'quien se fue: none (no es pausa)');

-- Con el negocio suspendido, A sigue siendo cliente de alta pero sin acceso.
set local role postgres;
update public.tenants set status = 'suspended' where id = current_setting('t.iron')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is(public.client_access_state(current_setting('t.iron')::uuid), 'paused', 'negocio suspendido: paused');
select throws_ok($$ insert into public.client_exercise_setups (tenant_id, client_id, exercise_id, setup)
  values (current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000c1', gen_random_uuid(), 'x') $$,
  '42501', null, 'y el RLS sigue rechazando la escritura del set-up (nada se relaja)');
set local role postgres;
update public.tenants set status = 'active' where id = current_setting('t.iron')::uuid;
update public.tenant_members set trial_ends_at = now() - interval '1 day'
where tenant_id = current_setting('t.iron')::uuid and user_id = '00000000-0000-4000-8000-0000000000c1';
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is(public.client_access_state(current_setting('t.iron')::uuid), 'paused', 'prueba terminada: paused');

select * from finish();
rollback;
