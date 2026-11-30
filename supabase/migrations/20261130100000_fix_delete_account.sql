-- =====================================================================
-- Migración 27: arreglos de seguridad al borrar la cuenta (revisión de
-- la Fase 4, rama fix/seguridad-borrar-cuenta)
--
-- 1. delete_my_account:
--    a) borra las filas de límite de intentos con la clave real
--       ('user:' || uuid, la de join_tenant_with_code); antes buscaba el
--       uuid a secas y nunca borraba nada.
--    b) bloquea antes las filas de sus negocios en `tenants`.
--       join_tenant_with_code ya bloquea esa fila con `for update` antes
--       de dar de alta: así un cliente que se une a la vez o espera y
--       falla, o entra antes y la comprobación lo ve y para el borrado.
-- 2. has_health_consent: ya no responde por cualquiera. Solo por uno
--    mismo o, si eres owner/staff de ese negocio, por sus miembros.
--    Sin sesión (auth.uid() nulo: migraciones, seed, servidor) responde
--    como antes; anon no tiene permiso de ejecución.
-- 3. export_my_data: las series de calentamiento van antes que las
--    efectivas con el mismo número (antes el orden era al azar).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. BORRAR MI CUENTA
-- ---------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user   uuid := auth.uid();
  v_tenant uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  -- Primero, sus negocios: es la misma fila que bloquea
  -- join_tenant_with_code antes de dar de alta a un cliente.
  perform 1
  from public.tenants t
  where t.id in (select o.tenant_id from public.tenant_members o
                 where o.user_id = v_user and o.role = 'owner')
  order by t.id
  for update;

  -- Después, sus pertenencias y las de los clientes de sus negocios.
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

  delete from public.tenants t
  where t.id in (select o.tenant_id from public.tenant_members o
                 where o.user_id = v_user and o.role = 'owner');

  for v_tenant in
    select m.tenant_id from public.tenant_members m where m.user_id = v_user
  loop
    perform private.purge_member_data(v_tenant, v_user);
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (v_tenant, null, 'member.account_deleted', '{}'::jsonb);
  end loop;

  update public.audit_log
  set actor_id = null
  where actor_id = v_user;
  update public.audit_log
  set meta = meta - 'user_id'
  where meta ->> 'user_id' = v_user::text;

  -- La clave es la de private.invite_attempt_key / join_tenant_with_code.
  delete from private.rate_limit_hits where key = 'user:' || v_user::text;

  delete from public.profiles where user_id = v_user;

  delete from auth.users where id = v_user;
end;
$$;


-- ---------------------------------------------------------------------
-- 2. ¿TIENE CONSENTIMIENTO DE SALUD? Solo para quien puede saberlo.
-- ---------------------------------------------------------------------
create or replace function public.has_health_consent(p_tenant uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.uid() is null
          or p_user = auth.uid()
          or public.is_member(p_tenant, array['owner','staff']))
     and exists (
       select 1 from public.health_consents c
       where c.tenant_id = p_tenant and c.user_id = p_user and c.withdrawn_at is null
     );
$$;


-- ---------------------------------------------------------------------
-- 3. DESCARGAR MIS DATOS: igual que antes, pero las series salen en un
--    orden fijo. Calentamiento y efectivas comparten set_number (1..5):
--    primero el calentamiento, luego por número y por lado.
-- ---------------------------------------------------------------------
create or replace function public.export_my_data()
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
                          select jsonb_agg(to_jsonb(s) order by s.is_warmup desc, s.set_number, s.side)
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
