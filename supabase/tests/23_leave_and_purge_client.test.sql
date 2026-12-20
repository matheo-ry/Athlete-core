-- =====================================================================
-- Dejar a un coach y borrar para siempre a un cliente dado de baja
-- (PR 4.3a). DECISIONES D-055, D-fase4-7, D-fase4-8 y D-fase4-11.
--
-- Usuarios inventados: I es la coach de "Iron" (plan free = 3 plazas);
-- N, la coach de "Norte" (plan starter). A, B y F son clientes de Iron
-- (lleno); F también es clienta de Norte. X todavía no está en ninguno.
-- =====================================================================
begin;
-- En staging, el usuario temporal de la CLI (cli_login_postgres) es miembro
-- de postgres pero no asume el rol automáticamente ni tiene permisos sobre
-- "extensions" ni "auth". Asumimos postgres y concedemos uso de "extensions"
-- a public para que pgTAP siga disponible tras cualquier "reset role;".
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(25);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'coach-iron@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'coach-norte@example.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'client-ana@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'client-bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'client-fran@example.test'),
  ('00000000-0000-4000-8000-0000000000c4', 'client-xavi@example.test');

select set_config('t.i', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select set_config('t.n', '{"sub":"00000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select set_config('t.a', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select set_config('t.b', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select set_config('t.f', '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select set_config('t.x', '{"sub":"00000000-0000-4000-8000-0000000000c4","role":"authenticated"}', true);
select set_config('t.ana',  '00000000-0000-4000-8000-0000000000c1', true);
select set_config('t.fran', '00000000-0000-4000-8000-0000000000c3', true);

-- Todo lo que un cliente puede tener en un negocio, escrito como postgres:
-- una rutina con su día faltado y su regla, un entreno con una serie,
-- consentimiento de salud, peso, medida y set-up.
create function pg_temp.fill(p_tenant uuid, p_user uuid) returns void language plpgsql as $fn$
declare
  v_ex  uuid;
  v_pr  uuid;
  v_w   uuid := gen_random_uuid();
  v_we  uuid := gen_random_uuid();
begin
  insert into public.exercises (tenant_id, name, measurement)
  values (p_tenant, 'Sentadilla de prueba', 'weight_reps') returning id into v_ex;
  insert into public.programs (tenant_id, name, client_id, starts_on)
  values (p_tenant, 'Rutina de prueba', p_user, current_date) returning id into v_pr;
  insert into public.program_blocks (tenant_id, program_id, position, cycle_days)
  values (p_tenant, v_pr, 1, 7);
  insert into public.program_missed_day_rules (tenant_id, program_id, rule, starts_on)
  values (p_tenant, v_pr, 'lose', current_date);
  insert into public.program_missed_days (tenant_id, program_id, day_number, missed_on)
  values (p_tenant, v_pr, 1, current_date - 1);
  insert into public.workouts (id, tenant_id, client_id, program_id, day_number, performed_on,
                               started_at, last_changed_at)
  values (v_w, p_tenant, p_user, v_pr, 1, current_date, now() - interval '1 hour', now());
  insert into public.workout_exercises (id, tenant_id, workout_id, position, exercise_id, changed_at)
  values (v_we, p_tenant, v_w, 1, v_ex, now());
  insert into public.workout_sets (id, tenant_id, workout_id, workout_exercise_id, set_number,
                                   weight_kg, reps, recorded_at)
  values (gen_random_uuid(), p_tenant, v_w, v_we, 1, 100, 5, now());
  insert into public.health_consents (tenant_id, user_id, granted_at, text_version)
  values (p_tenant, p_user, now(), 'test-1');
  insert into public.body_weights (tenant_id, user_id, measured_on, weight_kg)
  values (p_tenant, p_user, current_date, 70);
  insert into public.body_measurements (tenant_id, user_id, measured_on, kind, value_cm)
  values (p_tenant, p_user, current_date, 'waist', 80);
  insert into public.client_exercise_setups (tenant_id, client_id, exercise_id, setup)
  values (p_tenant, p_user, v_ex, 'Asiento 2');
end;
$fn$;

-- Las tablas de negocio que guardan filas de un usuario: las que tienen
-- `tenant_id` y `user_id` o `client_id`. Excepción: `trial_usages`
-- ("esta cuenta ya probó con este coach"), que la purga NO debe borrar
-- (D-fase5-12, PR 5.4; lo prueba el test 28).
create function pg_temp.user_tables() returns setof text language sql as $fn$
  select c.table_name::text
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema and t.table_name = c.table_name
  where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
    and c.column_name in ('user_id', 'client_id')
    and c.table_name <> 'trial_usages'
    and exists (select 1 from information_schema.columns k
                where k.table_schema = 'public' and k.table_name = c.table_name
                  and k.column_name = 'tenant_id')
$fn$;

-- Cuántas filas de ese usuario hay en ese negocio, sumando todas esas
-- tablas y las hijas de sus entrenos y rutinas.
create function pg_temp.rows_of(p_tenant uuid, p_user uuid) returns int language plpgsql as $fn$
declare
  v_table text;
  v_col   text;
  v_n     int;
  v_total int := 0;
begin
  for v_table, v_col in
    select c.table_name, c.column_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name in ('user_id', 'client_id')
      and c.table_name in (select pg_temp.user_tables())
  loop
    execute format('select count(*) from public.%I where tenant_id = $1 and %I = $2', v_table, v_col)
      into v_n using p_tenant, p_user;
    v_total := v_total + v_n;
  end loop;
  -- Las hijas no llevan el usuario: se cuentan por su entreno o su rutina.
  select v_total
    + (select count(*) from public.workout_exercises e
       join public.workouts w on w.id = e.workout_id
       where e.tenant_id = p_tenant and w.client_id = p_user)
    + (select count(*) from public.workout_sets s
       join public.workouts w on w.id = s.workout_id
       where s.tenant_id = p_tenant and w.client_id = p_user)
    + (select count(*) from public.program_blocks b
       join public.programs p on p.id = b.program_id
       where b.tenant_id = p_tenant and p.client_id = p_user)
    + (select count(*) from public.program_missed_days d
       join public.programs p on p.id = d.program_id
       where d.tenant_id = p_tenant and p.client_id = p_user)
    + (select count(*) from public.program_missed_day_rules r
       join public.programs p on p.id = r.program_id
       where r.tenant_id = p_tenant and p.client_id = p_user)
  into v_total;
  return v_total;
end;
$fn$;

-- ----- Los negocios y sus clientes -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select set_config('t.iron', public.create_tenant('Iron', 'test-terms')::text, true);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select set_config('t.norte', public.create_tenant('Norte', 'test-terms')::text, true);
set local role postgres;
update public.tenants set plan = 'starter' where id = current_setting('t.norte')::uuid;
select set_config('t.code_iron',
  (select code from public.tenant_invites where tenant_id = current_setting('t.iron')::uuid and is_active), true);
select set_config('t.code_norte',
  (select code from public.tenant_invites where tenant_id = current_setting('t.norte')::uuid and is_active), true);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.a'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
select set_config('request.jwt.claims', current_setting('t.b'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
select set_config('request.jwt.claims', current_setting('t.f'), true);
select public.join_tenant_with_code(current_setting('t.code_iron'));
select public.join_tenant_with_code(current_setting('t.code_norte'));
set local role postgres;

select pg_temp.fill(current_setting('t.norte')::uuid, current_setting('t.fran')::uuid);
select pg_temp.fill(current_setting('t.iron')::uuid,  current_setting('t.fran')::uuid);

set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.n'), true);
select public.archive_client(current_setting('t.norte')::uuid, current_setting('t.fran')::uuid);
set local role postgres;

-- ----- La purga cubre todas las tablas con datos de un usuario -----
select set_eq(
  $$ select pg_temp.user_tables() $$,
  array['tenant_members', 'programs', 'workouts', 'health_consents', 'body_weights',
        'body_measurements', 'client_exercise_setups', 'client_subscriptions'],
  'Una tabla nueva con datos de un usuario obliga a revisar private.purge_member_data'
);
select is(pg_temp.rows_of(current_setting('t.norte')::uuid, current_setting('t.fran')::uuid), 12,
  'Antes de purgar, F tiene en Norte una fila en cada tabla');

-- ----- Criterio 3: no se purga a un cliente activo -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  format('select public.purge_client_data(%L, %L)', current_setting('t.iron'), current_setting('t.ana')),
  'P0001', 'client_is_active', 'D-fase4-8: I no puede purgar a A mientras está activa'
);

-- ----- Criterio 2: el dueño no deja su negocio -----
select throws_ok(
  format('select public.leave_coach(%L)', current_setting('t.iron')),
  'P0001', 'owner_cannot_leave', 'D-fase4-7: la dueña no puede dejar su propio negocio'
);

-- ----- Criterio 1: A deja Iron y la plaza se libera -----
select set_config('request.jwt.claims', current_setting('t.x'), true);
select is(public.join_tenant_with_code(current_setting('t.code_iron')) ->> 'status', 'plan_full',
  'Antes de que A se vaya, Iron está lleno');
select set_config('request.jwt.claims', current_setting('t.a'), true);
select lives_ok(
  format('select public.leave_coach(%L)', current_setting('t.iron')),
  'D-fase4-7: A deja a su coach'
);
select is(
  (select status from public.my_spaces() where tenant_id = current_setting('t.iron')::uuid),
  'archived', 'D-fase4-7: A queda dada de baja (archived), como en D-055'
);
select throws_ok(
  format('select public.leave_coach(%L)', current_setting('t.iron')),
  'P0001', 'not_found', 'Dejar otra vez a un coach que ya no es el suyo da error'
);
select throws_ok(
  format('select public.leave_coach(%L)', current_setting('t.norte')),
  'P0001', 'not_found', 'No se deja a un coach del que no se es cliente'
);
select is(public.join_tenant_with_code(current_setting('t.code_iron')) ->> 'status', 'archived',
  'D-055: para volver, A necesita que su coach la reactive');
select set_config('request.jwt.claims', current_setting('t.x'), true);
select is(public.join_tenant_with_code(current_setting('t.code_iron')) ->> 'status', 'joined',
  'D-fase4-7: la plaza de A queda libre al momento');
set local role postgres;
select is(
  (select meta from public.audit_log
   where tenant_id = current_setting('t.iron')::uuid and action = 'member.left'),
  jsonb_build_object('user_id', current_setting('t.ana')::uuid),
  'D-fase4-7: queda el apunte member.left, solo con el uuid'
);

-- ----- Criterio 5: nadie más purga -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.i'), true);
select throws_ok(
  format('select public.purge_client_data(%L, %L)', current_setting('t.norte'), current_setting('t.fran')),
  'P0001', 'not_allowed', 'I no puede purgar a F en un negocio que no es suyo'
);
select set_config('request.jwt.claims', current_setting('t.a'), true);
select throws_ok(
  format('select public.purge_client_data(%L, %L)', current_setting('t.iron'), current_setting('t.ana')),
  'P0001', 'not_allowed', 'Una clienta no purga a nadie, ni siquiera a sí misma'
);
select set_config('request.jwt.claims', current_setting('t.f'), true);
select throws_ok(
  format('select public.purge_client_data(%L, %L)', current_setting('t.norte'), current_setting('t.fran')),
  'P0001', 'not_allowed', 'Una clienta dada de baja tampoco se purga a sí misma'
);
select set_config('request.jwt.claims', current_setting('t.n'), true);
select throws_ok(
  format('select public.purge_client_data(%L, %L)', current_setting('t.norte'), current_setting('t.ana')),
  'P0001', 'not_found', 'No se purga a quien no es cliente de ese negocio'
);

-- ----- Criterio 4: N purga a F en Norte -----
select lives_ok(
  format('select public.purge_client_data(%L, %L)', current_setting('t.norte'), current_setting('t.fran')),
  'D-fase4-8: la dueña de Norte purga a F, dada de baja'
);
set local role postgres;
select is(pg_temp.rows_of(current_setting('t.norte')::uuid, current_setting('t.fran')::uuid), 0,
  'D-fase4-8: no queda ninguna fila de F en Norte');
select is(pg_temp.rows_of(current_setting('t.iron')::uuid, current_setting('t.fran')::uuid), 12,
  'D-fase4-8: las filas de F en Iron siguen todas');
select is(
  (select meta from public.audit_log
   where tenant_id = current_setting('t.norte')::uuid and action = 'member.purged'),
  jsonb_build_object('user_id', current_setting('t.fran')::uuid),
  'D-fase4-8: queda member.purged con el uuid y nada más'
);
select ok(
  exists (select 1 from auth.users where id = current_setting('t.fran')::uuid),
  'D-055: la cuenta de F no se toca'
);

-- ----- Criterio 6: F vuelve a Norte como clienta nueva -----
set local role authenticated;
select set_config('request.jwt.claims', current_setting('t.f'), true);
select is(public.join_tenant_with_code(current_setting('t.code_norte')) ->> 'status', 'joined',
  'D-fase4-8: tras la purga, F se une otra vez a Norte con el código');

-- ----- Criterio 7: sin sesión no se llama a nada -----
select throws_ok(
  format('select private.purge_member_data(%L, %L)', current_setting('t.norte'), current_setting('t.fran')),
  '42501', null, 'La función privada no se puede llamar con sesión'
);
set local role postgres;
set local request.jwt.claims to '{}';
set local role anon;
select throws_ok(
  format('select public.leave_coach(%L)', current_setting('t.iron')),
  '42501', null, 'D-fase4-11: anon no puede llamar a leave_coach'
);
select throws_ok(
  format('select public.purge_client_data(%L, %L)', current_setting('t.norte'), current_setting('t.fran')),
  '42501', null, 'D-fase4-11: anon no puede llamar a purge_client_data'
);
set local role postgres;

select * from finish();
rollback;
