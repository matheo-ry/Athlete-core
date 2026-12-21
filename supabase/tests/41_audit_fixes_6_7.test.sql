-- =====================================================================
-- Arreglos de la auditoría de las Fases 6 y 7 (migración 20261208110000).
-- Usuarios inventados: P es la coach de "Pro" y A, una clienta.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(8);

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
  ('00000000-0000-4000-8000-0000000000a1', 'coach-pro@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test');
select set_config('t.p', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select set_config('t.pro', public.create_tenant('Pro', 'test-terms')::text, true);
set local role postgres;
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.pro')::uuid, '00000000-0000-4000-8000-0000000000c1', 'client');

-- ----- 1. Purgar borra también quién creó el pase -----
insert into public.tenant_invites
  (code, tenant_id, created_by, trial_days, is_friend_pass, invited_by)
values ('PASSAUDT', current_setting('t.pro')::uuid, '00000000-0000-4000-8000-0000000000c1',
        7, true, '00000000-0000-4000-8000-0000000000c1');
-- Un pase con `invited_by` ya vacío pero `created_by` aún puesto, y un código normal y uno
-- de prueba que creó la misma persona para el negocio.
insert into public.tenant_invites
  (code, tenant_id, created_by, trial_days, is_friend_pass, invited_by)
values ('PASSAUD2', current_setting('t.pro')::uuid, '00000000-0000-4000-8000-0000000000c1',
        7, true, null);
insert into public.tenant_invites (code, tenant_id, created_by)
values ('NORMAL01', current_setting('t.pro')::uuid, '00000000-0000-4000-8000-0000000000c1');
insert into public.tenant_invites (code, tenant_id, created_by, trial_days)
values ('TRIAL001', current_setting('t.pro')::uuid, '00000000-0000-4000-8000-0000000000c1', 7);
select private.purge_member_data(current_setting('t.pro')::uuid, '00000000-0000-4000-8000-0000000000c1');
select is((select count(*)::int from public.tenant_invites
           where created_by = '00000000-0000-4000-8000-0000000000c1'), 0,
  'ningún pase conserva el uuid de quien lo creó');
select is((select is_active::text || '/' || coalesce(created_by::text, 'null') || '/' || coalesce(invited_by::text, 'null')
           from public.tenant_invites where code = 'PASSAUDT'),
  'false/null/null', 'el pase queda apagado y sin nadie apuntado');
select is((select is_active::text from public.tenant_invites where code = 'PASSAUD2'), 'true',
  'un pase sin invited_by no se apaga (no es de quien se purga como invitado)');
select is((select string_agg(code || ':' || is_active::text || ':' || coalesce(created_by::text, 'null'),
                             ',' order by code)
           from public.tenant_invites where code in ('NORMAL01', 'TRIAL001')),
  'NORMAL01:true:null,TRIAL001:true:null',
  'los códigos normal y de prueba del negocio siguen activos y sin el uuid');

-- ----- 2. Editar una cuota exige el flag client_payments -----
insert into public.client_fees (tenant_id, name, amount_cents, currency)
values (current_setting('t.pro')::uuid, 'Mensual', 4500, 'EUR');
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select is(pg_temp.upd($q$update public.client_fees set is_active = false
                         where tenant_id = current_setting('t.pro')::uuid$q$), 0,
  'con el flag apagado, el dueño no desactiva una cuota');
select is(pg_temp.upd($q$update public.client_fees set name = 'Otro'
                         where tenant_id = current_setting('t.pro')::uuid$q$), 0,
  'ni la renombra');
set local role postgres;
insert into public.tenant_features (tenant_id, feature_key, enabled)
values (current_setting('t.pro')::uuid, 'client_payments', true);
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.p'), true);
select is(pg_temp.upd($q$update public.client_fees set name = 'Otro'
                         where tenant_id = current_setting('t.pro')::uuid$q$), 1,
  'con el flag encendido, el dueño sí la renombra');
select is(pg_temp.upd($q$update public.client_fees set is_active = false
                         where tenant_id = current_setting('t.pro')::uuid$q$), 1,
  'y la desactiva');

select * from finish();
rollback;
