-- =====================================================================
-- Migración 25: dejar a un coach y borrar para siempre los datos de un
-- cliente dado de baja (Fase 4, PR 4.3a)
--
-- DECISIONES D-055, D-fase4-1, D-fase4-7, D-fase4-8 y D-fase4-11.
-- Borra datos: OK escrito del propietario en D-fase4-1, solo en local y
-- staging. Producción nunca (regla de oro 12).
--
-- 1. private.purge_member_data: borra todo lo de un usuario en UN negocio.
--    La reutilizará el 4.3b (borrar la cuenta).
-- 2. leave_coach: el cliente deja a un coach (= baja, con su apunte).
-- 3. purge_client_data: el dueño borra a un cliente dado de baja.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. BORRAR TODO LO DE UN USUARIO EN UN NEGOCIO
--    Privada: no comprueba permisos, lo hace quien la llama. Cada tabla
--    se borra a mano, aunque algunas caerían en cascada al quitar la
--    pertenencia: así se ve en un solo sitio qué se borra, y una cascada
--    que cambie en el futuro no deja datos olvidados.
--    Borra filas enteras: las columnas nuevas (`workouts.note`,
--    `workout_sets.is_warmup`…) se van con ellas.
--    El test 23 recorre todas las tablas con `tenant_id` y una columna
--    de usuario: si una tabla nueva no se añade aquí, falla.
--    `audit_log` no se toca: solo guarda uuids, sin nombres ni emails, y
--    es el registro de lo que pasó (D-fase4-8).
-- ---------------------------------------------------------------------
create function private.purge_member_data(p_tenant uuid, p_user uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  -- Entrenos: sus ejercicios y series caen en cascada.
  delete from public.workouts
  where tenant_id = p_tenant and client_id = p_user;

  -- Sus rutinas asignadas: bloques, días, ejercicios, series, días
  -- faltados y regla del día saltado caen en cascada. Se borran también
  -- a mano para no depender de la cascada.
  delete from public.program_missed_days d
  using public.programs p
  where d.tenant_id = p_tenant and p.tenant_id = p_tenant
    and d.program_id = p.id and p.client_id = p_user;
  delete from public.program_missed_day_rules r
  using public.programs p
  where r.tenant_id = p_tenant and p.tenant_id = p_tenant
    and r.program_id = p.id and p.client_id = p_user;
  delete from public.programs
  where tenant_id = p_tenant and client_id = p_user;

  -- Datos de salud (D-126) y set-ups (D-122).
  delete from public.body_weights
  where tenant_id = p_tenant and user_id = p_user;
  delete from public.body_measurements
  where tenant_id = p_tenant and user_id = p_user;
  delete from public.health_consents
  where tenant_id = p_tenant and user_id = p_user;
  delete from public.client_exercise_setups
  where tenant_id = p_tenant and client_id = p_user;

  -- Por último, la pertenencia.
  delete from public.tenant_members
  where tenant_id = p_tenant and user_id = p_user;
end;
$$;

revoke all on function private.purge_member_data(uuid, uuid) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. DEJAR A UN COACH (D-fase4-7)
--    Lo mismo que una baja (D-055): queda `archived`, libera la plaza y
--    solo el coach puede reactivarlo. El dueño no puede dejar su negocio.
--    Errores:
--      'owner_cannot_leave'  quien llama es el dueño de ese negocio
--      'not_found'           no es cliente activo de ese negocio
-- ---------------------------------------------------------------------
create function public.leave_coach(p_tenant_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user   uuid := auth.uid();
  v_role   text;
  v_status text;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  select role, status into v_role, v_status
  from public.tenant_members
  where tenant_id = p_tenant_id and user_id = v_user
  for update;

  if found and v_role = 'owner' then
    raise exception 'owner_cannot_leave';
  end if;
  if not found or v_role <> 'client' or v_status <> 'active' then
    raise exception 'not_found';
  end if;

  update public.tenant_members
  set status = 'archived'
  where tenant_id = p_tenant_id and user_id = v_user;

  insert into public.audit_log (tenant_id, actor_id, action, meta)
  values (p_tenant_id, v_user, 'member.left', jsonb_build_object('user_id', v_user));
end;
$$;


-- ---------------------------------------------------------------------
-- 3. BORRAR PARA SIEMPRE A UN CLIENTE DADO DE BAJA (D-fase4-8)
--    Solo el dueño de ese negocio y solo con clientes `archived`. La
--    cuenta de la persona no se toca (D-055): si vuelve con el código,
--    entra como cliente nueva.
--    Errores:
--      'not_allowed'       quien llama no es el dueño de ese negocio
--      'not_found'         no es cliente de ese negocio
--      'client_is_active'  el cliente sigue activo: primero, la baja
-- ---------------------------------------------------------------------
create function public.purge_client_data(p_tenant_id uuid, p_user_id uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_status text;
begin
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;

  -- Bloquea la fila: purgar y reactivar a la vez no pueden cruzarse.
  select status into v_status
  from public.tenant_members
  where tenant_id = p_tenant_id and user_id = p_user_id and role = 'client'
  for update;

  if not found then
    raise exception 'not_found';
  end if;
  if v_status <> 'archived' then
    raise exception 'client_is_active';
  end if;

  perform private.purge_member_data(p_tenant_id, p_user_id);

  insert into public.audit_log (tenant_id, actor_id, action, meta)
  values (p_tenant_id, auth.uid(), 'member.purged', jsonb_build_object('user_id', p_user_id));
end;
$$;


-- ---------------------------------------------------------------------
-- 4. PERMISOS (D-fase4-11): solo con sesión.
-- ---------------------------------------------------------------------
revoke all on function public.leave_coach(uuid)             from public, anon;
revoke all on function public.purge_client_data(uuid, uuid) from public, anon;
grant execute on function public.leave_coach(uuid)             to authenticated;
grant execute on function public.purge_client_data(uuid, uuid) to authenticated;
