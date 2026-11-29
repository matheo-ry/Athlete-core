-- =====================================================================
-- Migración 26: borrar la propia cuenta y descargar los propios datos
-- (Fase 4, PR 4.3b)
--
-- DECISIONES D-fase4-1, D-fase4-9, D-fase4-10 y D-fase4-11.
-- Borra datos: OK escrito del propietario en D-fase4-1, solo en local y
-- staging. Producción nunca (regla de oro 12).
--
-- 1. delete_my_account: borra el negocio propio (si no tiene clientes
--    activos), los datos en los negocios donde es cliente, el perfil y
--    la cuenta de auth.users.
-- 2. export_my_data: un JSON con todo lo de quien llama.
--
-- Claves foráneas: no hace falta cambiar ninguna (D-4.3b-3). Todo lo que
-- apunta a auth.users es `on delete cascade` (lo suyo) o `on delete set
-- null` (`created_by` de ejercicios, rutinas, reglas y códigos: lo que
-- hizo un coach en un negocio que sigue). Lo que apunta a tenants es
-- `on delete cascade`.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. BORRAR MI CUENTA (D-fase4-9)
--    Errores:
--      'not_authenticated'         sin sesión
--      'owner_has_active_clients'  es dueño de un negocio con algún
--                                  cliente activo: primero, la baja
-- ---------------------------------------------------------------------
create function public.delete_my_account()
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user   uuid := auth.uid();
  v_tenant uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  -- Bloquea sus pertenencias y, en sus negocios, las de los clientes:
  -- nadie se une ni se reactiva mientras se comprueba y se borra.
  perform 1
  from public.tenant_members m
  where m.user_id = v_user
     or m.tenant_id in (select o.tenant_id from public.tenant_members o
                        where o.user_id = v_user and o.role = 'owner')
  for update;

  if exists (
    select 1
    from public.tenant_members o
    join public.tenant_members c on c.tenant_id = o.tenant_id
    where o.user_id = v_user and o.role = 'owner'
      and c.role = 'client' and c.status = 'active'
  ) then
    raise exception 'owner_has_active_clients';
  end if;

  -- Sus negocios, enteros: todo cae en cascada desde tenants (clientes
  -- dados de baja, catálogo, rutinas, entrenos, marca, audit_log…).
  delete from public.tenants t
  where t.id in (select o.tenant_id from public.tenant_members o
                 where o.user_id = v_user and o.role = 'owner');

  -- Donde es cliente (o staff), lo mismo que una purga (D-fase4-8).
  for v_tenant in
    select m.tenant_id from public.tenant_members m where m.user_id = v_user
  loop
    perform private.purge_member_data(v_tenant, v_user);
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (v_tenant, null, 'member.account_deleted', '{}'::jsonb);
  end loop;

  -- Su uuid desaparece de los apuntes que quedan en otros negocios
  -- (D-4.3b-2): la cuenta ya no existe y no debe quedar rastro suyo.
  update public.audit_log
  set actor_id = null
  where actor_id = v_user;
  update public.audit_log
  set meta = meta - 'user_id'
  where meta ->> 'user_id' = v_user::text;

  -- Lo que se guardó para limitar intentos con su usuario.
  delete from private.rate_limit_hits where key = v_user::text;

  delete from public.profiles where user_id = v_user;

  -- Al final, la cuenta. Sus sesiones e identidades caen en cascada en
  -- el esquema auth; los `created_by` que queden pasan a null.
  delete from auth.users where id = v_user;
end;
$$;


-- ---------------------------------------------------------------------
-- 2. DESCARGAR MIS DATOS (D-fase4-10)
--    Solo filas de quien llama, de todos sus negocios (también de los que
--    le dieron de baja: los datos siguen siendo suyos). Las filas van con
--    to_jsonb para que las columnas nuevas (p. ej. `workouts.note`,
--    `workout_sets.is_warmup`) salgan solas (D-4.3b-4). Se quita
--    `created_by`: es el uuid de un coach, no un dato de quien descarga.
-- ---------------------------------------------------------------------
create function public.export_my_data()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  return jsonb_build_object(
    'schema_version', 1,
    'generated_at', now(),

    'profile', (
      select to_jsonb(p) || jsonb_build_object(
        'email', (select u.email from auth.users u where u.id = v_user))
      from public.profiles p where p.user_id = v_user
    ),

    'spaces', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tenant_id', m.tenant_id, 'tenant_name', t.name,
               'role', m.role, 'status', m.status, 'joined_at', m.created_at)
             order by m.created_at)
      from public.tenant_members m
      join public.tenants t on t.id = m.tenant_id
      where m.user_id = v_user
    ), '[]'::jsonb),

    'consents', jsonb_build_object(
      'terms', (select jsonb_build_object('version', p.terms_version,
                                          'accepted_at', p.terms_accepted_at)
                from public.profiles p where p.user_id = v_user),
      'health', coalesce((
        select jsonb_agg(to_jsonb(h) order by h.tenant_id)
        from public.health_consents h where h.user_id = v_user
      ), '[]'::jsonb)
    ),

    'workouts', coalesce((
      select jsonb_agg(to_jsonb(w) || jsonb_build_object('exercises', coalesce((
               select jsonb_agg(to_jsonb(we) || jsonb_build_object(
                        'exercise_name', e.name,
                        'exercise_library_key', e.library_key,
                        'sets', coalesce((
                          select jsonb_agg(to_jsonb(s) order by s.set_number)
                          from public.workout_sets s
                          where s.tenant_id = we.tenant_id and s.workout_exercise_id = we.id
                        ), '[]'::jsonb))
                      order by we.position)
               from public.workout_exercises we
               join public.exercises e on e.tenant_id = we.tenant_id and e.id = we.exercise_id
               where we.tenant_id = w.tenant_id and we.workout_id = w.id
             ), '[]'::jsonb))
             order by w.performed_on, w.started_at)
      from public.workouts w where w.client_id = v_user
    ), '[]'::jsonb),

    'body_weights', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.measured_on)
      from public.body_weights b where b.user_id = v_user
    ), '[]'::jsonb),

    'body_measurements', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.measured_on, b.kind)
      from public.body_measurements b where b.user_id = v_user
    ), '[]'::jsonb),

    'exercise_setups', coalesce((
      select jsonb_agg(to_jsonb(s) || jsonb_build_object(
               'exercise_name', e.name, 'exercise_library_key', e.library_key)
             order by s.tenant_id, e.name)
      from public.client_exercise_setups s
      join public.exercises e on e.tenant_id = s.tenant_id and e.id = s.exercise_id
      where s.client_id = v_user
    ), '[]'::jsonb),

    'missed_days', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.missed_on)
      from public.program_missed_days d
      join public.programs p on p.tenant_id = d.tenant_id and p.id = d.program_id
      where p.client_id = v_user
    ), '[]'::jsonb),

    'missed_day_rules', coalesce((
      select jsonb_agg((to_jsonb(r) - 'created_by') order by r.starts_on)
      from public.program_missed_day_rules r
      join public.programs p on p.tenant_id = r.tenant_id and p.id = r.program_id
      where p.client_id = v_user
    ), '[]'::jsonb),

    'programs', coalesce((
      select jsonb_agg((to_jsonb(p) - 'created_by') || jsonb_build_object('blocks', coalesce((
               select jsonb_agg(to_jsonb(b) || jsonb_build_object('days', coalesce((
                        select jsonb_agg(to_jsonb(d) || jsonb_build_object('exercises', coalesce((
                                 select jsonb_agg(to_jsonb(de) || jsonb_build_object(
                                          'exercise_name', e.name,
                                          'exercise_library_key', e.library_key,
                                          'sets', coalesce((
                                            select jsonb_agg(to_jsonb(ps) order by ps.position)
                                            from public.program_sets ps
                                            where ps.tenant_id = de.tenant_id and ps.day_exercise_id = de.id
                                          ), '[]'::jsonb))
                                        order by de.position)
                                 from public.program_day_exercises de
                                 join public.exercises e on e.tenant_id = de.tenant_id and e.id = de.exercise_id
                                 where de.tenant_id = d.tenant_id and de.day_id = d.id
                               ), '[]'::jsonb))
                               order by d.day_number)
                        from public.program_days d
                        where d.tenant_id = b.tenant_id and d.block_id = b.id
                      ), '[]'::jsonb))
                      order by b.position)
               from public.program_blocks b
               where b.tenant_id = p.tenant_id and b.program_id = p.id
             ), '[]'::jsonb))
             order by p.created_at)
      from public.programs p where p.client_id = v_user
    ), '[]'::jsonb)
  );
end;
$$;


-- ---------------------------------------------------------------------
-- 3. PERMISOS (D-fase4-11): solo con sesión.
-- ---------------------------------------------------------------------
revoke all on function public.delete_my_account() from public, anon;
revoke all on function public.export_my_data()    from public, anon;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.export_my_data()    to authenticated;
