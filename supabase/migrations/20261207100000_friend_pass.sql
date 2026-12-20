-- =====================================================================
-- Migración 37: pase para un amigo y @usuario del coach
-- (Fase 6, PR 6.5, CRÍTICO D-148: no se fusiona sin el OK P6-3)
--
-- DECISIONES D-ideas-9, D-fase5-11, D-fase5-12 y D-fase6-2, 5, 8, 16, 17
-- y 18. Todo nace APAGADO: flag `friend_pass` (release, sin tenant_features
-- no vale para nadie) y ajuste del negocio `tenants.friend_pass_enabled`.
-- Un pase es un `tenant_invites` marcado (`is_friend_pass`, `invited_by`):
-- el cliente activo (no en prueba) lo crea, de un solo uso, y quien entra
-- es un miembro con `trial_ends_at` a 7 días: no gasta plaza y vale "una
-- prueba por cuenta y coach" (trial_usages).
--
-- 1. Flag y columnas: tenants.friend_pass_enabled e instagram_handle,
--    tenant_invites.is_friend_pass / invited_by / used_at,
--    tenant_members.invited_by (on delete set null: composite hacia la
--    pertenencia de quien invitó, así que purgarla las vacía).
-- 2. private.friend_pass_enabled / friend_pass_valid.
-- 3. create_friend_pass y get_my_friend_pass.
-- 4. create_trial_invite no toca los pases.
-- 5. preview_invite y join_tenant_with_code.
-- 6. purge_member_data y export_my_data (D-fase6-16). delete_my_account
--    no cambia: llama a purge_member_data para cada negocio.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. FLAG Y COLUMNAS
-- ---------------------------------------------------------------------
insert into public.features (key, kind, description, sunset_at) values
  ('friend_pass', 'release',
   'Pase de 7 días para un amigo (Fase 6). Apagado hasta el OK del propietario (P6-3).',
   '2027-12-31');

-- Interruptores de acceso: columnas propias, nunca tenants.settings (D-fase6-18).
alter table public.tenants
  add column friend_pass_enabled boolean not null default false,
  add column instagram_handle text
    check (instagram_handle ~ '^[A-Za-z0-9._]{1,30}$');
-- Solo el dueño (la política tenants_update ya lo exige). Los miembros del
-- negocio las leen con tenants_read.
grant update (friend_pass_enabled, instagram_handle) on public.tenants to authenticated;

alter table public.tenant_invites
  add column is_friend_pass boolean not null default false,
  add column invited_by uuid,
  add column used_at timestamptz,
  add constraint tenant_invites_invited_by_fk
    foreign key (tenant_id, invited_by)
    references public.tenant_members (tenant_id, user_id)
    on delete set null (invited_by),
  -- Un pase siempre lleva su prueba: nunca puede tratarse como código normal.
  add constraint tenant_invites_pass_has_trial_chk
    check (not is_friend_pass or trial_days is not null);
-- Un pase activo por cliente en cada negocio.
create unique index tenant_invites_one_active_pass_uniq
  on public.tenant_invites (tenant_id, invited_by)
  where is_active and is_friend_pass;
create index tenant_invites_invited_by_idx
  on public.tenant_invites (tenant_id, invited_by) where invited_by is not null;

alter table public.tenant_members
  add column invited_by uuid,
  add constraint tenant_members_invited_by_fk
    foreign key (tenant_id, invited_by)
    references public.tenant_members (tenant_id, user_id)
    on delete set null (invited_by);
create index tenant_members_invited_by_idx
  on public.tenant_members (tenant_id, invited_by) where invited_by is not null;


-- ---------------------------------------------------------------------
-- 2. ¿SE PUEDE USAR UN PASE EN ESTE NEGOCIO? (privadas, sin permisos)
--    enabled: flag encendido para el negocio, ajuste del dueño, borrado de
--             pruebas activo en este entorno (D-fase6-8) y negocio al día.
--    valid:   lo anterior y quien invitó sigue siendo cliente activo, sin
--             prueba, con acceso.
-- ---------------------------------------------------------------------
create function private.friend_pass_enabled(p_tenant uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
           select 1 from public.tenants t
           where t.id = p_tenant and t.friend_pass_enabled
             and t.status in ('active', 'past_due')
         )
     and exists (
           select 1 from public.tenant_effective_features f
           where f.tenant_id = p_tenant and f.feature_key = 'friend_pass' and f.enabled
         )
     and private.trial_purge_active();
$$;
revoke all on function private.friend_pass_enabled(uuid) from public, anon, authenticated;

create function private.friend_pass_inviter_ok(p_tenant uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tenant_members m
    join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant and m.user_id = p_user
      and m.role = 'client' and m.status = 'active'
      and m.trial_ends_at is null
      and t.status in ('active', 'past_due')
  );
$$;
revoke all on function private.friend_pass_inviter_ok(uuid, uuid) from public, anon, authenticated;

create function private.friend_pass_valid(p_tenant uuid, p_inviter uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select p_inviter is not null
     and private.friend_pass_enabled(p_tenant)
     and private.friend_pass_inviter_ok(p_tenant, p_inviter);
$$;
revoke all on function private.friend_pass_valid(uuid, uuid) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. CREAR Y VER MI PASE
--    create_friend_pass devuelve el código. Errores:
--      'not_authenticated'
--      'not_allowed'            no es cliente activo (sin prueba) de ese negocio
--      'friend_pass_disabled'   flag, ajuste o borrado de pruebas apagados
--      'pass_already_active'    ya tiene uno activo
--      'pass_limit_reached'     usó uno hace menos de 30 días
--    get_my_friend_pass solo habla de la propia persona:
--      { allowed, code, last_used_at, next_available_at }
-- ---------------------------------------------------------------------
create function public.create_friend_pass(p_tenant_id uuid)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_code text;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  -- El mismo bloqueo que join_tenant_with_code: crear y gastar no se cruzan.
  perform 1 from public.tenants t where t.id = p_tenant_id for update;
  if not found or not private.friend_pass_inviter_ok(p_tenant_id, v_user) then
    raise exception 'not_allowed';
  end if;
  if not private.friend_pass_enabled(p_tenant_id) then
    raise exception 'friend_pass_disabled';
  end if;
  if exists (
    select 1 from public.tenant_invites i
    where i.tenant_id = p_tenant_id and i.invited_by = v_user
      and i.is_friend_pass and i.is_active
  ) then
    raise exception 'pass_already_active';
  end if;
  if exists (
    select 1 from public.tenant_invites i
    where i.tenant_id = p_tenant_id and i.invited_by = v_user
      and i.is_friend_pass and i.used_at > now() - interval '30 days'
  ) then
    raise exception 'pass_limit_reached';
  end if;

  loop
    begin
      v_code := public.generate_invite_code();
      insert into public.tenant_invites
        (code, tenant_id, created_by, trial_days, is_friend_pass, invited_by)
      values (v_code, p_tenant_id, v_user, 7, true, v_user);
      exit;
    exception when unique_violation then
      -- Un código repetido se reintenta; un segundo pase activo, no.
      if exists (
        select 1 from public.tenant_invites i
        where i.tenant_id = p_tenant_id and i.invited_by = v_user
          and i.is_friend_pass and i.is_active
      ) then
        raise exception 'pass_already_active';
      end if;
    end;
  end loop;

  insert into public.audit_log (tenant_id, actor_id, action)
  values (p_tenant_id, v_user, 'friend_pass.created');

  return v_code;
end;
$$;
revoke all on function public.create_friend_pass(uuid) from public, anon;
grant execute on function public.create_friend_pass(uuid) to authenticated;

create function public.get_my_friend_pass(p_tenant_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user    uuid := auth.uid();
  v_allowed boolean;
  v_last    timestamptz;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  -- Cliente de ese negocio (en prueba también: solo ve que no puede).
  if not public.is_member(p_tenant_id, array['client']) then
    raise exception 'not_allowed';
  end if;

  v_allowed := private.friend_pass_inviter_ok(p_tenant_id, v_user)
               and private.friend_pass_enabled(p_tenant_id);
  select max(i.used_at) into v_last
  from public.tenant_invites i
  where i.tenant_id = p_tenant_id and i.invited_by = v_user and i.is_friend_pass;

  return jsonb_build_object(
    'allowed',      v_allowed,
    'code',         case when v_allowed then (
                      select i.code from public.tenant_invites i
                      where i.tenant_id = p_tenant_id and i.invited_by = v_user
                        and i.is_friend_pass and i.is_active
                      limit 1) end,
    'last_used_at', v_last,
    'next_available_at', case when v_last is not null and v_last > now() - interval '30 days'
                              then v_last + interval '30 days' end
  );
end;
$$;
revoke all on function public.get_my_friend_pass(uuid) from public, anon;
grant execute on function public.get_my_friend_pass(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 4. CÓDIGO DE PRUEBA DEL COACH: igual que en la migración 30, pero no
--    desactiva los pases de los clientes.
-- ---------------------------------------------------------------------
create or replace function public.create_trial_invite(p_tenant_id uuid, p_days integer)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;
  if p_days is null or p_days not between 7 and 10 then
    raise exception 'invalid_trial_days';
  end if;

  update public.tenant_invites set is_active = false
  where tenant_id = p_tenant_id and is_active and trial_days is not null
    and not is_friend_pass;

  loop
    begin
      v_code := public.generate_invite_code();
      insert into public.tenant_invites (code, tenant_id, created_by, trial_days)
      values (v_code, p_tenant_id, auth.uid(), p_days);
      exit;
    exception when unique_violation then
      null;
    end;
  end loop;

  insert into public.audit_log (tenant_id, actor_id, action, meta)
  values (p_tenant_id, auth.uid(), 'invite.trial_created', jsonb_build_object('days', p_days));

  return v_code;
end;
$$;


-- ---------------------------------------------------------------------
-- 5. VISTA PREVIA Y UNIRSE: igual que antes (migraciones 30 y 33), más:
--    un pase solo vale si private.friend_pass_valid; se gasta con el
--    negocio bloqueado (update ... where is_active); quien ya es miembro
--    no lo gasta; el miembro nuevo queda con invited_by.
-- ---------------------------------------------------------------------
create or replace function public.preview_invite(p_code text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_key     text := private.invite_attempt_key();
  v_status  text;
  v_result  jsonb;
  v_tenant  uuid;
  v_pass    boolean;
  v_inviter uuid;
begin
  if private.invite_code_locked(v_key) then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  select t.status,
         jsonb_build_object('status', 'ok', 'name', t.name, 'branding', t.branding)
         || case when i.trial_days is null then '{}'::jsonb
                 else jsonb_build_object('trial_days', i.trial_days) end,
         i.tenant_id, i.is_friend_pass, i.invited_by
  into v_status, v_result, v_tenant, v_pass, v_inviter
  from public.tenant_invites i
  join public.tenants t on t.id = i.tenant_id
  where i.code = private.normalize_invite_code(p_code)
    and i.is_active;

  if v_result is null then
    perform private.record_hit('invite_code', v_key);
    return jsonb_build_object('status', 'invalid_code');
  end if;
  -- Un pase sin valor (flag, ajuste o borrado apagados, o quien invitó ya
  -- no es cliente activo) responde igual que un código que no existe.
  if v_pass and not private.friend_pass_valid(v_tenant, v_inviter) then
    perform private.record_hit('invite_code', v_key);
    return jsonb_build_object('status', 'invalid_code');
  end if;
  if v_status not in ('active', 'past_due') then
    return jsonb_build_object('status', 'tenant_inactive');
  end if;
  return v_result;
end;
$$;

create or replace function public.join_tenant_with_code(p_code text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user          uuid := auth.uid();
  v_code          text;
  v_pass          boolean;
  v_inviter       uuid;
  v_key           text;
  v_tenant        uuid;
  v_trial_days    smallint;
  v_tenant_status text;
  v_role          text;
  v_status        text;
  v_trial_ends    timestamptz;
  v_is_member     boolean;
  v_max           int;
  v_count         int;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  v_key := 'user:' || v_user::text;

  if private.invite_code_locked(v_key) then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  v_code := private.normalize_invite_code(p_code);
  select i.tenant_id, i.trial_days, i.is_friend_pass, i.invited_by
  into v_tenant, v_trial_days, v_pass, v_inviter
  from public.tenant_invites i
  where i.code = v_code
    and i.is_active;

  if v_tenant is null then
    perform private.record_hit('invite_code', v_key);
    return jsonb_build_object('status', 'invalid_code');
  end if;

  -- El negocio se bloquea ANTES de leer la pertenencia: el borrado de
  -- pruebas bloquea la misma fila, así que no puede borrar la suya entre
  -- que se lee y se cambia.
  select t.status into v_tenant_status
  from public.tenants t where t.id = v_tenant for update;

  -- Un pase solo vale con el flag, el ajuste y el borrado de pruebas
  -- encendidos y con quien invitó siendo cliente activo con acceso. Se
  -- comprueba con el negocio ya bloqueado (D-fase6-8).
  if v_pass and not private.friend_pass_valid(v_tenant, v_inviter) then
    perform private.record_hit('invite_code', v_key);
    return jsonb_build_object('status', 'invalid_code');
  end if;

  select m.role, m.status, m.trial_ends_at into v_role, v_status, v_trial_ends
  from public.tenant_members m
  where m.tenant_id = v_tenant and m.user_id = v_user;
  v_is_member := found;

  if v_is_member then
    if v_role <> 'client' then
      return jsonb_build_object('status', 'own_business', 'tenant_id', v_tenant);
    end if;
    if v_status <> 'active' then
      return jsonb_build_object('status', 'archived');
    end if;
    if v_trial_ends is null then
      return jsonb_build_object('status', 'already_member', 'tenant_id', v_tenant);
    end if;
    if v_trial_days is not null then
      -- Código de prueba y ya está (o estuvo) en prueba.
      if v_trial_ends > now() then
        return jsonb_build_object('status', 'already_member', 'tenant_id', v_tenant);
      end if;
      return jsonb_build_object('status', 'trial_already_used');
    end if;
    -- Código normal y está en prueba: sigue abajo para pasar a cliente.
  elsif v_trial_days is not null and exists (
    select 1 from public.trial_usages u where u.tenant_id = v_tenant and u.user_id = v_user
  ) then
    return jsonb_build_object('status', 'trial_already_used');
  end if;

  -- El bloqueo de arriba evita además que dos altas se salten el límite.
  if v_tenant_status not in ('active', 'past_due') then
    return jsonb_build_object('status', 'tenant_inactive');
  end if;

  if v_trial_days is not null then
    -- Prueba: no gasta plaza (D-fase5-11).
    if v_pass then
      -- Un solo uso: se gasta con el negocio bloqueado y solo si sigue activo.
      update public.tenant_invites set is_active = false, used_at = now()
      where code = v_code and is_active;
      if not found then
        return jsonb_build_object('status', 'invalid_code');
      end if;
    end if;
    insert into public.tenant_members (tenant_id, user_id, role, trial_ends_at, invited_by)
    values (v_tenant, v_user, 'client', now() + make_interval(days => v_trial_days),
            case when v_pass then v_inviter end);
    insert into public.trial_usages (tenant_id, user_id)
    values (v_tenant, v_user)
    on conflict (tenant_id, user_id) do nothing;
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (v_tenant, v_user, 'member.trial_joined',
            jsonb_build_object('days', v_trial_days, 'friend_pass', coalesce(v_pass, false)));
    return jsonb_build_object('status', 'joined', 'tenant_id', v_tenant);
  end if;

  select p.max_clients into v_max
  from public.tenants t
  join public.plans p on p.key = t.plan
  where t.id = v_tenant;

  select count(*) into v_count
  from public.tenant_members
  where tenant_id = v_tenant and role = 'client' and status = 'active'
    and trial_ends_at is null;

  if v_max is not null and v_count >= v_max then
    return jsonb_build_object('status', 'plan_full');
  end if;

  if v_is_member then
    -- Pasa a cliente: la misma fila, con todos sus datos. Solo si sigue
    -- activa y en prueba: el dueño pudo darla de baja (o otra llamada
    -- convertirla) entre la primera lectura y el bloqueo del negocio.
    update public.tenant_members set trial_ends_at = null
    where tenant_id = v_tenant and user_id = v_user
      and status = 'active' and trial_ends_at is not null;
    if not found then
      select m.status into v_status
      from public.tenant_members m
      where m.tenant_id = v_tenant and m.user_id = v_user;
      if v_status = 'active' then
        return jsonb_build_object('status', 'already_member', 'tenant_id', v_tenant);
      end if;
      return jsonb_build_object('status', 'archived');
    end if;
    insert into public.audit_log (tenant_id, actor_id, action)
    values (v_tenant, v_user, 'member.trial_converted');
    return jsonb_build_object('status', 'joined', 'tenant_id', v_tenant);
  end if;

  insert into public.tenant_members (tenant_id, user_id, role)
  values (v_tenant, v_user, 'client');

  insert into public.audit_log (tenant_id, actor_id, action)
  values (v_tenant, v_user, 'member.joined');

  return jsonb_build_object('status', 'joined', 'tenant_id', v_tenant);
end;
$$;


-- ---------------------------------------------------------------------
-- 6. PURGA Y EXPORTACIÓN (D-fase6-16)
--    purge_member_data: igual que en la migración 25, más vaciar quién
--    invitó y apagar su pase. delete_my_account la llama para cada negocio.
--    export_my_data: igual que en la migración 27, más `friend_passes`,
--    `friends_invited` y `came_with_friend_pass`.
-- ---------------------------------------------------------------------
create or replace function private.purge_member_data(p_tenant uuid, p_user uuid)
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

  -- Lo que ese usuario invitó (D-fase6-16): su pase deja de valer y nadie
  -- queda apuntado como invitado suyo. Los apuntes no llevan datos
  -- personales; solo se vacía quién invitó.
  update public.tenant_invites set is_active = false, invited_by = null
  where tenant_id = p_tenant and invited_by = p_user;
  update public.tenant_members set invited_by = null
  where tenant_id = p_tenant and invited_by = p_user;

  -- Por último, la pertenencia.
  delete from public.tenant_members
  where tenant_id = p_tenant and user_id = p_user;
end;
$$;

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
               'role', m.role, 'status', m.status, 'joined_at', m.created_at,
               'came_with_friend_pass', m.invited_by is not null)
             order by m.created_at)
      from public.tenant_members m
      join public.tenants t on t.id = m.tenant_id
      where m.user_id = v_user
    ), '[]'::jsonb),

    -- Pases para un amigo que creó (D-fase6-8): sin el código, que es un
    -- secreto de acceso, ni datos de a quién se lo dio.
    'friend_passes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tenant_id', i.tenant_id, 'created_at', i.created_at,
               'is_active', i.is_active, 'used_at', i.used_at)
             order by i.created_at)
      from public.tenant_invites i
      where i.invited_by = v_user and i.is_friend_pass
    ), '[]'::jsonb),
    'friends_invited', (
      select count(*)::int from public.tenant_members m where m.invited_by = v_user
    ),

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
