-- =====================================================================
-- Red de seguridad entre clientes del MISMO negocio (tercera parte de 49 y 50).
--
-- Un coach y dos clientes, C1 y C2. C2 ataca lo de C1 y lo que es solo del
-- coach: leer, insertar, cambiar, borrar y llamar a las funciones con los
-- identificadores de C1.
--
-- * Tabla nueva con tenant_id: el test falla hasta que se clasifique en
--   "Clasificación" y tenga su fila de C1.
-- * Función nueva: como en el 49.
--
-- Cada ataque corre en una subtransacción que se deshace siempre.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(9);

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

-- ----- Clasificación -----
-- owner: la columna que dice de quién es cada fila (null = no es de ningún cliente).
-- protected: las filas que C2 no puede tocar.
-- reads: lo que C2 puede LEER a propósito (null = nada), con su motivo.
create temp table scope (name text primary key, owner text, c1_value text, protected text, reads boolean, reason text);
do $scope$
declare
  c1 constant text := '00000000-0000-4000-8000-000000000511';
  c2 constant text := '00000000-0000-4000-8000-000000000512';
  r record;
begin
  -- De cada cliente, por la columna que lo identifica.
  for r in select * from (values
    ('workouts', 'client_id'), ('client_exercise_setups', 'client_id'),
    ('client_subscriptions', 'client_id'), ('health_consents', 'user_id'),
    ('body_weights', 'user_id'), ('body_measurements', 'user_id'),
    ('trial_usages', 'user_id'), ('tenant_members', 'user_id')
  ) as x (name, owner)
  loop
    insert into scope values (r.name, r.owner, c1,
      format('%I is distinct from %L', r.owner, c2), false, null);
  end loop;
  -- Rutinas y lo que cuelga de ellas: también las plantillas del coach.
  insert into scope values ('programs', 'client_id', c1,
    format('client_id is distinct from %L', c2), false, null);
  for r in select unnest(array['program_blocks', 'program_days', 'program_day_exercises',
    'program_sets', 'program_missed_days', 'program_missed_day_rules']) as name
  loop
    insert into scope values (r.name, 'program_id', current_setting('t.c1_program'),
      format('program_id is distinct from %L', current_setting('t.c2_program')), false, null);
  end loop;
  for r in select unnest(array['workout_exercises', 'workout_sets']) as name loop
    insert into scope values (r.name, 'workout_id', current_setting('t.c1_workout'),
      format('workout_id is distinct from %L', current_setting('t.c2_workout')), false, null);
  end loop;
  insert into scope values ('exercises', null, null,
    format('id is distinct from %L', current_setting('t.c2_exercise')), false, null);
  -- Solo del coach.
  insert into scope
  select name, null, null, 'true', false, null
  from unnest(array['client_fees', 'tenant_invites', 'tenant_subscriptions']) as name;
  -- El registro apunta también lo que hace la propia C2; el resto no se toca.
  insert into scope values ('audit_log', null, null, format('actor_id is distinct from %L', c2), false, null);
  -- Lectura compartida a propósito.
  insert into scope values ('tenant_features', null, null, 'true', true,
    'la app de cualquier miembro necesita saber qué funciones están encendidas');
end
$scope$;

create temp view tenant_tables as
select c.oid, c.relname::text as name
from pg_class c
join pg_attribute a on a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition;

-- El perfil no lleva negocio, pero es de cada cliente.
insert into scope values ('profiles', 'user_id', '00000000-0000-4000-8000-000000000511',
  'user_id = ''00000000-0000-4000-8000-000000000511''', false, null);

create temp table problems (kind text, detail text);

-- Huella de lo protegido en una tabla (con xmin: hasta un update sin cambios se nota).
create function pg_temp.print_of(p_table text) returns text language plpgsql as $fn$
declare v text;
begin
  execute format(
    'select count(*) || '':'' || coalesce(md5(string_agg(t.xmin::text || t::text, '','' order by t::text)), '''')
     from public.%I t where %s', p_table, (select protected from scope where name = p_table)) into v;
  return v;
end
$fn$;

create function pg_temp.print_all() returns text language plpgsql as $fn$
declare v text := ''; t record;
begin
  for t in select name from scope order by name loop
    v := v || '|' || t.name || '=' || pg_temp.print_of(t.name);
  end loop;
  return v;
end
$fn$;

-- Lanza p_sql como C2, mira qué ha pasado y lo deshace todo. p_setup prepara el ataque.
create function pg_temp.attack(
  p_sql text, p_table text, p_setup text default null,
  out changed boolean, out state text, out message text, out result jsonb
) language plpgsql as $fn$
declare v_before text; v_after text;
begin
  execute 'set local role postgres';
  begin
  if p_setup is not null then
    execute p_setup;
  end if;
  v_before := case when p_table is null then pg_temp.print_all() else pg_temp.print_of(p_table) end;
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
    v_after := case when p_table is null then pg_temp.print_all() else pg_temp.print_of(p_table) end;
    raise exception using errcode = 'P9999', message = 'deshacer';
  exception when others then
    if sqlstate <> 'P9999' then
      state := sqlstate;
      message := sqlerrm;
    end if;
  end;
  changed := v_after is not null and v_after <> v_before;
    raise exception using errcode = 'P9998', message = 'deshacer la preparación';
  exception when sqlstate 'P9998' then
    null;
  end;
end
$fn$;

-- ----- Tablas -----
do $tables$
declare
  s record; c record; r record;
  v_cols text; v_row jsonb; v_mine text; v_count bigint;
begin
  for s in select * from scope order by name loop
    -- Una fila de C1 (o del coach) con la que probar.
    v_mine := case when s.owner is null then s.protected
      else format('%I = %L', s.owner, s.c1_value) end;
    execute format('select to_jsonb(t) from public.%I t where %s limit 1', s.name, v_mine) into v_row;
    if v_row is null then
      insert into problems values ('sin_fila', s.name);
      continue;
    end if;

    if not s.reads then
      r := pg_temp.attack(format('select to_jsonb(count(*)) from public.%I where %s', s.name, v_mine), s.name);
      if not (coalesce(r.state = '42501', false) or coalesce(r.result = '0'::jsonb, false)) then
        insert into problems values ('select', format('%s · %s %s', s.name, r.result, r.message));
      end if;
    end if;

    select string_agg(quote_ident(attname), ', ' order by attnum) into v_cols
    from pg_attribute
    where attrelid = format('public.%I', s.name)::regclass and attnum > 0 and not attisdropped
      and attidentity = '' and attgenerated = '';
    r := pg_temp.attack(format(
      'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, %L) returning to_jsonb(true)',
      s.name, v_cols, v_cols, s.name, v_row), s.name);
    if r.changed or r.state is distinct from '42501' then
      insert into problems values ('insert', format('%s · %s %s', s.name, r.state, r.message));
    end if;

    for c in
      select format('delete from public.%I where %s', s.name, v_mine) as sql
      union all select format('delete from public.%I', s.name)
      union all
      select format('update public.%I set %I = %I where %s', s.name, attname, attname, v_mine)
      from pg_attribute
      where attrelid = format('public.%I', s.name)::regclass and attnum > 0 and not attisdropped
        and attidentity = '' and attgenerated = ''
      union all
      -- Sin filtro y con un valor fijo (de una fila ajena): «set c = c» leería la columna y
      -- entonces la política de lectura taparía una política de update demasiado abierta.
      select format('update public.%I set %I = %L /* solo ajeno */', s.name, attname, v_row ->> attname)
      from pg_attribute
      where attrelid = format('public.%I', s.name)::regclass and attnum > 0 and not attisdropped
        and attidentity = '' and attgenerated = ''
      -- Colgar filas propias de C1.
      union all select format('update public.%I set %I = %L', s.name, s.owner, s.c1_value)
      where s.owner is not null
    loop
      -- En el update sin filtro, las filas propias de C2 solo harían ruido (chocar con
      -- claves al copiar el valor de C1): se quitan antes, dentro de la misma subtransacción.
      r := pg_temp.attack(c.sql, s.name,
        case when c.sql like '%solo ajeno%' and s.owner is not null
              and s.name not in ('tenant_members', 'profiles')
          then format('delete from public.%I where not coalesce((%s), false)', s.name, s.protected) end);
      -- Sobre lo suyo puede haber restricciones legítimas: solo importa lo de C1,
      -- salvo que el intento apunte a ello y no lo pare el permiso.
      if r.changed or (r.state is not null and r.state <> '42501') then
        insert into problems values ('cambia', format('%s · %s · %s %s', s.name, c.sql, r.state, r.message));
      end if;
    end loop;
  end loop;
end
$tables$;

-- ----- Funciones SECURITY DEFINER que reciben el negocio, con lo de C1 -----
create temp view tenant_functions as
select p.proname::text as name, p.proargnames[1:p.pronargs] as arg_names
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.prosecdef
  and has_function_privilege('authenticated', p.oid, 'execute')
  and exists (select 1 from unnest(p.proargnames[1:p.pronargs]) n where n like 'p\_tenant%');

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

-- Contestan algo a C2 porque hablan de C2 o del negocio, no de C1.
create temp table own_answers (function text, reason text);
insert into own_answers values
  ('client_access_state', 'el estado de acceso de quien llama'),
  ('get_my_client_payment', 'la cuota de quien llama'),
  ('get_my_friend_pass', 'el pase de amigo de quien llama'),
  ('grant_health_consent', 'da el permiso de quien llama'),
  ('withdraw_health_consent', 'retira el permiso de quien llama'),
  ('leave_coach', 'da de baja a quien llama');

do $functions$
declare
  f record; r record; v_args text; v_missing text;
  c_refusals constant text[] := array['not_allowed', 'not_found', 'program_not_found',
    'friend_pass_disabled'];
begin
  for f in select * from tenant_functions order by name loop
    select string_agg(n, ', ') into v_missing
    from unnest(f.arg_names) n
    where not exists (select 1 from args a where a.name = n)
      and not exists (select 1 from special_args s where s.function = f.name and s.name = n);
    if v_missing is not null then
      insert into problems values ('funcion', f.name || ' sin valor: ' || v_missing);
      continue;
    end if;
    select string_agg(format('%I => %L', n, coalesce(s.value, a.value)), ', ' order by ord) into v_args
    from unnest(f.arg_names) with ordinality as x(n, ord)
    left join args a on a.name = n
    left join special_args s on s.function = f.name and s.name = n;

    r := pg_temp.attack(
      format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I(%s) x', f.name, v_args), null);
    if r.changed then
      insert into problems values ('funcion', f.name || ' cambia lo protegido');
    elsif r.state is not null and not (r.message = any (c_refusals)) then
      insert into problems values ('funcion', format('%s · %s %s', f.name, r.state, r.message));
    elsif r.result::text like '%SECRETO%' or r.result::text like '%000000000511%'
      or r.result::text like '%' || current_setting('t.c1_program') || '%'
      or r.result::text like '%' || current_setting('t.c1_workout') || '%' then
      insert into problems values ('funcion', format('%s habla de C1: %s', f.name, r.result));
    elsif r.state is null and r.result not in ('[]', '[null]', '[false]')
      and f.name not in (select function from own_answers) then
      insert into problems values ('funcion', format('%s responde %s', f.name, r.result));
    end if;
  end loop;
end
$functions$;

-- ----- sync_workout: un entreno propio con piezas de C1 dentro -----
do $sync$
declare
  r record; v record;
  v_base jsonb := jsonb_build_object(
    'id', current_setting('t.c2_workout'), 'started_at', now() - interval '1 hour',
    'last_changed_at', now(), 'performed_on', current_date);
  v_item jsonb := jsonb_build_object(
    'id', current_setting('t.c2_we'), 'exercise_id', current_setting('t.c2_exercise'),
    'position', 1, 'changed_at', now());
  v_set jsonb := jsonb_build_object(
    'id', current_setting('t.c1_set'), 'set_number', 2, 'recorded_at', now(), 'weight_kg', 1, 'reps', 1);
begin
  for v in
    select * from (values
      ('un entreno nuevo en la rutina de C1', v_base
        || jsonb_build_object('id', gen_random_uuid(), 'program_id', current_setting('t.c1_program'), 'day_number', 1)),
      ('el ejercicio de un entreno de C1', v_base || jsonb_build_object('exercises',
        jsonb_build_array(v_item || jsonb_build_object('id', current_setting('t.c1_we'))))),
      ('una serie de C1', v_base || jsonb_build_object('exercises',
        jsonb_build_array(v_item || jsonb_build_object('sets', jsonb_build_array(v_set)))))
    ) as x (what, payload)
  loop
    r := pg_temp.attack(format('select to_jsonb(x) from public.sync_workout(%L, %L) x',
      current_setting('t.tenant'), v.payload), null);
    -- Solo importa lo de C1: puede negarse o ignorar la pieza ajena.
    if r.changed then
      insert into problems values ('sync', v.what);
    end if;
  end loop;
end
$sync$;

set local role postgres;

select is(
  (select string_agg(name, ', ') from tenant_tables where name not in (select name from scope)),
  null, 'todas las tablas con tenant_id están clasificadas');
select ok((select count(*) from tenant_functions) >= 40, 'se encuentran las funciones que reciben el negocio');
select is((select string_agg(detail, E'\n') from problems where kind = 'sin_fila'), null,
  'todas tienen una fila con la que probar');
select is((select string_agg(detail, E'\n') from problems where kind = 'select'), null,
  'C2 no lee lo de C1 ni lo que es solo del coach');
select is((select string_agg(detail, E'\n') from problems where kind = 'insert'), null,
  'C2 no inserta filas de C1');
select is((select string_agg(detail, E'\n') from problems where kind = 'cambia'), null,
  'C2 no cambia ni borra lo de C1, ni le cuelga filas');
select is((select string_agg(detail, E'\n') from problems where kind = 'funcion'), null,
  'con los identificadores de C1, las funciones le dicen que no, o nada');
select is((select string_agg(detail, E'\n') from problems where kind = 'sync'), null,
  'sync_workout no deja tocar nada de C1 desde un entreno propio');
-- Control: si C1 no viera lo suyo, los ceros de arriba no dirían nada.
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-000000000511","role":"authenticated"}';
select ok((select count(*) from public.workout_sets) = 1 and (select count(*) from public.programs) = 1,
  'C1 sí ve lo suyo, y solo lo suyo');

select * from finish();
rollback;
