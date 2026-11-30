-- =====================================================================
-- Migración 29: el estado del negocio decide quién entra
-- (Fase 5, PR 5.2)
--
-- DECISIONES D-055, D-fase5-8 y D-fase5-9.
-- REVISIÓN DE SEGURIDAD: cambia is_member, que usan todas las políticas.
-- Solo QUITA acceso (a 'client' y 'staff' de un negocio suspendido o
-- cancelado); no da acceso nuevo a nadie.
--
-- 1. is_member: 'client' y 'staff' solo cuentan si el negocio está en
--    'active' o 'past_due'. El dueño entra siempre (para pagar, exportar
--    o borrar su cuenta).
-- 2. private.apply_subscription_change mueve tenants.status.
-- 3. join_tenant_with_code: con el negocio suspendido o cancelado,
--    'tenant_inactive' (antes, 'invalid_code'). reactivate_client: error
--    'tenant_inactive'.
-- 4. my_spaces devuelve también el estado del negocio.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. IS_MEMBER (D-fase5-8)
--    Misma firma y mismos permisos: las políticas no se tocan. El único
--    cambio es la condición sobre tenants.status para quien no es dueño.
-- ---------------------------------------------------------------------
create or replace function public.is_member(
  p_tenant uuid,
  p_roles  text[] default array['owner','staff','client']
) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tenant_members m
    join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant
      and m.user_id   = auth.uid()
      and m.status    = 'active'
      and m.role      = any (p_roles)
      and (m.role = 'owner' or t.status in ('active', 'past_due'))
  );
$$;


-- ---------------------------------------------------------------------
-- 2. CAMBIAR PLAN, SUSCRIPCIÓN Y ESTADO DEL NEGOCIO
--    Nuevo argumento p_tenant_status. Si no se pasa, sale del estado de
--    la suscripción: none y active → 'active', past_due → 'past_due',
--    canceled → 'canceled'. 'suspended' solo se pone pasándolo (cuando el
--    proveedor agota los reintentos; D-fase5-8). Así el estado de la
--    suscripción del 5.1 no cambia.
--    Si el estado cambia, audit_log 'billing.status_changed' {from, to}.
-- ---------------------------------------------------------------------
drop function private.apply_subscription_change(
  text, text, uuid, text, text, text, text, timestamptz, boolean, text, text, text, jsonb
);

create function private.apply_subscription_change(
  p_event_id                 text,
  p_event_type               text,
  p_tenant_id                uuid,
  p_plan                     text,
  p_status                   text,
  p_billing_interval         text        default null,
  p_currency                 text        default null,
  p_current_period_end       timestamptz default null,
  p_cancel_at_period_end     boolean     default false,
  p_provider                 text        default null,
  p_provider_customer_id     text        default null,
  p_provider_subscription_id text        default null,
  p_payload                  jsonb       default '{}'::jsonb,
  p_tenant_status            text        default null
) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_old_plan   text;
  v_old_status text;
  v_new_status text;
begin
  if p_event_id is null or p_tenant_id is null or p_plan is null or p_status is null then
    raise exception 'invalid_arguments';
  end if;

  -- Bloquea el negocio: dos avisos a la vez se aplican uno detrás de otro.
  select t.plan, t.status into v_old_plan, v_old_status
  from public.tenants t
  where t.id = p_tenant_id
  for update;

  if not found then
    return 'tenant_not_found';
  end if;

  insert into private.billing_events (event_id, event_type, tenant_id, payload)
  values (p_event_id, p_event_type, p_tenant_id, coalesce(p_payload, '{}'::jsonb))
  on conflict (event_id) do nothing;

  if not found then
    return 'duplicate';
  end if;

  v_new_status := coalesce(p_tenant_status, case p_status
    when 'past_due' then 'past_due'
    when 'canceled' then 'canceled'
    else 'active'
  end);

  insert into public.tenant_subscriptions as s (
    tenant_id, plan, billing_interval, currency, status, current_period_end,
    cancel_at_period_end, provider, provider_customer_id, provider_subscription_id
  ) values (
    p_tenant_id, p_plan, p_billing_interval, p_currency, p_status, p_current_period_end,
    coalesce(p_cancel_at_period_end, false), p_provider, p_provider_customer_id,
    p_provider_subscription_id
  )
  on conflict (tenant_id) do update set
    plan                     = excluded.plan,
    billing_interval         = excluded.billing_interval,
    currency                 = excluded.currency,
    status                   = excluded.status,
    current_period_end       = excluded.current_period_end,
    cancel_at_period_end     = excluded.cancel_at_period_end,
    provider                 = excluded.provider,
    provider_customer_id     = excluded.provider_customer_id,
    provider_subscription_id = excluded.provider_subscription_id;

  if v_old_plan is distinct from p_plan then
    update public.tenants set plan = p_plan where id = p_tenant_id;

    -- Sin importes ni datos de tarjeta (D-fase5-7).
    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (p_tenant_id, null, 'billing.plan_changed',
            jsonb_build_object('from', v_old_plan, 'to', p_plan));
  end if;

  if v_old_status is distinct from v_new_status then
    -- El check de tenants.status rechaza un estado que no existe.
    update public.tenants set status = v_new_status where id = p_tenant_id;

    insert into public.audit_log (tenant_id, actor_id, action, meta)
    values (p_tenant_id, null, 'billing.status_changed',
            jsonb_build_object('from', v_old_status, 'to', v_new_status));
  end if;

  return 'applied';
end;
$$;
revoke all on function private.apply_subscription_change(
  text, text, uuid, text, text, text, text, timestamptz, boolean, text, text, text, jsonb, text
) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 3a. UNIRSE CON EL CÓDIGO (D-054, D-fase5-9)
--     Igual que en la migración 3, salvo un estado nuevo:
--       'tenant_inactive'  el código es bueno, pero el negocio está
--                          suspendido o cancelado. No dice por qué, no
--                          crea la fila y no cuenta como intento fallido.
--     preview_invite no cambia: sigue diciendo 'invalid_code' (no hay
--     sesión y no debe contar nada de un negocio a quien no es de él).
-- ---------------------------------------------------------------------
create or replace function public.join_tenant_with_code(p_code text)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user          uuid := auth.uid();
  v_key           text;
  v_tenant        uuid;
  v_tenant_status text;
  v_role          text;
  v_status        text;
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

  select i.tenant_id, t.status into v_tenant, v_tenant_status
  from public.tenant_invites i
  join public.tenants t on t.id = i.tenant_id
  where i.code = private.normalize_invite_code(p_code)
    and i.is_active;

  if v_tenant is null then
    perform private.record_hit('invite_code', v_key);
    return jsonb_build_object('status', 'invalid_code');
  end if;

  if v_tenant_status not in ('active', 'past_due') then
    return jsonb_build_object('status', 'tenant_inactive');
  end if;

  select m.role, m.status into v_role, v_status
  from public.tenant_members m
  where m.tenant_id = v_tenant and m.user_id = v_user;

  if found then
    if v_role <> 'client' then
      return jsonb_build_object('status', 'own_business', 'tenant_id', v_tenant);
    end if;
    if v_status = 'active' then
      return jsonb_build_object('status', 'already_member', 'tenant_id', v_tenant);
    end if;
    return jsonb_build_object('status', 'archived');
  end if;

  -- Bloquea el tenant para que dos altas a la vez no se salten el límite.
  -- Con la fila bloqueada, se vuelve a mirar el estado: un aviso del
  -- proveedor puede haberlo suspendido entre medias.
  select t.status into v_tenant_status
  from public.tenants t where t.id = v_tenant for update;

  if v_tenant_status not in ('active', 'past_due') then
    return jsonb_build_object('status', 'tenant_inactive');
  end if;

  select p.max_clients into v_max
  from public.tenants t
  join public.plans p on p.key = t.plan
  where t.id = v_tenant;

  select count(*) into v_count
  from public.tenant_members
  where tenant_id = v_tenant and role = 'client' and status = 'active';

  if v_max is not null and v_count >= v_max then
    return jsonb_build_object('status', 'plan_full');
  end if;

  insert into public.tenant_members (tenant_id, user_id, role)
  values (v_tenant, v_user, 'client');

  insert into public.audit_log (tenant_id, actor_id, action)
  values (v_tenant, v_user, 'member.joined');

  return jsonb_build_object('status', 'joined', 'tenant_id', v_tenant);
end;
$$;


-- ---------------------------------------------------------------------
-- 3b. REACTIVAR A UN CLIENTE (D-055, D-fase5-9)
--     Igual que en la migración 3, más el error 'tenant_inactive' si el
--     negocio está suspendido o cancelado.
-- ---------------------------------------------------------------------
create or replace function public.reactivate_client(p_tenant uuid, p_user uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tenant_status text;
  v_status        text;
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

  select status into v_status
  from public.tenant_members
  where tenant_id = p_tenant and user_id = p_user and role = 'client';

  if not found then
    raise exception 'not_found';
  end if;
  if v_status = 'active' then
    return;
  end if;

  select p.max_clients into v_max
  from public.tenants t
  join public.plans p on p.key = t.plan
  where t.id = p_tenant;

  select count(*) into v_count
  from public.tenant_members
  where tenant_id = p_tenant and role = 'client' and status = 'active';

  if v_max is not null and v_count >= v_max then
    raise exception 'plan_limit_reached';
  end if;

  update public.tenant_members
  set status = 'active'
  where tenant_id = p_tenant and user_id = p_user;

  insert into public.audit_log (tenant_id, actor_id, action, meta)
  values (p_tenant, auth.uid(), 'member.reactivated', jsonb_build_object('user_id', p_user));
end;
$$;


-- ---------------------------------------------------------------------
-- 4. LOS ESPACIOS DEL USUARIO (D-055, D-056 y D-fase5-9)
--    Columna nueva tenant_status, solo de los espacios activos (como la
--    marca): la app pinta "cuenta en pausa" sin otra consulta. De uno
--    dado de baja, solo el nombre del coach, como antes.
-- ---------------------------------------------------------------------
drop function public.my_spaces();

create function public.my_spaces()
returns table (
  tenant_id     uuid,
  role          text,
  status        text,
  joined_at     timestamptz,
  tenant_name   text,
  branding      jsonb,
  tenant_status text
)
language sql stable security definer set search_path = '' as $$
  select
    m.tenant_id,
    m.role,
    m.status,
    m.created_at,
    t.name,
    case when m.status = 'active' then t.branding end,
    case when m.status = 'active' then t.status end
  from public.tenant_members m
  join public.tenants t on t.id = m.tenant_id
  where m.user_id = auth.uid()
  order by m.created_at;
$$;

grant execute on function public.my_spaces() to authenticated;
