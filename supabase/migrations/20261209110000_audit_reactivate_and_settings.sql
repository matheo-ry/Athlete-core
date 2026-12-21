-- =====================================================================
-- Auditoría · parte 2: reactivar clientes y guardar ajustes
--
-- 1. reactivate_client (desde 20261130140000_trials):
--    a) bloquea la fila del miembro con `for update` (dos reactivaciones a la vez,
--       o una a la vez que una baja, no se pisan);
--    b) un cliente con `trial_ends_at` no gasta plaza (D-fase5-11), así que
--       reactivarlo tampoco la cuenta.
--    (`not_found` si no existe ya lo daba; ahora se decide con la fila bloqueada.)
-- 2. update_tenant_settings(p_tenant, p_patch): `settings = settings || patch` en SQL,
--    solo el dueño. La app leía los ajustes, los mezclaba y los escribía: dos cambios a
--    la vez (en dos pestañas o dos móviles) se pisaban (D-aud2-6).
-- =====================================================================

create or replace function public.reactivate_client(p_tenant uuid, p_user uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tenant_status text;
  v_status        text;
  v_trial_ends    timestamptz;
  v_max           int;
  v_count         int;
begin
  if not public.is_member(p_tenant, array['owner']) then
    raise exception 'not_allowed';
  end if;

  -- Bloquea el tenant: reactivar y unirse a la vez no pueden saltarse el límite.
  select t.status into v_tenant_status
  from public.tenants t where t.id = p_tenant for update;

  if v_tenant_status not in ('active', 'past_due') then
    raise exception 'tenant_inactive';
  end if;

  select status, trial_ends_at into v_status, v_trial_ends
  from public.tenant_members
  where tenant_id = p_tenant and user_id = p_user and role = 'client'
  for update;

  if not found then
    raise exception 'not_found';
  end if;
  if v_status = 'active' then
    return;
  end if;

  -- Quien está en prueba no ocupa plaza (D-fase5-11): no se cuenta ni se compara.
  if v_trial_ends is null then
    select p.max_clients into v_max
    from public.tenants t
    join public.plans p on p.key = t.plan
    where t.id = p_tenant;

    select count(*) into v_count
    from public.tenant_members
    where tenant_id = p_tenant and role = 'client' and status = 'active'
      and trial_ends_at is null;

    if v_max is not null and v_count >= v_max then
      raise exception 'plan_limit_reached';
    end if;
  end if;

  update public.tenant_members
  set status = 'active'
  where tenant_id = p_tenant and user_id = p_user;

  insert into public.audit_log (tenant_id, actor_id, action, meta)
  values (p_tenant, auth.uid(), 'member.reactivated', jsonb_build_object('user_id', p_user));
end;
$$;

revoke all on function public.reactivate_client(uuid, uuid) from public, anon;
grant execute on function public.reactivate_client(uuid, uuid) to authenticated;


create function public.update_tenant_settings(p_tenant uuid, p_patch jsonb)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_member(p_tenant, array['owner']) then
    raise exception 'not_allowed';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'invalid_settings';
  end if;
  -- Una sola sentencia: la base de datos serializa los cambios a la vez.
  update public.tenants
  set settings = coalesce(settings, '{}'::jsonb) || p_patch
  where id = p_tenant;
end;
$$;

revoke all on function public.update_tenant_settings(uuid, jsonb) from public, anon;
grant execute on function public.update_tenant_settings(uuid, jsonb) to authenticated;
