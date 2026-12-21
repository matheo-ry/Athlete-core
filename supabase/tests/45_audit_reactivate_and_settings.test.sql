-- =====================================================================
-- Auditoría (parte 2): reactivar clientes (plaza y bloqueo) y guardar ajustes
-- sin pisar cambios. Migración 20261209110000.
-- I es el coach de "Iron" (plan free = 3 plazas); A, B, C y D, clientes.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'client-carla@example.test'),
  ('00000000-0000-4000-8000-0000000000c4', 'client-dani@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.c', '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select set_config('t.d', '{"sub":"00000000-0000-4000-8000-0000000000c4","role":"authenticated"}', true);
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
select set_config('request.jwt.claims', current_setting('t.c'), true);
select public.join_tenant_with_code(current_setting('t.code'));
-- Ana se da de baja; entra Dani y el plan vuelve a estar lleno (B, C y D).
select set_config('request.jwt.claims', current_setting('t.i'), true);
select public.archive_client(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid);
select set_config('request.jwt.claims', current_setting('t.d'), true);
select public.join_tenant_with_code(current_setting('t.code'));

-- ----- Reactivar -----
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok($$ select public.reactivate_client(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid) $$,
  'P0001', 'plan_limit_reached', 'con el plan lleno, reactivar a uno sin prueba da plan_limit_reached');
-- Ana tiene una prueba: no gasta plaza, así que reactivarla no la cuenta.
set local role postgres;
update public.tenant_members set trial_ends_at = now() + interval '7 days'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.ana')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select lives_ok($$ select public.reactivate_client(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid) $$,
  'con el plan lleno, reactivar a quien está en prueba funciona (no ocupa plaza)');
select is((select status from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.ana')::uuid),
  'active', 'y queda de alta');
select throws_ok($$ select public.reactivate_client(current_setting('t.iron')::uuid, gen_random_uuid()) $$,
  'P0001', 'not_found', 'reactivar a quien no es cliente da not_found');
select ok(
  pg_get_functiondef('public.reactivate_client(uuid,uuid)'::regprocedure)
    ~ 'from public\.tenant_members\s+where tenant_id = p_tenant and user_id = p_user and role = ''client''\s+for update;',
  'la fila del miembro se bloquea con for update antes de decidir');

-- ----- Ajustes -----
select lives_ok($$ select public.update_tenant_settings(current_setting('t.iron')::uuid, '{"weight_unit":"lb","zz":1}'::jsonb) $$,
  'el dueño guarda ajustes');
select lives_ok($$ select public.update_tenant_settings(current_setting('t.iron')::uuid, '{"other":true}'::jsonb) $$,
  'y otro cambio después');
set local role postgres;
select is((select settings from public.tenants where id = current_setting('t.iron')::uuid),
  '{"weight_unit":"lb","zz":1,"other":true}'::jsonb,
  'se mezclan en la base de datos: ni el cambio anterior ni lo que la app no conoce se pierden');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok($$ select public.update_tenant_settings(current_setting('t.iron')::uuid, '[1]'::jsonb) $$,
  'P0001', 'invalid_settings', 'algo que no es un objeto no se acepta');
select set_config('request.jwt.claims', current_setting('t.b'), true);
select throws_ok($$ select public.update_tenant_settings(current_setting('t.iron')::uuid, '{"x":1}'::jsonb) $$,
  'P0001', 'not_allowed', 'un cliente no cambia los ajustes');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is((select settings ->> 'x' from public.tenants where id = current_setting('t.iron')::uuid), null,
  'y no cambió nada');

select * from finish();
rollback;
