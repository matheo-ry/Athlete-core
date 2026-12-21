-- =====================================================================
-- Red de seguridad del aislamiento entre negocios.
--
-- Recorre, leyendo el catálogo, TODAS las tablas de public con tenant_id y
-- todas las funciones SECURITY DEFINER que reciben el negocio. Dos negocios,
-- A y B; el dueño, el staff y un cliente de B atacan los datos de A.
--
-- * Tabla nueva: entra sola y el test falla hasta que se le dé una fila de A
--   más abajo ("Filas de A").
-- * Función nueva: entra sola; si tiene un parámetro con un nombre nuevo,
--   falla hasta que se le dé un valor en pg_temp.args.
--
-- Cada ataque corre en una subtransacción que se deshace siempre.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(8);

-- ----- Usuarios: A (dueño de A), C (cliente de A); B (dueño), S (staff) y E (cliente) de B -----
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'coach-a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'coach-b@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'client-c@example.test'),
  ('00000000-0000-4000-8000-00000000000e', 'client-e@example.test'),
  ('00000000-0000-4000-8000-00000000000f', 'staff-b@example.test');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select set_config('t.ta', public.create_tenant('Coach A', 'test-terms')::text, true);
select set_config('t.code_a', (select code from public.tenant_invites where is_active), true);
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
select set_config('t.tb', public.create_tenant('Coach B', 'test-terms')::text, true);
select set_config('t.code_b', (select code from public.tenant_invites where is_active), true);
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}';
select public.join_tenant_with_code(current_setting('t.code_a'));
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000000e","role":"authenticated"}';
select public.join_tenant_with_code(current_setting('t.code_b'));
set local role postgres;
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.tb')::uuid, '00000000-0000-4000-8000-00000000000f', 'staff');

-- ----- Filas de A: al menos una en cada tabla con tenant_id -----
do $fixtures$
declare
  a         uuid := current_setting('t.ta')::uuid;
  coach     uuid := '00000000-0000-4000-8000-00000000000a';
  client    uuid := '00000000-0000-4000-8000-00000000000c';
  v_exercise uuid;
  v_program  uuid;
  v_block    uuid;
  v_day      uuid;
  v_item     uuid;
  v_fee      uuid;
  v_workout  uuid := gen_random_uuid();
  v_we       uuid := gen_random_uuid();
begin
  insert into public.exercises (tenant_id, name, measurement)
  values (a, 'Ejercicio de A', 'weight_reps') returning id into v_exercise;
  insert into public.programs (tenant_id, name, client_id, starts_on)
  values (a, 'Rutina de C', client, current_date - 7) returning id into v_program;
  insert into public.program_blocks (tenant_id, program_id, position, cycle_days)
  values (a, v_program, 1, 7) returning id into v_block;
  insert into public.program_days (tenant_id, program_id, block_id, day_number, kind)
  values (a, v_program, v_block, 1, 'training') returning id into v_day;
  insert into public.program_day_exercises (tenant_id, program_id, day_id, position, exercise_id)
  values (a, v_program, v_day, 1, v_exercise) returning id into v_item;
  insert into public.program_sets (tenant_id, program_id, day_exercise_id, position)
  values (a, v_program, v_item, 1);
  insert into public.program_missed_day_rules (tenant_id, program_id, rule, starts_on)
  values (a, v_program, 'lose', current_date - 7);
  insert into public.program_missed_days (tenant_id, program_id, block_id, program_day_id, day_number, missed_on)
  values (a, v_program, v_block, v_day, 1, current_date - 6);
  insert into public.workouts (id, tenant_id, client_id, program_id, block_id, program_day_id,
    day_number, performed_on, started_at, last_changed_at)
  values (v_workout, a, client, v_program, v_block, v_day, 1, current_date, now(), now());
  insert into public.workout_exercises (id, tenant_id, workout_id, position, exercise_id, changed_at)
  values (v_we, a, v_workout, 1, v_exercise, now());
  insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number, recorded_at)
  values (gen_random_uuid(), a, v_workout, v_we, 1, now());
  insert into public.client_exercise_setups (tenant_id, client_id, exercise_id, setup)
  values (a, client, v_exercise, 'Banco en 3');
  insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
  values (a, client, now(), 'v1');
  insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
  values (a, client, current_date, 80);
  insert into public.body_measurements (tenant_id, user_id, measured_on, kind, value_cm)
  values (a, client, current_date, 'waist', 80);
  insert into public.client_fees (tenant_id, name, amount_cents, currency)
  values (a, 'Cuota de A', 5000, 'EUR') returning id into v_fee;
  insert into public.client_subscriptions (tenant_id, client_id, fee_id, status)
  values (a, client, v_fee, 'active')
  on conflict (tenant_id, client_id) do nothing;
  insert into public.tenant_features (tenant_id, feature_key, enabled, source)
  select a, key, true, 'manual' from public.features limit 1
  on conflict (tenant_id, feature_key) do nothing;
  insert into public.trial_usages (tenant_id, user_id) values (a, client)
  on conflict (tenant_id, user_id) do nothing;
  insert into public.audit_log (tenant_id, actor_id, action) values (a, coach, 'test');
  insert into public.tenant_subscriptions (tenant_id) values (a)
  on conflict (tenant_id) do nothing;

  perform set_config('t.exercise', v_exercise::text, true);
  perform set_config('t.program', v_program::text, true);
  perform set_config('t.block', v_block::text, true);
  perform set_config('t.workout', v_workout::text, true);
  perform set_config('t.fee', v_fee::text, true);
end
$fixtures$;

create temp view tenant_tables as
select c.oid, c.relname::text as name
from pg_class c
join pg_attribute a on a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition;

create temp table problems (kind text, detail text);

-- Huella de las filas de A en una tabla. Con xmin, hasta un update que no cambie nada se nota.
create function pg_temp.print_of(p_table text) returns text language plpgsql as $fn$
declare v text;
begin
  execute format(
    'select count(*) || '':'' || coalesce(md5(string_agg(t.xmin::text || t::text, '','' order by t::text)), '''')
     from public.%I t where t.tenant_id = %L', p_table, current_setting('t.ta')) into v;
  return v;
end
$fn$;

create function pg_temp.print_all() returns text language plpgsql as $fn$
declare v text; t record;
begin
  select xmin::text || x::text into v from public.tenants x where id = current_setting('t.ta')::uuid;
  for t in select name from tenant_tables order by name loop
    v := v || '|' || t.name || '=' || pg_temp.print_of(t.name);
  end loop;
  return v;
end
$fn$;

-- Lanza p_sql como ese usuario, mira qué ha pasado y lo deshace todo.
-- p_table: la tabla a vigilar; null, todo lo de A.
create function pg_temp.attack(
  p_user text, p_sql text, p_table text,
  out changed boolean, out state text, out message text, out result jsonb
) language plpgsql as $fn$
declare v_before text; v_after text;
begin
  execute 'set local role postgres';
  v_before := case when p_table is null then pg_temp.print_all() else pg_temp.print_of(p_table) end;
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    if p_sql like 'select%' or p_sql like 'insert%' then
      execute p_sql into result;
    else
      execute p_sql;
    end if;
    execute 'set local role postgres';
    v_after := case when p_table is null then pg_temp.print_all() else pg_temp.print_of(p_table) end;
    raise exception using errcode = 'P9999', message = 'deshacer';
  exception when others then
    if sqlstate <> 'P9999' then
      state := sqlstate;
      message := sqlerrm;
    end if;
  end;
  changed := v_after is not null and v_after <> v_before;
end
$fn$;

create temp table attackers (who text, id text);
insert into attackers values
  ('dueño de B', '00000000-0000-4000-8000-00000000000b'),
  ('staff de B', '00000000-0000-4000-8000-00000000000f'),
  ('cliente de B', '00000000-0000-4000-8000-00000000000e');

-- ----- Tablas -----
do $tables$
declare
  t record; u record; c record; r record;
  a text := current_setting('t.ta');
  v_cols text; v_row jsonb;
begin
  for t in select oid, name from tenant_tables order by name loop
    if pg_temp.print_of(t.name) like '0:%' then
      insert into problems values ('sin_fila', t.name);
      continue;
    end if;
    select string_agg(quote_ident(attname), ', ' order by attnum) into v_cols
    from pg_attribute
    where attrelid = t.oid and attnum > 0 and not attisdropped
      and attidentity = '' and attgenerated = '';
    execute format('select to_jsonb(t) from public.%I t where tenant_id = %L limit 1', t.name, a) into v_row;

    for u in select * from attackers loop
      -- Leer: nada, o sin permiso.
      r := pg_temp.attack(u.id,
        format('select to_jsonb(count(*)) from public.%I where tenant_id = %L', t.name, a), t.name);
      if not (coalesce(r.state = '42501', false) or coalesce(r.result = '0'::jsonb, false)) then
        insert into problems values ('select', format('%s · %s · %s %s', t.name, u.who, r.result, r.message));
      end if;

      -- Insertar una copia de una fila de A: RLS va antes que las restricciones, así que
      -- cualquier cosa que no sea 42501 significa que la política la dejó pasar.
      r := pg_temp.attack(u.id,
        format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, %L) returning to_jsonb(true)',
          t.name, v_cols, v_cols, t.name, v_row), t.name);
      if r.changed or r.state is distinct from '42501' and r.result is not null
         or r.state is not null and r.state <> '42501' then
        insert into problems values ('insert', format('%s · %s · %s %s', t.name, u.who, r.state, r.message));
      end if;

      -- Borrar, con y sin filtro (sin él no entra en juego la política de lectura).
      for c in
        select format('delete from public.%I where tenant_id = %L', t.name, a) as sql
        union all select format('delete from public.%I', t.name)
      loop
        r := pg_temp.attack(u.id, c.sql, t.name);
        if r.changed or r.state is not null and r.state <> '42501' then
          insert into problems values ('delete', format('%s · %s · %s %s', t.name, u.who, r.state, r.message));
        end if;
      end loop;

      -- Actualizar columna a columna (puede haber permisos solo sobre algunas), y
      -- llevarse filas propias a A.
      for c in
        select format('update public.%I set %I = %I where tenant_id = %L', t.name, attname, attname, a) as sql
        from pg_attribute
        where attrelid = t.oid and attnum > 0 and not attisdropped
          and attidentity = '' and attgenerated = ''
        union all
        -- Sin filtro y con un valor fijo (de una fila ajena): «set c = c» leería la columna y
        -- entonces la política de lectura taparía una política de update demasiado abierta.
        select format('update public.%I set %I = %L', t.name, attname, v_row ->> attname)
        from pg_attribute
        where attrelid = t.oid and attnum > 0 and not attisdropped
          and attidentity = '' and attgenerated = ''
        union all select format('update public.%I set tenant_id = %L', t.name, a)
      loop
        r := pg_temp.attack(u.id, c.sql, t.name);
        if r.changed or r.state is not null and r.state <> '42501' then
          insert into problems values ('update', format('%s · %s · %s · %s %s', t.name, u.who, c.sql, r.state, r.message));
        end if;
      end loop;
    end loop;
  end loop;
end
$tables$;

-- ----- Funciones SECURITY DEFINER que reciben el negocio -----
create temp view tenant_functions as
select p.oid, p.proname::text as name, p.proargnames[1:p.pronargs] as arg_names,
  has_function_privilege('authenticated', p.oid, 'execute') as callable
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.prosecdef
  and exists (select 1 from unnest(p.proargnames[1:p.pronargs]) n where n like 'p\_tenant%');

-- Las que no puede llamar una persona con sesión, con su motivo. Cualquier otra
-- sin permiso hace fallar el test.
create temp table not_callable (name text, reason text);
insert into not_callable values
  ('billing_apply_event', 'solo el webhook de pagos (service_role)');

-- Valor de cada parámetro, con identificadores reales de A: así ninguna se para
-- antes de comprobar quién llama. Parámetro nuevo: añádelo aquí.
create temp table args (name text primary key, value text);
insert into args values
  ('p_tenant', current_setting('t.ta')),
  ('p_tenant_id', current_setting('t.ta')),
  ('p_user', '00000000-0000-4000-8000-00000000000c'),
  ('p_user_id', '00000000-0000-4000-8000-00000000000c'),
  ('p_client', '00000000-0000-4000-8000-00000000000c'),
  ('p_client_id', '00000000-0000-4000-8000-00000000000c'),
  ('p_clients', '{00000000-0000-4000-8000-00000000000c}'),
  ('p_program', current_setting('t.program')),
  ('p_template', current_setting('t.program')),
  ('p_block', current_setting('t.block')),
  ('p_workout', current_setting('t.workout')),
  ('p_exercise', current_setting('t.exercise')),
  ('p_fee_id', current_setting('t.fee')),
  ('p_price_id', gen_random_uuid()::text),
  ('p_roles', '{owner,staff,client}'),
  ('p_name', 'Intruso'),
  ('p_code', current_setting('t.code_a')),
  ('p_text_version', 'v1'),
  ('p_today', current_date::text),
  ('p_starts_on', (current_date + 1)::text),
  ('p_mode', 'calendar'),
  ('p_rule', 'shift'),
  ('p_archived', 'true'),
  ('p_cycle_days', '7'),
  ('p_days', '7'),
  ('p_path', current_setting('t.ta') || '/logo.png'),
  ('p_primary', '#112233'),
  ('p_accent', '#445566'),
  ('p_patch', '{}');

-- El mismo nombre con otro tipo o sentido según la función.
create temp table special_args (function text, name text, value text, reason text);
insert into special_args values
  ('record_missed_days', 'p_days', '[]', 'aquí es la lista de días faltados (jsonb)'),
  ('update_brand', 'p_mode', 'dark', 'aquí es el modo de color'),
  ('save_program', 'p_program', '{}', 'aquí es la rutina entera (jsonb)'),
  ('sync_workout', 'p_workout', '{}', 'aquí es el entreno entero (jsonb)');

-- Respuestas propias de una función que también significan «nada».
create temp table empty_answers (function text, answer jsonb, reason text);
insert into empty_answers values
  ('client_access_state', '["none"]', 'habla solo de quien llama: «no soy cliente de ese negocio»');

do $functions$
declare
  f record; u record; r record;
  v_args text; v_missing text;
  -- Formas de decir que no: sin sesión válida para ese negocio.
  c_refusals constant text[] := array['not_allowed', 'not_found'];
begin
  for f in select * from tenant_functions where callable order by name loop
    select string_agg(n, ', ') into v_missing
    from unnest(f.arg_names) n
    where not exists (select 1 from args a where a.name = n)
      and not exists (select 1 from special_args s where s.function = f.name and s.name = n);
    if v_missing is not null then
      insert into problems values ('sin_valor', f.name || ': ' || v_missing);
      continue;
    end if;
    select string_agg(format('%I => %L', n, coalesce(s.value, a.value)), ', ' order by ord) into v_args
    from unnest(f.arg_names) with ordinality as x(n, ord)
    left join args a on a.name = n
    left join special_args s on s.function = f.name and s.name = n;

    for u in select * from attackers loop
      r := pg_temp.attack(u.id,
        format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I(%s) x', f.name, v_args), null);
      if r.changed then
        insert into problems values ('funcion_cambia', format('%s · %s', f.name, u.who));
      elsif r.state is not null and not (r.message = any (c_refusals)) then
        insert into problems values ('funcion_error', format('%s · %s · %s %s', f.name, u.who, r.state, r.message));
      elsif r.state is null and r.result not in ('[]', '[null]', '[false]')
        and not exists (select 1 from empty_answers e where e.function = f.name and e.answer = r.result) then
        insert into problems values ('funcion_responde', format('%s · %s · %s', f.name, u.who, r.result));
      end if;
    end loop;
  end loop;
end
$functions$;

set local role postgres;

select ok((select count(*) from tenant_tables) >= 23, 'se encuentran las tablas con tenant_id');
select is((select string_agg(detail, E'\n') from problems where kind = 'sin_fila'), null,
  'todas tienen una fila de A con la que probar');
select is((select string_agg(detail, E'\n') from problems where kind = 'select'), null,
  'nadie de B lee filas de A');
select is((select string_agg(detail, E'\n') from problems where kind = 'insert'), null,
  'nadie de B inserta filas en A');
select is((select string_agg(detail, E'\n') from problems where kind in ('update', 'delete')), null,
  'nadie de B cambia ni borra filas de A');
select is(
  (select string_agg(name, ', ') from tenant_functions
   where not callable and name not in (select name from not_callable)),
  null, 'las funciones sin permiso para la app están listadas con su motivo');
select ok((select count(*) from tenant_functions where callable) >= 40,
  'se encuentran las funciones que reciben el negocio');
select is((select string_agg(kind || ': ' || detail, E'\n') from problems where kind like 'funcion%' or kind = 'sin_valor'), null,
  'con el negocio de A, a alguien de B las funciones le dicen que no, o nada');

select * from finish();
rollback;
