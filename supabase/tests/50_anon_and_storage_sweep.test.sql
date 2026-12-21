-- =====================================================================
-- Red de seguridad (segunda parte del test 49): sin sesión, el almacenamiento
-- de logos y todas las funciones SECURITY DEFINER.
--
-- Todo sale del catálogo: una tabla o función nueva entra sola. Lo que es
-- público a propósito está en una lista con su motivo.
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(11);

-- ----- Lo público a propósito -----
create temp table anon_functions (name text, reason text);
insert into anon_functions values
  ('public.email_status', 'al entrar, antes de tener sesión, dice qué paso toca (D-044)'),
  ('public.preview_invite', 'ver de qué coach es un código antes de crear la cuenta');
create temp table anon_tables (name text, reason text);
insert into anon_tables values
  ('public.plan_prices', 'la página de precios es pública; solo lectura');
create temp table public_buckets (id text, reason text);
insert into public_buckets values
  ('logos', 'la marca del coach se ve antes de entrar (D-057)');

create temp table problems (kind text, detail text);
grant select on anon_tables to anon;
grant insert on problems to anon;

create temp view app_relations as
select c.oid, format('%s.%s', n.nspname, c.relname) as name, c.relkind
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S');
grant select on app_relations to anon;

create temp view app_functions as
select p.oid, format('%s.%s', n.nspname, p.proname) as name, p.prosecdef, p.proconfig, p.proacl
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private');

-- ----- Sin sesión: permisos -----
insert into problems
select 'anon_tabla', format('%s · %s', r.name, priv)
from app_relations r
cross join unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) as priv
where r.relkind <> 'S'
  and (has_table_privilege('anon', r.oid, priv)
    or priv in ('select', 'insert', 'update', 'references') and has_any_column_privilege('anon', r.oid, priv))
  and not (priv = 'select' and r.name in (select name from anon_tables));
insert into problems
select 'anon_tabla', format('%s · secuencia', r.name)
from app_relations r
-- El "case" evita preguntar por el permiso de secuencia de algo que no lo es.
where case when r.relkind = 'S' then has_sequence_privilege('anon', r.oid, 'usage,select,update') else false end;

-- ----- Sin sesión: intentándolo -----
set local role anon;
do $anon$
declare r record; v_sql text; v_rows bigint;
begin
  for r in select name, relkind from app_relations where relkind in ('r', 'p', 'v', 'm', 'f') loop
    foreach v_sql in array array[
      format('select count(*) from %s', r.name),
      format('insert into %s default values', r.name),
      format('delete from %s', r.name)
    ] loop
      continue when v_sql like 'select%' and r.name in (select name from anon_tables);
      -- En una vista, escribir falla antes de mirar el permiso; el permiso ya se mira arriba.
      continue when r.relkind in ('v', 'm') and v_sql not like 'select%';
      begin
        if v_sql like 'select%' then
          execute v_sql into v_rows;
        else
          execute v_sql;
        end if;
        insert into problems values ('anon_hace', v_sql);
      exception when others then
        if sqlstate <> '42501' then
          insert into problems values ('anon_hace', format('%s · %s %s', v_sql, sqlstate, sqlerrm));
        end if;
      end;
    end loop;
  end loop;
end
$anon$;
set local role postgres;

select ok((select count(*) from app_relations where relkind = 'r') >= 25, 'se encuentran las tablas');
select is((select string_agg(detail, E'\n') from problems where kind = 'anon_tabla'), null,
  'sin sesión no hay ningún permiso sobre tablas, vistas ni secuencias, salvo lo público');
select is((select string_agg(detail, E'\n') from problems where kind = 'anon_hace'), null,
  'sin sesión no se leen filas ni se escribe en ninguna tabla');

-- ----- Funciones -----
select is(
  (select string_agg(name, ', ' order by name) from app_functions f
   where has_function_privilege('anon', f.oid, 'execute')
     and has_schema_privilege('anon', split_part(f.name, '.', 1), 'usage')),
  (select string_agg(name, ', ' order by name) from anon_functions),
  'sin sesión solo se ejecutan las funciones públicas a propósito');
select is(
  (select string_agg(name, ', ') from app_functions f
   where prosecdef and not exists (select 1 from unnest(f.proconfig) c where c like 'search_path=%')),
  null, 'todas las SECURITY DEFINER tienen search_path fijado');
select is(
  (select string_agg(name, ', ') from app_functions f
   where prosecdef
     -- proacl a null = permisos por defecto, que incluyen a PUBLIC (grantee 0).
     and (f.proacl is null or exists (select 1 from aclexplode(f.proacl) a where a.grantee = 0))),
  null, 'ninguna SECURITY DEFINER se deja ejecutar a PUBLIC');

-- ----- Logos: dos negocios -----
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000050a', 'logo-a@example.test'),
  ('00000000-0000-4000-8000-00000000050b', 'logo-b@example.test'),
  ('00000000-0000-4000-8000-00000000050c', 'logo-ca@example.test'),
  ('00000000-0000-4000-8000-00000000050e', 'logo-cb@example.test'),
  ('00000000-0000-4000-8000-00000000050f', 'logo-sb@example.test');
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000050a","role":"authenticated"}';
select set_config('t.ta', public.create_tenant('Coach A', 'test-terms')::text, true);
select set_config('t.code_a', (select code from public.tenant_invites where is_active), true);
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000050b","role":"authenticated"}';
select set_config('t.tb', public.create_tenant('Coach B', 'test-terms')::text, true);
select set_config('t.code_b', (select code from public.tenant_invites where is_active), true);
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000050c","role":"authenticated"}';
select public.join_tenant_with_code(current_setting('t.code_a'));
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000050e","role":"authenticated"}';
select public.join_tenant_with_code(current_setting('t.code_b'));
set local role postgres;
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('t.tb')::uuid, '00000000-0000-4000-8000-00000000050f', 'staff');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000050a","role":"authenticated"}';
insert into storage.objects (bucket_id, name) values ('logos', current_setting('t.ta') || '/logo.png');
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000050b","role":"authenticated"}';
insert into storage.objects (bucket_id, name) values ('logos', current_setting('t.tb') || '/logo.png');
set local role postgres;

select set_config('t.print', (select o.xmin::text || o::text from storage.objects o
  where bucket_id = 'logos' and name = current_setting('t.ta') || '/logo.png'), true);
select set_config('t.object', (select id::text from storage.objects
  where bucket_id = 'logos' and name = current_setting('t.ta') || '/logo.png'), true);
grant insert on problems to authenticated;

-- El borrado con SQL lo corta un trigger de Storage. Se le quita como hace su API,
-- para probar la política, que es lo que protege de verdad.
set local storage.allow_delete_query = 'true';

do $storage$
declare
  u record; v_sql text; v_rows bigint;
  a text := current_setting('t.ta');
  b text := current_setting('t.tb');
begin
  for u in
    select * from (values
      ('dueño de B', 'authenticated', '00000000-0000-4000-8000-00000000050b'),
      ('staff de B', 'authenticated', '00000000-0000-4000-8000-00000000050f'),
      ('cliente de B', 'authenticated', '00000000-0000-4000-8000-00000000050e'),
      ('cliente de A', 'authenticated', '00000000-0000-4000-8000-00000000050c'),
      ('sin sesión', 'anon', null)
    ) as t (who, role, id)
  loop
    foreach v_sql in array array[
      -- subir, sobrescribir (upsert), cambiar, borrar, llevarse uno propio y listar
      format('insert into storage.objects (bucket_id, name) values (''logos'', %L)', a || '/intruso.png'),
      format('insert into storage.objects (id, bucket_id, name) values (%L, ''logos'', %L) on conflict (id) do update set updated_at = now()',
        current_setting('t.object'), a || '/logo.png'),
      format('update storage.objects set updated_at = now() where bucket_id = ''logos'' and name = %L', a || '/logo.png'),
      'update storage.objects set updated_at = now()',
      format('delete from storage.objects where bucket_id = ''logos'' and name = %L', a || '/logo.png'),
      'delete from storage.objects',
      format('update storage.objects set name = %L where name = %L', a || '/colado.png', b || '/logo.png'),
      format('select 1 from storage.objects where name like %L', a || '/%')
    ] loop
      -- Cada intento se deshace; solo cuenta cuántas filas de A habría tocado o visto.
      begin
        perform set_config('request.jwt.claims',
          coalesce(json_build_object('sub', u.id, 'role', u.role)::text, ''), true);
        execute format('set local role %I', u.role);
        execute v_sql;
        get diagnostics v_rows = row_count;
        execute 'set local role postgres';
        if (select count(*) from storage.objects where bucket_id = 'logos' and name like a || '/%') <> 1
          or current_setting('t.print') is distinct from (select o.xmin::text || o::text from storage.objects o
               where bucket_id = 'logos' and name = a || '/logo.png')
          or v_sql like 'select%' and v_rows > 0 then
          raise exception using errcode = 'P9998', message = 'fuga';
        end if;
        raise exception using errcode = 'P9999', message = 'deshacer';
      exception when others then
        if sqlstate not in ('P9999', '42501') then
          execute 'set local role postgres';
          insert into problems values ('logos', format('%s · %s · %s %s', u.who, v_sql, sqlstate, sqlerrm));
        end if;
      end;
    end loop;
  end loop;
end
$storage$;
set local role postgres;

select is((select string_agg(detail, E'\n') from problems where kind = 'logos'), null,
  'nadie ajeno sube, sobrescribe, cambia, borra ni lista los logos de A');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000050b","role":"authenticated"}';
select throws_ok(
  $$ select public.set_logo(current_setting('t.tb')::uuid, current_setting('t.ta') || '/logo.png') $$,
  'P0001', 'invalid_path', 'B no puede usar el archivo de A como su logo');
set local request.jwt.claims to '{"sub":"00000000-0000-4000-8000-00000000050a","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'logos'), 1,
  'la dueña de A lista solo el suyo');
set local role postgres;

select is(
  (select string_agg(id, ', ') from storage.buckets where public and id not in (select id from public_buckets)),
  null, 'los únicos espacios de archivos públicos son los listados');
select is(
  (select string_agg(policyname, ', ') from pg_policies
   where schemaname = 'storage' and (roles && array['anon', 'public']::name[])),
  null, 'ninguna política de Storage vale sin sesión');

select * from finish();
rollback;
