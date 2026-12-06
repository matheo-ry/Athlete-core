-- =====================================================================
-- Deuda del borrado de pruebas (migración 20261206140000): la fecha de
-- encendido sigue al interruptor, el plazo se reinicia si el negocio se
-- suspende otra vez, y quien contrata con la prueba caducada hace más de
-- 7 días no se borra.
--
-- Usuarios inventados: I es la coach de "Iron". E tiene una prueba
-- acabada hace 10 días y C, otra acabada hace 10 días que contratará.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(20);

-- Sin depender de lo que haya en la base.
update public.tenant_members set trial_ends_at = null where trial_ends_at is not null;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000e1', 'trial-expired@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'trial-converts@example.test');
select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.e', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
select set_config('t.c', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('t.trial', public.create_trial_invite(current_setting('t.iron')::uuid, 7), true);
set local role postgres;
select set_config('t.code', (select code from public.tenant_invites
  where tenant_id = current_setting('t.iron')::uuid and is_active and trial_days is null), true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.e'), true);
select public.join_tenant_with_code(current_setting('t.trial'));
select set_config('request.jwt.claims', current_setting('t.c'), true);
select public.join_tenant_with_code(current_setting('t.trial'));
set local role postgres;
set local request.jwt.claims to '{}';

-- Datos de E, para ver si se borran (un entreno basta).
create function pg_temp.has_data(p_user uuid) returns boolean language sql as $fn$
  select exists (select 1 from public.tenant_members
                 where tenant_id = current_setting('t.iron')::uuid and user_id = p_user)
$fn$;
update public.tenant_members set trial_ends_at = now() - interval '10 days'
where tenant_id = current_setting('t.iron')::uuid
  and user_id in ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000c1');

-- ----- 1. enabled_at sigue al interruptor, también con UPDATE a mano -----
delete from private.trial_purge_settings;
insert into private.trial_purge_settings (id, is_enabled) values (true, true);
select ok((select enabled_at from private.trial_purge_settings) between now() - interval '1 minute' and now(),
  'un INSERT encendido pone enabled_at');

update private.trial_purge_settings set is_enabled = false;
select is((select enabled_at from private.trial_purge_settings), null,
  'apagar con UPDATE quita enabled_at');
select is(private.purge_expired_trials(), 0, 'apagado no borra');

update private.trial_purge_settings set is_enabled = true;
select ok((select enabled_at from private.trial_purge_settings) between now() - interval '1 minute' and now(),
  'volver a encender con UPDATE pone enabled_at de nuevo');
select is(private.purge_expired_trials(), 0,
  'volver a encender no se lleva lo atrasado: 7 días desde ahora');

-- Seguir encendido conserva la fecha.
update private.trial_purge_settings set enabled_at = now() - interval '30 days';
select ok((select enabled_at from private.trial_purge_settings) < now() - interval '29 days',
  'una fecha puesta a mano con el borrado ya encendido se respeta');
update private.trial_purge_settings set updated_at = now();
select ok((select enabled_at from private.trial_purge_settings) < now() - interval '29 days',
  'y tocar otra columna no la cambia');
select private.set_trial_purge(true);
select ok((select enabled_at from private.trial_purge_settings) < now() - interval '29 days',
  'set_trial_purge con el borrado ya encendido tampoco');

-- Apagar y encender otra vez reinicia el plazo, aunque la fecha antigua ya diera paso.
select private.set_trial_purge(false);
select private.set_trial_purge(true);
select is(private.purge_expired_trials(), 0, 'apagar y encender reinicia el plazo');
update private.trial_purge_settings set enabled_at = now() - interval '30 days';

-- ----- 2. Suspender por segunda vez reinicia el plazo -----
update public.tenants set status = 'suspended' where id = current_setting('t.iron')::uuid;
update public.tenants set status = 'active' where id = current_setting('t.iron')::uuid;
select ok((select resumed_at from public.tenants where id = current_setting('t.iron')::uuid)
          between now() - interval '1 minute' and now(), 'al volver, resumed_at es hoy');
-- Lo ponemos 20 días atrás: el plazo de la primera suspensión ya pasó.
update public.tenants set resumed_at = now() - interval '20 days'
where id = current_setting('t.iron')::uuid;
update public.tenants set status = 'canceled' where id = current_setting('t.iron')::uuid;
update public.tenants set status = 'past_due' where id = current_setting('t.iron')::uuid;
select ok((select resumed_at from public.tenants where id = current_setting('t.iron')::uuid) > now() - interval '1 minute',
  'cancelado y de vuelta (past_due): resumed_at se actualiza');
select is(private.purge_expired_trials(), 0, 'la segunda vez, otros 7 días completos');
select is((select private.trial_purge_due(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000e1') > now() + interval '6 days'),
  true, 'el plazo vuelve a ser de unos 7 días');
-- Pasa el plazo de la segunda vez.
update public.tenants set resumed_at = now() - interval '8 days'
where id = current_setting('t.iron')::uuid;

-- ----- 3. Contratar con la prueba caducada hace más de 7 días -----
-- Esta noche C ya sería borrado (10 días); antes de que corra el borrado, contrata.
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.c'), true);
select is(public.join_tenant_with_code(current_setting('t.code')) ->> 'status', 'joined',
  'con la prueba caducada hace 10 días y su fila aún ahí, contrata con el código normal');
set local role postgres;
set local request.jwt.claims to '{}';
select is((select trial_ends_at from public.tenant_members
           where tenant_id = current_setting('t.iron')::uuid
             and user_id = '00000000-0000-4000-8000-0000000000c1'), null,
  'ya no está en prueba');
select is(private.trial_purge_due(current_setting('t.iron')::uuid, '00000000-0000-4000-8000-0000000000c1'), null,
  'y no tiene fecha de borrado');
select is(private.purge_expired_trials(), 1, 'el borrado se lleva solo a E, la que no contrató');
select ok(pg_temp.has_data('00000000-0000-4000-8000-0000000000c1'), 'C sigue con todo lo suyo');
select ok(not pg_temp.has_data('00000000-0000-4000-8000-0000000000e1'), 'y E ya no está');
select is(private.purge_expired_trials(), 0, 'una segunda pasada no borra nada más');

select * from finish();
rollback;
