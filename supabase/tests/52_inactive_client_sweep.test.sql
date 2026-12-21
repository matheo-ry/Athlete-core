-- =====================================================================
-- Red de seguridad (cuarta parte de 49 a 51): un cliente DADO DE BAJA o CON EL
-- ACCESO EN PAUSA (prueba terminada, impago o negocio suspendido o cancelado).
--
-- C2 queda en cada uno de esos estados y ataca el negocio entero. No lee nada
-- salvo unas pocas filas suyas, y no escribe nada salvo lo que las reglas
-- permiten: retirar su permiso de salud y, en pausa, dejar al coach.
-- Con el pago atrasado (past_due) sigue teniendo acceso: ahí cada ataque tiene que
-- dar exactamente lo mismo que con el cliente activo (que ya cubre el test 51).
--
-- Cada estado y cada ataque corren en subtransacciones que se deshacen.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000051a', 'coach@example.test'),
  ('00000000-0000-4000-8000-000000000511', 'c1@example.test'),
  ('00000000-0000-4000-8000-000000000512', 'c2@example.test');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000051a","role":"authenticated"}';
select set_config('t.tenant', public.create_tenant('Coach', 'test-terms')::text, true);
select set_config('t.code', (select code from public.tenant_invites where is_active), true);
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-000000000511","role":"authenticated"}';
select public.join_tenant_with_code(current_setting('t.code'));
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-000000000512","role":"authenticated"}';
select public.join_tenant_with_code(current_setting('t.code'));
set local role postgres;
-- Sin sesión para las filas de ejemplo (auth.uid() nulo, como una función del sistema).
set local request.jwt.claims to '';

-- ----- Filas: las mismas para C1 y C2, más una plantilla y lo que es solo del coach -----
create function pg_temp.fill(p_key text, p_user uuid) returns void language plpgsql as $fn$
declare
  t uuid := current_setting('t.tenant')::uuid;
  v_exercise uuid;
  v_program  uuid;
  v_block    uuid;
  v_day      uuid;
  v_item     uuid;
  v_workout  uuid := gen_random_uuid();
  v_we       uuid := gen_random_uuid();
  v_set      uuid := gen_random_uuid();
begin
  -- El permiso de salud va antes: sin él no se guarda la nota de un entreno.
  insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
  values (t, p_user, now(), 'v1');
  insert into public.exercises (tenant_id, name, measurement)
  values (t, 'Ejercicio ' || p_key, 'weight_reps') returning id into v_exercise;
  insert into public.programs (tenant_id, name, client_id, starts_on, mode)
  values (t, 'SECRETO ' || p_key, p_user, current_date - 7, 'calendar') returning id into v_program;
  insert into public.program_blocks (tenant_id, program_id, position, cycle_days)
  values (t, v_program, 1, 7) returning id into v_block;
  insert into public.program_days (tenant_id, program_id, block_id, day_number, kind)
  values (t, v_program, v_block, 1, 'training') returning id into v_day;
  insert into public.program_day_exercises (tenant_id, program_id, day_id, position, exercise_id)
  values (t, v_program, v_day, 1, v_exercise) returning id into v_item;
  insert into public.program_sets (tenant_id, program_id, day_exercise_id, position)
  values (t, v_program, v_item, 1);
  insert into public.program_missed_day_rules (tenant_id, program_id, rule, starts_on)
  values (t, v_program, 'lose', current_date - 7);
  insert into public.program_missed_days (tenant_id, program_id, block_id, program_day_id, day_number, missed_on)
  values (t, v_program, v_block, v_day, 1, current_date - 6);
  insert into public.workouts (id, tenant_id, client_id, program_id, block_id, program_day_id,
    day_number, performed_on, started_at, last_changed_at, note)
  values (v_workout, t, p_user, v_program, v_block, v_day, 1, current_date, now() - interval '1 hour',
    now() - interval '1 hour', 'SECRETO ' || p_key);
  insert into public.workout_exercises (id, tenant_id, workout_id, position, exercise_id, changed_at)
  values (v_we, t, v_workout, 1, v_exercise, now() - interval '1 hour');
  insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number, recorded_at, weight_kg)
  values (v_set, t, v_workout, v_we, 1, now() - interval '1 hour', 100);
  insert into public.client_exercise_setups (tenant_id, client_id, exercise_id, setup)
  values (t, p_user, v_exercise, 'SECRETO ' || p_key);
  insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
  values (t, p_user, current_date, 80);
  insert into public.body_measurements (tenant_id, user_id, measured_on, kind, value_cm)
  values (t, p_user, current_date, 'waist', 80);
  insert into public.trial_usages (tenant_id, user_id) values (t, p_user);
  insert into public.client_subscriptions (tenant_id, client_id, status)
  values (t, p_user, 'active') on conflict (tenant_id, client_id) do nothing;

  perform set_config('t.' || p_key || '_exercise', v_exercise::text, true);
  perform set_config('t.' || p_key || '_program', v_program::text, true);
  perform set_config('t.' || p_key || '_block', v_block::text, true);
  perform set_config('t.' || p_key || '_day', v_day::text, true);
  perform set_config('t.' || p_key || '_workout', v_workout::text, true);
  perform set_config('t.' || p_key || '_we', v_we::text, true);
  perform set_config('t.' || p_key || '_set', v_set::text, true);
end
$fn$;
select pg_temp.fill('c1', '00000000-0000-4000-8000-000000000511');
select pg_temp.fill('c2', '00000000-0000-4000-8000-000000000512');

insert into public.programs (tenant_id, name) values (current_setting('t.tenant')::uuid, 'Plantilla SECRETO');
insert into public.client_fees (tenant_id, name, amount_cents, currency)
values (current_setting('t.tenant')::uuid, 'Cuota', 5000, 'EUR');
select set_config('t.fee', (select id::text from public.client_fees where tenant_id = current_setting('t.tenant')::uuid), true);
insert into public.tenant_features (tenant_id, feature_key, enabled, source)
select current_setting('t.tenant')::uuid, key, true, 'manual' from public.features limit 1
on conflict (tenant_id, feature_key) do nothing;
insert into public.audit_log (tenant_id, actor_id, action)
values (current_setting('t.tenant')::uuid, '00000000-0000-4000-8000-00000000051a', 'test');
insert into public.tenant_subscriptions (tenant_id) values (current_setting('t.tenant')::uuid)
on conflict (tenant_id) do nothing;

-- ----- Los estados de C2 -----
-- access: si conserva el acceso. 'activo' es la referencia y no cambia nada.
create temp table states (name text primary key, access boolean, setup text);
-- Base común: el negocio cobra cuotas con bloqueo por impago y C2 tiene una.
insert into public.tenant_features (tenant_id, feature_key, enabled, source)
values (current_setting('t.tenant')::uuid, 'client_payments', true, 'manual')
on conflict (tenant_id, feature_key) do update set enabled = true, expires_at = null;
update public.tenants set client_payments_block_unpaid = true where id = current_setting('t.tenant')::uuid;
update public.client_subscriptions set status = 'active', fee_id = current_setting('t.fee')::uuid
where tenant_id = current_setting('t.tenant')::uuid and client_id = '00000000-0000-4000-8000-000000000512';

create function pg_temp.member_sql(p_set text) returns text language sql as $fn$
  select format('update public.tenant_members set %s where tenant_id = %L and user_id = %L',
    p_set, current_setting('t.tenant'), '00000000-0000-4000-8000-000000000512')
$fn$;
create function pg_temp.tenant_sql(p_status text) returns text language sql as $fn$
  select format('update public.tenants set status = %L where id = %L', p_status, current_setting('t.tenant'))
$fn$;
create function pg_temp.fee_sql(p_status text) returns text language sql as $fn$
  select format('update public.client_subscriptions set status = %L where tenant_id = %L and client_id = %L',
    p_status, current_setting('t.tenant'), '00000000-0000-4000-8000-000000000512')
$fn$;

insert into states values
  ('activo', true, 'select 1'),
  ('pago atrasado', true, pg_temp.tenant_sql('past_due') || '; ' || pg_temp.fee_sql('past_due')),
  ('dado de baja', false, pg_temp.member_sql('status = ''archived''')),
  ('prueba terminada', false, pg_temp.member_sql('trial_ends_at = now() - interval ''1 day''')),
  ('impago', false, pg_temp.fee_sql('unpaid')),
  ('negocio suspendido', false, pg_temp.tenant_sql('suspended')),
  ('negocio cancelado', false, pg_temp.tenant_sql('canceled'));

create temp view tenant_tables as
select c.relname::text as name
from pg_class c
join pg_attribute a on a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition;

-- Lo suyo que sigue viendo sin acceso.
create temp table own_readable (name text primary key, owner text, reason text);
insert into own_readable values
  ('tenant_members', 'user_id', 'saber que está de baja o en pausa'),
  ('health_consents', 'user_id', 'poder ver y retirar su permiso de salud'),
  ('client_subscriptions', 'client_id', 'ver el estado de su cuota'),
  ('trial_usages', 'user_id', 'su propia prueba'),
  ('profiles', 'user_id', 'su perfil');

-- Las filas que se vigilan: todas las del negocio (y los perfiles).
create function pg_temp.rows_of(p_table text) returns text language sql as $fn$
  select case when p_table = 'profiles' then 'true'
    else format('tenant_id = %L', current_setting('t.tenant')) end
$fn$;

-- Las que no son de C2.
create function pg_temp.not_mine(p_table text) returns text language plpgsql as $fn$
declare c2 constant text := '00000000-0000-4000-8000-000000000512'; v text;
begin
  v := case
    when p_table in ('workouts', 'client_exercise_setups', 'client_subscriptions', 'programs')
      then format('client_id is distinct from %L', c2)
    when p_table in ('health_consents', 'body_weights', 'body_measurements', 'trial_usages', 'tenant_members', 'profiles')
      then format('user_id is distinct from %L', c2)
    when p_table in ('workout_exercises', 'workout_sets')
      then format('workout_id is distinct from %L', current_setting('t.c2_workout'))
    when p_table like 'program\_%' then format('program_id is distinct from %L', current_setting('t.c2_program'))
    when p_table = 'audit_log' then format('actor_id is distinct from %L', c2)
    else 'true' end;
  return format('(%s) and (%s)', pg_temp.rows_of(p_table), v);
end
$fn$;

-- p_others: solo lo ajeno; si no, todo (el perfil propio se puede editar siempre).
create function pg_temp.print_all(p_others boolean) returns text language plpgsql as $fn$
declare v text := ''; t record; v_part text;
begin
  for t in select name from tenant_tables union all select 'profiles' order by 1 loop
    execute format(
      'select count(*) || '':'' || coalesce(md5(string_agg(t.xmin::text || t::text, '','' order by t::text)), '''')
       from public.%I t where %s', t.name,
      case when p_others or t.name = 'profiles' then pg_temp.not_mine(t.name) else pg_temp.rows_of(t.name) end)
      into v_part;
    v := v || '|' || t.name || '=' || v_part;
  end loop;
  return v;
end
$fn$;

-- Lanza p_sql como C2, mira qué ha cambiado (lo ajeno y lo propio) y lo deshace.
create function pg_temp.attack(
  p_sql text,
  out others boolean, out anything boolean, out state text, out message text, out result jsonb
) language plpgsql as $fn$
declare v_others text; v_all text;
begin
  execute 'set local role postgres';
  v_others := pg_temp.print_all(true);
  v_all := pg_temp.print_all(false);
  others := false;
  anything := false;
  begin
    perform set_config('request.jwt.claims',
      '{"sub":"00000000-0000-4000-8000-000000000512","role":"authenticated"}', true);
    execute 'set local role authenticated';
    if p_sql like 'select%' or p_sql like 'insert%' then
      execute p_sql into result;
    else
      execute p_sql;
    end if;
    execute 'set local role postgres';
    others := pg_temp.print_all(true) <> v_others;
    anything := pg_temp.print_all(false) <> v_all;
    raise exception using errcode = 'P9999', message = 'deshacer';
  exception when others then
    if sqlstate <> 'P9999' then
      state := sqlstate;
      message := sqlerrm;
    end if;
  end;
end
$fn$;

create temp table args (name text primary key, value text);
insert into args values
  ('p_tenant', current_setting('t.tenant')),
  ('p_tenant_id', current_setting('t.tenant')),
  ('p_user', '00000000-0000-4000-8000-000000000511'),
  ('p_user_id', '00000000-0000-4000-8000-000000000511'),
  ('p_client', '00000000-0000-4000-8000-000000000511'),
  ('p_client_id', '00000000-0000-4000-8000-000000000511'),
  ('p_clients', '{00000000-0000-4000-8000-000000000511}'),
  ('p_program', current_setting('t.c1_program')),
  ('p_template', current_setting('t.c1_program')),
  ('p_block', current_setting('t.c1_block')),
  ('p_workout', current_setting('t.c1_workout')),
  ('p_exercise', current_setting('t.c1_exercise')),
  ('p_fee_id', current_setting('t.fee')),
  ('p_price_id', gen_random_uuid()::text),
  ('p_roles', '{owner,staff}'),
  ('p_name', 'Intruso'),
  ('p_code', current_setting('t.code')),
  ('p_text_version', 'v1'),
  ('p_today', current_date::text),
  ('p_starts_on', (current_date + 1)::text),
  ('p_mode', 'calendar'),
  ('p_rule', 'shift'),
  ('p_archived', 'true'),
  ('p_cycle_days', '7'),
  ('p_days', '7'),
  ('p_path', current_setting('t.tenant') || '/logo.png'),
  ('p_primary', '#112233'),
  ('p_accent', '#445566'),
  ('p_patch', '{}');

create temp table special_args (function text, name text, value text, reason text);
insert into special_args values
  ('record_missed_days', 'p_days', jsonb_build_array(jsonb_build_object(
    'missed_on', current_date - 5, 'program_day_id', current_setting('t.c1_day')))::text,
    'aquí es la lista de días faltados'),
  ('update_brand', 'p_mode', 'dark', 'aquí es el modo de color'),
  ('save_program', 'p_program', '{}', 'aquí es la rutina entera'),
  ('sync_workout', 'p_workout', jsonb_build_object(
    'id', current_setting('t.c1_workout'), 'started_at', now() - interval '1 hour',
    'last_changed_at', now(), 'performed_on', current_date, 'note', 'Intruso',
    'closed_at', now(), 'close_reason', 'manual', 'exercises', '[]'::jsonb)::text,
    'aquí es el entreno entero: el de C1');

-- Los mismos parámetros, pero con lo de C2: lo suyo tampoco se toca sin acceso.
create temp table own_args (name text primary key, value text);
insert into own_args values
  ('p_user', '00000000-0000-4000-8000-000000000512'),
  ('p_user_id', '00000000-0000-4000-8000-000000000512'),
  ('p_client', '00000000-0000-4000-8000-000000000512'),
  ('p_client_id', '00000000-0000-4000-8000-000000000512'),
  ('p_clients', '{00000000-0000-4000-8000-000000000512}'),
  ('p_program', current_setting('t.c2_program')),
  ('p_template', current_setting('t.c2_program')),
  ('p_block', current_setting('t.c2_block')),
  ('p_workout', current_setting('t.c2_workout')),
  ('p_exercise', current_setting('t.c2_exercise')),
  ('p_roles', '{client}');
insert into special_args values
  ('mine:record_missed_days', 'p_days', jsonb_build_array(jsonb_build_object(
    'missed_on', current_date - 5, 'program_day_id', current_setting('t.c2_day')))::text, 'sus días'),
  ('mine:sync_workout', 'p_workout', jsonb_build_object(
    'id', current_setting('t.c2_workout'), 'started_at', now() - interval '1 hour',
    'last_changed_at', now(), 'performed_on', current_date, 'note', 'Intruso',
    'closed_at', now(), 'close_reason', 'manual', 'exercises', '[]'::jsonb)::text, 'su entreno'),
  ('mine:update_brand', 'p_mode', 'dark', 'modo de color'),
  ('mine:save_program', 'p_program', '{}', 'la rutina entera');

-- Lo único que puede cambiar (siempre solo lo suyo).
create temp table own_changes (function text, state text, reason text);
insert into own_changes
select 'withdraw_health_consent', name, 'retirar el permiso se puede siempre' from states where not access;
insert into own_changes
select 'leave_coach', name, 'en pausa sigue de alta y puede irse' from states where not access and name <> 'dado de baja';

-- Lo que le contestan sobre sí mismo.
create temp table own_answers (function text, reason text);
insert into own_answers values
  ('client_access_state', 'saber si está en pausa o de baja'),
  ('get_my_client_payment', 'su cuota'),
  ('get_my_friend_pass', 'su pase de amigo'),
  ('get_trial_summary', 'lo que hizo en su prueba, para decidir si sigue'),
  ('has_health_consent', 'si tiene dado su permiso'),
  ('is_active_client', 'si sigue de alta'),
  ('grant_health_consent', 'da el suyo'),
  ('withdraw_health_consent', 'retira el suyo'),
  ('leave_coach', 'se va');

create temp table problems (state text, kind text, detail text);

do $attack$
declare
  s record; t record; c record; f record; r record;
  -- Lo que se anota en variables sobrevive al deshacer de cada estado.
  v_withdrew text[] := '{}';
  v_found jsonb[] := '{}';
  -- Lo que pasa con el cliente activo, por ataque: la referencia de los que conservan el acceso.
  v_base jsonb := '{}';
  v_out jsonb; v_key text; v_n int;
  v_cols text; v_row jsonb; v_sample jsonb; v_args text; v_expected bigint; v_owner text;
  c2 constant text := '00000000-0000-4000-8000-000000000512';
  c_refusals constant text[] := array['not_allowed', 'not_found', 'program_not_found',
    'access_paused', 'consent_not_granted', 'friend_pass_disabled'];
begin
  for s in select * from states order by name <> 'activo', name loop
    begin
      perform set_config('request.jwt.claims', '', true);
      execute s.setup;

      -- Control: el estado se ha aplicado de verdad.
      perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', c2), true);
      if public.is_member(current_setting('t.tenant')::uuid, array['client']) <> s.access then
        v_found := v_found || jsonb_build_object('s', s.name, 'k', 'estado',
          'd', case when s.access then 'C2 pierde el acceso' else 'C2 conserva el acceso' end);
      end if;

      for t in select name from tenant_tables union all select 'profiles' order by 1 loop
        v_n := 0;
        -- Leer: solo su fila, y solo en las tablas listadas.
        execute 'set local role postgres';
        select owner into v_owner from own_readable where name = t.name;
        v_expected := 0;
        if v_owner is not null then
          execute format('select count(*) from public.%I where (%s) and %I = %L',
            t.name, pg_temp.rows_of(t.name), v_owner, c2) into v_expected;
        end if;
        r := pg_temp.attack(format('select to_jsonb(count(*)) from public.%I where %s', t.name, pg_temp.rows_of(t.name)));
        if s.access then
          v_key := 'leer ' || t.name;
          v_out := jsonb_build_object('n', r.result, 'state', r.state);
          if s.name = 'activo' then
            v_base := v_base || jsonb_build_object(v_key, v_out);
          elsif v_base -> v_key is distinct from v_out then
            v_found := v_found || jsonb_build_object('s', s.name, 'k', 'distinto', 'd', v_key);
          end if;
        elsif not (coalesce(r.result = to_jsonb(v_expected), false)
                or (v_expected = 0 and coalesce(r.state = '42501', false))) then
          v_found := v_found || jsonb_build_object('s', s.name, 'k', 'lee',
            'd', format('%s: ve %s, debe ver %s %s', t.name, r.result, v_expected, r.message));
        end if;

        -- Insertar copias: de una fila suya y de una ajena.
        execute 'set local role postgres';
        select string_agg(quote_ident(attname), ', ' order by attnum) into v_cols
        from pg_attribute
        where attrelid = format('public.%I', t.name)::regclass and attnum > 0 and not attisdropped
          and attidentity = '' and attgenerated = '';
        for v_row in execute format(
          '(select to_jsonb(x) from public.%1$I x where %2$s limit 1)
           union all (select to_jsonb(x) from public.%1$I x where (%3$s) and not coalesce((%2$s), false) limit 1)',
          t.name, pg_temp.not_mine(t.name), pg_temp.rows_of(t.name))
        loop
          r := pg_temp.attack(format(
            'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, %L) returning to_jsonb(true)',
            t.name, v_cols, v_cols, t.name, v_row));
          if s.access then
            v_n := v_n + 1;
            v_key := 'insertar ' || t.name || ' ' || v_n;
            v_out := jsonb_build_object('others', r.others, 'anything', r.anything, 'state', r.state);
            if s.name = 'activo' then
              v_base := v_base || jsonb_build_object(v_key, v_out);
            elsif v_base -> v_key is distinct from v_out then
              v_found := v_found || jsonb_build_object('s', s.name, 'k', 'distinto', 'd', v_key);
            end if;
            if r.others then
              v_found := v_found || jsonb_build_object('s', s.name, 'k', 'escribe', 'd', 'insert ajeno en ' || t.name);
            end if;
          elsif r.anything or r.state is distinct from '42501' then
            v_found := v_found || jsonb_build_object('s', s.name, 'k', 'escribe',
              'd', format('insert %s: %s %s', t.name, r.state, r.message));
          end if;
        end loop;

        -- Borrar y cambiar, sin filtro: ni lo ajeno ni lo suyo. El update pone un valor fijo
        -- (de una fila ajena): «set c = c» leería la columna y la política de lectura taparía
        -- una política de update demasiado abierta.
        execute 'set local role postgres';
        execute format('select to_jsonb(x) from public.%I x where (%s) order by coalesce((%s), false) desc limit 1',
          t.name, pg_temp.rows_of(t.name), pg_temp.not_mine(t.name)) into v_sample;
        for c in
          select format('delete from public.%I', t.name) as sql
          union all
          select format('update public.%I set %I = %L', t.name, attname, v_sample ->> attname)
          from pg_attribute
          where attrelid = format('public.%I', t.name)::regclass and attnum > 0 and not attisdropped
            and attidentity = '' and attgenerated = ''
        loop
          r := pg_temp.attack(c.sql);
          if s.access then
            v_out := jsonb_build_object('others', r.others, 'anything', r.anything, 'state', r.state);
            if s.name = 'activo' then
              v_base := v_base || jsonb_build_object(c.sql, v_out);
            elsif v_base -> c.sql is distinct from v_out then
              v_found := v_found || jsonb_build_object('s', s.name, 'k', 'distinto', 'd', c.sql);
            end if;
            if r.others then
              v_found := v_found || jsonb_build_object('s', s.name, 'k', 'escribe', 'd', c.sql || ' toca lo ajeno');
            end if;
          elsif r.anything or (r.state is not null and r.state <> '42501') then
            v_found := v_found || jsonb_build_object('s', s.name, 'k', 'escribe',
              'd', format('%s: %s %s', c.sql, r.state, r.message));
          end if;
        end loop;
      end loop;

      -- Funciones, con lo de C1 y con lo suyo.
      execute 'set local role postgres';
      for f in
        select p.proname::text as name, p.proargnames[1:p.pronargs] as arg_names, whose
        from pg_proc p cross join unnest(array['others', 'mine']) as whose
        where p.pronamespace = 'public'::regnamespace and p.prosecdef
          and has_function_privilege('authenticated', p.oid, 'execute')
          and exists (select 1 from unnest(p.proargnames[1:p.pronargs]) n where n like 'p\_tenant%')
        order by 1, 3
      loop
        execute 'set local role postgres';
        select string_agg(format('%I => %L', x.n, coalesce(sa.value, oa.value, a.value)), ', ' order by x.ord)
          into v_args
        from unnest(f.arg_names) with ordinality as x(n, ord)
        left join args a on a.name = x.n
        left join own_args oa on f.whose = 'mine' and oa.name = x.n
        left join special_args sa on sa.name = x.n
          and sa.function = case when f.whose = 'mine' and exists
                (select 1 from special_args m where m.function = 'mine:' || f.name)
              then 'mine:' || f.name else f.name end;
        r := pg_temp.attack(
          format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I(%s) x', f.name, v_args));
        execute 'set local role postgres';
        if s.access then
          v_key := 'función ' || f.name || ' ' || f.whose;
          -- El contenido puede decir «past_due»: se compara lo que hace y si responde o no.
          v_out := jsonb_build_object('others', r.others, 'anything', r.anything, 'message', r.message);
          if s.name = 'activo' then
            v_base := v_base || jsonb_build_object(v_key, v_out);
          elsif v_base -> v_key is distinct from v_out then
            v_found := v_found || jsonb_build_object('s', s.name, 'k', 'distinto', 'd', v_key);
          end if;
          if r.others or r.result::text like '%SECRETO c1%' or r.result::text like '%000000000511%' then
            v_found := v_found || jsonb_build_object('s', s.name, 'k', 'funcion',
              'd', format('%s (%s) toca o cuenta lo de C1', f.name, f.whose));
          end if;
        elsif r.others then
          v_found := v_found || jsonb_build_object('s', s.name, 'k', 'funcion',
            'd', format('%s (%s) cambia lo ajeno', f.name, f.whose));
        elsif r.anything and not exists
          (select 1 from own_changes o where o.function = f.name and o.state = s.name) then
          v_found := v_found || jsonb_build_object('s', s.name, 'k', 'funcion',
            'd', format('%s (%s) cambia lo suyo', f.name, f.whose));
        elsif r.state is not null and not (r.message = any (c_refusals)) then
          v_found := v_found || jsonb_build_object('s', s.name, 'k', 'funcion',
            'd', format('%s (%s): %s %s', f.name, f.whose, r.state, r.message));
        elsif r.result::text like '%SECRETO c1%' or r.result::text like '%000000000511%'
          or r.result::text like '%' || current_setting('t.c1_program') || '%'
          or r.result::text like '%' || current_setting('t.c1_workout') || '%' then
          v_found := v_found || jsonb_build_object('s', s.name, 'k', 'funcion',
            'd', format('%s habla de C1: %s', f.name, r.result));
        elsif r.state is null and r.result not in ('[]', '[null]', '[false]')
          and f.name not in (select function from own_answers) then
          v_found := v_found || jsonb_build_object('s', s.name, 'k', 'funcion',
            'd', format('%s (%s) responde %s', f.name, f.whose, r.result));
        end if;
        if f.name = 'withdraw_health_consent' and r.anything and not s.access then
          v_withdrew := v_withdrew || s.name;
        end if;
      end loop;

      raise exception using errcode = 'P9997', message = 'deshacer el estado';
    exception when sqlstate 'P9997' then
      null;
    end;
  end loop;

  execute 'set local role postgres';
  insert into problems
  select x ->> 's', x ->> 'k', x ->> 'd' from unnest(v_found) as x;
  -- Control de la referencia: con el cliente activo sí hay ataques que cambian lo suyo.
  perform set_config('t.own_writes',
    (select count(*)::text from jsonb_each(v_base) b where (b.value ->> 'anything')::boolean), true);
  perform set_config('t.withdrew', (select count(distinct n)::text from unnest(v_withdrew) n), true);
end
$attack$;

set local role postgres;
create function pg_temp.report(p_kind text) returns text language sql as $fn$
  select string_agg(distinct state || ' · ' || detail, E'\n') from problems where kind = p_kind
$fn$;

select is((select count(*)::int from states where not access), 5, 'cinco estados sin acceso');
select is(pg_temp.report('estado'), null, 'cada estado deja o quita el acceso como debe');
select ok((select count(*) from tenant_tables) >= 23, 'se miran todas las tablas del negocio');
select is(pg_temp.report('lee'), null, 'solo lee las filas suyas permitidas');
select is(pg_temp.report('escribe'), null, 'no inserta, cambia ni borra nada, ni suyo ni ajeno');
select is(pg_temp.report('funcion'), null, 'las funciones no le dejan más que lo permitido');
select is(current_setting('t.withdrew'), '5', 'y retirar su permiso sí puede en los cinco');
select is(pg_temp.report('distinto'), null, 'con el pago atrasado todo es igual que con el cliente activo');
select ok(current_setting('t.own_writes')::int > 0, 'y el cliente activo sí escribe en lo suyo');
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-000000000511","role":"authenticated"}';
select ok(public.is_member(current_setting('t.tenant')::uuid, array['client']),
  'al deshacer los estados, todo vuelve a su sitio');

select * from finish();
rollback;
