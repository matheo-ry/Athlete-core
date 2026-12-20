-- =====================================================================
-- Pase para un amigo y @usuario del coach (PR 6.5, migración
-- 20261207100000).
--
-- Usuarios inventados: I es la coach de "Iron" (plan free, 3 plazas) y S
-- su staff; N, la coach de "Norte". Ana y Bruno son clientes de Iron; D
-- (Dora) está dada de baja; T (Tomás) entró con el código de prueba del
-- coach. U, V y W son personas nuevas a las que invitan.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(76);

-- Cuántas filas cambia un UPDATE (con la política de quien llama).
create function pg_temp.upd(p_sql text) returns int language plpgsql as $fn$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end;
$fn$;
grant execute on function pg_temp.upd(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', 'staff-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000d1', 'client-dora@example.test'),
  ('00000000-0000-4000-8000-0000000000e1', 'client-tomas@example.test'),
  ('00000000-0000-4000-8000-0000000000f1', 'friend-uma@example.test'),
  ('00000000-0000-4000-8000-0000000000f2', 'friend-vera@example.test'),
  ('00000000-0000-4000-8000-0000000000f3', 'friend-walt@example.test');
select set_config('t.i',  '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n',  '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.s',  '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select set_config('t.a',  '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b',  '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.d',  '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select set_config('t.t',  '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
select set_config('t.u',  '{"sub":"00000000-0000-4000-8000-0000000000f1","role":"authenticated"}', true);
select set_config('t.v',  '{"sub":"00000000-0000-4000-8000-0000000000f2","role":"authenticated"}', true);
select set_config('t.w',  '{"sub":"00000000-0000-4000-8000-0000000000f3","role":"authenticated"}', true);
select set_config('t.ana',   '00000000-0000-4000-8000-0000000000c1', true);
select set_config('t.bruno', '00000000-0000-4000-8000-0000000000c2', true);
select set_config('t.uma',   '00000000-0000-4000-8000-0000000000f1', true);
select set_config('t.vera',  '00000000-0000-4000-8000-0000000000f2', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
set local role postgres;
select set_config('t.code', (select code from public.tenant_invites
  where tenant_id = current_setting('t.iron')::uuid and is_active and trial_days is null), true);
-- Todavía no hay alta de staff en la app: se crea a mano.
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000b1', 'staff');

-- Ana, Bruno y Dora entran con el código normal; Dora se da de baja.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.b'), true);
select public.join_tenant_with_code(current_setting('t.code'));
select set_config('request.jwt.claims', current_setting('t.d'), true);
select public.join_tenant_with_code(current_setting('t.code'));
-- Tomás, con el código de prueba del coach.
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.coachtrial', public.create_trial_invite(current_setting('t.iron')::uuid, 7), true);
select set_config('request.jwt.claims', current_setting('t.t'), true);
select public.join_tenant_with_code(current_setting('t.coachtrial'));
set local role postgres;
update public.tenant_members set status = 'archived'
where tenant_id = current_setting('t.iron')::uuid and user_id = '00000000-0000-4000-8000-0000000000d1';

-- El seed local puede dejar el borrado de pruebas encendido: se parte de apagado.
set local role postgres;
select private.set_trial_purge(false);

-- ----- 1. Apagado por defecto: sin flag, sin ajuste o sin borrado -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'friend_pass_disabled', 'todo apagado: no se puede crear un pase');
select is(public.get_my_friend_pass(current_setting('t.iron')::uuid) ->> 'allowed', 'false',
  'y la app lo sabe: allowed = false');
select is(public.get_my_friend_pass(current_setting('t.iron')::uuid) -> 'code', 'null'::jsonb,
  'sin código');

set local role postgres;
insert into public.tenant_features (tenant_id, feature_key, enabled)
values (current_setting('t.iron')::uuid, 'friend_pass', true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'friend_pass_disabled', 'solo con el flag: sigue sin poderse');

-- ----- 2. El ajuste: solo el dueño -----
select is(pg_temp.upd($q$update public.tenants set friend_pass_enabled = true where id = current_setting('t.iron')::uuid$q$), 0, 'un cliente no cambia el ajuste');
select set_config('request.jwt.claims', current_setting('t.s'), true);
select is(pg_temp.upd($q$update public.tenants set friend_pass_enabled = true where id = current_setting('t.iron')::uuid$q$), 0, 'ni el staff');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select is(pg_temp.upd($q$update public.tenants set friend_pass_enabled = true where id = current_setting('t.iron')::uuid$q$), 0, 'ni la coach de otro negocio');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(pg_temp.upd($q$update public.tenants set friend_pass_enabled = true where id = current_setting('t.iron')::uuid$q$), 1, 'el dueño sí');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'friend_pass_disabled', 'flag y ajuste, pero sin el borrado de pruebas activo: no se puede');

set local role postgres;
select private.set_trial_purge(true);

-- ----- 3. Quién puede crear -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.t'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'quien está en prueba no puede');
select is(public.get_my_friend_pass(current_setting('t.iron')::uuid) ->> 'allowed', 'false',
  'y en la app, allowed = false');
select set_config('request.jwt.claims', current_setting('t.d'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'quien está dada de baja no puede');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'alguien de otro negocio no puede');
select set_config('request.jwt.claims', current_setting('t.s'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'el staff tampoco (solo clientes)');
select throws_ok($$ select public.get_my_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'not_allowed', 'y no ve el estado del pase de un cliente');
set local role anon;
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  '42501', null, 'anon no puede crear');
select throws_ok($$ select public.get_my_friend_pass(current_setting('t.iron')::uuid) $$,
  '42501', null, 'ni leer');

-- ----- 4. Crear el pase -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select set_config('t.pass1', public.create_friend_pass(current_setting('t.iron')::uuid), true);
select is(char_length(current_setting('t.pass1')), 8, 'Ana crea su pase y recibe un código');
select is(public.get_my_friend_pass(current_setting('t.iron')::uuid) ->> 'code',
  current_setting('t.pass1'), 'get_my_friend_pass lo devuelve, solo a ella');
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'pass_already_active', 'solo un pase activo por cliente');
set local role postgres;
select is((select trial_days::int || '/' || is_friend_pass::text || '/' || (invited_by = current_setting('t.ana')::uuid)::text
           from public.tenant_invites where code = current_setting('t.pass1')),
  '7/true/true', 'el pase es de 7 días, está marcado y apunta a quien invitó');

-- ----- 5. Los pases y el código de prueba del coach no se pisan -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select public.create_trial_invite(current_setting('t.iron')::uuid, 8);
select public.regenerate_invite_code(current_setting('t.iron')::uuid);
select is((select is_active from public.tenant_invites where code = current_setting('t.pass1')), true,
  'crear el código de prueba y regenerar el normal no apagan el pase');
select is((select count(*)::int from public.tenant_invites
           where tenant_id = current_setting('t.iron')::uuid and is_active and trial_days is not null
             and not is_friend_pass), 1,
  'y el coach sigue teniendo un solo código de prueba suyo');
select is((select count(*)::int from public.tenant_invites where is_friend_pass), 1,
  'el dueño puede ver el pase (para saber quién invitó)');

-- ----- 6. Privacidad entre clientes -----
select set_config('request.jwt.claims', current_setting('t.b'), true);
select is((select count(*)::int from public.tenant_invites), 0, 'un cliente no lee códigos ni pases de nadie');
select is(public.get_my_friend_pass(current_setting('t.iron')::uuid) -> 'code', 'null'::jsonb,
  'Bruno no ve el código de Ana');
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and invited_by is not null), 0,
  'ni quién invitó a quién');

-- ----- 7. Vista previa y canje -----
select set_config('request.jwt.claims', current_setting('t.u'), true);
select is(public.preview_invite(current_setting('t.pass1')) ->> 'trial_days', '7',
  'la vista previa de un pase dice prueba de 7 días');
select is(public.join_tenant_with_code(current_setting('t.pass1')) ->> 'status', 'joined',
  'Uma entra con el pase');
set local role postgres;
select is((select (trial_ends_at between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour')::text
                  || '/' || (invited_by = current_setting('t.ana')::uuid)::text
           from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.uma')::uuid),
  'true/true', 'entra con la prueba a 7 días y apuntada a quien la invitó');
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and role = 'client' and status = 'active'
             and trial_ends_at is null), 2,
  'no gasta plaza');
select is((select count(*)::int from public.trial_usages
           where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.uma')::uuid), 1,
  'y queda apuntado que esta cuenta ya probó');
select is((select (not is_active)::text || '/' || (used_at is not null)::text
           from public.tenant_invites where code = current_setting('t.pass1')),
  'true/true', 'el pase queda gastado');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is(public.join_tenant_with_code(current_setting('t.pass1')) ->> 'status', 'invalid_code',
  'un segundo canje del mismo pase falla');

-- ----- 8. Un pase a la vez y uno usado cada 30 días -----
select set_config('request.jwt.claims', current_setting('t.a'), true);
select throws_ok($$ select public.create_friend_pass(current_setting('t.iron')::uuid) $$,
  'P0001', 'pass_limit_reached', 'con uno usado hace menos de 30 días no puede crear otro');
select is(public.get_my_friend_pass(current_setting('t.iron')::uuid) ->> 'allowed', 'true',
  'sigue permitido, pero la app recibe cuándo podrá');
select isnt(public.get_my_friend_pass(current_setting('t.iron')::uuid) ->> 'next_available_at', null,
  'next_available_at');
set local role postgres;
update public.tenant_invites set used_at = now() - interval '31 days'
where code = current_setting('t.pass1');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select set_config('t.pass2', public.create_friend_pass(current_setting('t.iron')::uuid), true);
select is(char_length(current_setting('t.pass2')), 8, 'pasados 30 días, Ana puede crear otro');

-- ----- 9. Quien ya es miembro no lo gasta; quien ya probó, tampoco -----
select set_config('request.jwt.claims', current_setting('t.b'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'already_member',
  'un cliente que ya es del negocio no gasta el pase');
select set_config('request.jwt.claims', current_setting('t.i'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'own_business',
  'el dueño tampoco');
select set_config('request.jwt.claims', current_setting('t.u'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'already_member',
  'Uma, en prueba, no lo gasta');
set local role postgres;
delete from public.tenant_members
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.uma')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.u'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'trial_already_used',
  'quien ya probó con este coach no vuelve a probar con un pase');
select is((select is_active from public.tenant_invites where code = current_setting('t.pass2')), null,
  'un cliente sigue sin leer los pases (se comprueba con postgres abajo)');
set local role postgres;
select is((select is_active from public.tenant_invites where code = current_setting('t.pass2')), true,
  'y ninguno de esos intentos gastó el pase');

-- ----- 10. El pase deja de valer: ajuste, flag, borrado y quien invitó -----
update public.tenants set friend_pass_enabled = false where id = current_setting('t.iron')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is(public.preview_invite(current_setting('t.pass2')) ->> 'status', 'invalid_code',
  'con el ajuste apagado, la vista previa dice código no válido');
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'invalid_code',
  'y no se puede entrar');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is(public.get_my_friend_pass(current_setting('t.iron')::uuid) -> 'code', 'null'::jsonb,
  'Ana tampoco lo ve ya');
set local role postgres;
update public.tenants set friend_pass_enabled = true where id = current_setting('t.iron')::uuid;
update public.tenant_features set enabled = false
where tenant_id = current_setting('t.iron')::uuid and feature_key = 'friend_pass';
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'invalid_code',
  'con el flag apagado, sin valor');
set local role postgres;
update public.tenant_features set enabled = true
where tenant_id = current_setting('t.iron')::uuid and feature_key = 'friend_pass';
select private.set_trial_purge(false);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'invalid_code',
  'con el borrado de pruebas apagado, sin valor');
set local role postgres;
select private.set_trial_purge(true);
update public.tenant_members set status = 'archived'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.ana')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'invalid_code',
  'dada de baja quien invitó, sin valor');
set local role postgres;
update public.tenant_members set status = 'active'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.ana')::uuid;
update public.tenant_members set trial_ends_at = now() + interval '3 days'
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.ana')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'invalid_code',
  'si quien invitó está en prueba, sin valor');
set local role postgres;
update public.tenant_members set trial_ends_at = null
where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.ana')::uuid;
update public.tenants set status = 'suspended' where id = current_setting('t.iron')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'invalid_code',
  'con el negocio suspendido, sin valor');
set local role postgres;
update public.tenants set status = 'active' where id = current_setting('t.iron')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is(public.join_tenant_with_code(current_setting('t.pass2')) ->> 'status', 'joined',
  'y con todo en orden, Vera sí entra: nada de lo anterior gastó el pase');

-- ----- 11. Purga, exportación y borrado de cuenta (D-fase6-16) -----
set local role postgres;
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and invited_by = current_setting('t.ana')::uuid), 1,
  'Vera está apuntada como invitada de Ana');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select is((public.export_my_data() -> 'friend_passes' -> 0 ->> 'is_active'), 'false',
  'la exportación de Ana lleva sus pases');
select is((public.export_my_data() ->> 'friends_invited')::int, 1, 'y a cuántos invitó');
select is((public.export_my_data() -> 'friend_passes' -> 0) ? 'code', false,
  'sin el código, que es un secreto de acceso');
select set_config('request.jwt.claims', current_setting('t.v'), true);
select is((public.export_my_data() -> 'spaces' -> 0 ->> 'came_with_friend_pass'), 'true',
  'y la de Vera, que entró con un pase');
set local role postgres;
-- Un pase nuevo de Ana, sin gastar, y la purga de Ana en Iron.
update public.tenant_invites set used_at = now() - interval '40 days'
where invited_by = current_setting('t.ana')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select set_config('t.pass3', public.create_friend_pass(current_setting('t.iron')::uuid), true);
set local role postgres;
select private.purge_member_data(current_setting('t.iron')::uuid, current_setting('t.ana')::uuid);
select is((select is_active::text || '/' || coalesce(invited_by::text, 'null')
           from public.tenant_invites where code = current_setting('t.pass3')),
  'false/null', 'purgar a quien invitó apaga su pase y vacía invited_by');
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and invited_by is not null), 0,
  'y nadie queda apuntado como invitado suyo');
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.vera')::uuid), 1,
  'Vera sigue en el negocio');
select is((select count(*)::int from public.tenant_invites
           where tenant_id = current_setting('t.iron')::uuid and invited_by = current_setting('t.ana')::uuid), 0,
  'ningún pase conserva el uuid de Ana');

-- Borrar la cuenta de otra clienta que invitó (Bruno) hace lo mismo.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.b'), true);
select set_config('t.pass4', public.create_friend_pass(current_setting('t.iron')::uuid), true);
select set_config('request.jwt.claims', current_setting('t.w'), true);
select is(public.join_tenant_with_code(current_setting('t.pass4')) ->> 'status', 'joined', 'Walt entra con el pase de Bruno');
select set_config('request.jwt.claims', current_setting('t.b'), true);
select public.delete_my_account();
set local role postgres;
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and invited_by is not null), 0,
  'borrar la cuenta de quien invitó vacía invited_by de sus invitados');
select is((select count(*)::int from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid and user_id = current_setting('t.bruno')::uuid), 0,
  'y Bruno ya no está');

-- ----- 12. @usuario del coach -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok($$ update public.tenants set instagram_handle = 'con espacios'
                    where id = current_setting('t.iron')::uuid $$,
  '23514', null, 'un @usuario con espacios no vale');
select lives_ok($$ update public.tenants set instagram_handle = 'iron.lab_01'
                   where id = current_setting('t.iron')::uuid $$, 'el dueño lo pone');
select set_config('request.jwt.claims', current_setting('t.s'), true);
select is((select instagram_handle from public.tenants where id = current_setting('t.iron')::uuid),
  'iron.lab_01', 'los miembros del negocio lo leen');
select is(pg_temp.upd($q$update public.tenants set instagram_handle = 'otro' where id = current_setting('t.iron')::uuid$q$), 0, 'el staff no lo cambia');
select set_config('request.jwt.claims', current_setting('t.w'), true);
select is((select instagram_handle from public.tenants where id = current_setting('t.iron')::uuid),
  'iron.lab_01', 'quien está en prueba también lo lee');
select is(pg_temp.upd($q$update public.tenants set instagram_handle = 'otro' where id = current_setting('t.iron')::uuid$q$), 0, 'y no lo cambia');
select set_config('request.jwt.claims', current_setting('t.n'), true);
select is((select count(*)::int from public.tenants where id = current_setting('t.iron')::uuid), 0,
  'otro negocio no lo lee');

-- El coach de otro negocio no ve pases ni quién invitó.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.n'), true);
select is((select count(*)::int from public.tenant_invites
  where tenant_id = current_setting('t.iron')::uuid), 0,
  'el coach de otro negocio no lee invitaciones de Iron');
select is((select count(*)::int from public.tenant_invites
  where is_friend_pass or invited_by is not null), 0,
  'el coach de otro negocio no ve pases ni invited_by');
select is((select count(*)::int from public.tenant_members
  where tenant_id = current_setting('t.iron')::uuid), 0,
  'el coach de otro negocio no lee miembros de Iron');

-- Un pase sin días de prueba no existe.
set local role postgres;
select throws_ok(
  format($$ insert into public.tenant_invites (code, tenant_id, created_by, is_friend_pass)
            values ('PASEMALO', %L, '00000000-0000-4000-8000-0000000000a1', true) $$,
         current_setting('t.iron')),
  '23514', null, 'un pase sin trial_days no se puede guardar');

select * from finish();
rollback;
