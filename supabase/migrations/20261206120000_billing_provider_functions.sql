-- =====================================================================
-- Migración 34: lo que necesitan las funciones del proveedor de pagos
-- (Fase 5, PR 5.15 y 5.16)
--
-- DECISIONES D-fase5-1, D-fase5-3, D-fase5-5, D-fase5-6, D-fase5-7,
-- D-fase5-8 y D-fase5-10. Sin proveedor concreto en la base de datos:
-- habla de "proveedor"; solo las Edge Functions conocen Stripe.
--
-- 1. billing_apply_event: lo llama la función billing-webhook con la
--    clave de servicio (service_role) y nadie más. Traduce el estado del
--    proveedor y llama a private.apply_subscription_change.
-- 2. billing_checkout_context: lo llama billing-checkout con la sesión
--    del dueño. Comprueba dueño, flag, precio y plazas ANTES de hablar
--    con el proveedor.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. APLICAR UN AVISO DEL PROVEEDOR
--    Estado del proveedor → estado de la suscripción y del negocio:
--      active, trialing   → 'active'
--      past_due           → 'past_due' (todo funciona; D-fase5-8)
--      unpaid, paused     → 'past_due' y negocio 'suspended'
--      canceled           → 'canceled'
--      lo demás           → se ignora (incomplete…: nunca llegó a pagar)
--    Devuelve: 'applied', 'duplicate', 'stale', 'ignored',
--    'other_subscription', 'tenant_not_found' o 'unknown_price' (el
--    precio no está enlazado: se arregla en plan_prices y el proveedor
--    reintenta).
--    El negocio sale del aviso (metadatos) o, si no, de la suscripción o
--    del cliente ya guardados.
-- ---------------------------------------------------------------------
create function public.billing_apply_event(
  p_event_id              text,
  p_event_type            text,
  p_event_created         bigint,
  p_tenant_id             uuid,
  p_subscription_id       text,
  p_customer_id           text,
  p_price_id              text,
  p_status                text,
  p_current_period_end    bigint,
  p_cancel_at_period_end  boolean
) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tenant        uuid := p_tenant_id;
  v_status        text;
  v_tenant_status text;
  v_stored        public.tenant_subscriptions%rowtype;
  v_plan          text;
  v_interval      text;
  v_currency      text;
begin
  if v_tenant is null then
    select s.tenant_id into v_tenant
    from public.tenant_subscriptions s
    where s.provider_subscription_id = p_subscription_id
       or (p_customer_id is not null and s.provider_customer_id = p_customer_id)
    order by (s.provider_subscription_id = p_subscription_id) desc
    limit 1;
  end if;
  if v_tenant is null or not exists (select 1 from public.tenants t where t.id = v_tenant) then
    return 'tenant_not_found';
  end if;

  if p_status in ('active', 'trialing') then
    v_status := 'active';
  elsif p_status = 'past_due' then
    v_status := 'past_due';
  elsif p_status in ('unpaid', 'paused') then
    v_status := 'past_due';
    v_tenant_status := 'suspended';
  elsif p_status = 'canceled' then
    v_status := 'canceled';
  else
    return 'ignored';
  end if;

  select * into v_stored from public.tenant_subscriptions s where s.tenant_id = v_tenant;

  -- Una suscripción vieja que se cancela no cancela la nueva.
  if v_status = 'canceled'
     and v_stored.provider_subscription_id is not null
     and v_stored.provider_subscription_id <> p_subscription_id
     and v_stored.status in ('active', 'past_due') then
    return 'other_subscription';
  end if;

  select p.plan, p.billing_interval, p.currency into v_plan, v_interval, v_currency
  from public.plan_prices p
  where p.provider_price_id = p_price_id;
  if not found then
    if v_status <> 'canceled' or v_stored.tenant_id is null then
      return 'unknown_price';
    end if;
    -- Una cancelación sin precio conocido conserva el plan que había.
    v_plan := v_stored.plan;
    v_interval := v_stored.billing_interval;
    v_currency := v_stored.currency;
  end if;

  return private.apply_subscription_change(
    p_event_id                 => p_event_id,
    p_event_type               => p_event_type,
    p_tenant_id                => v_tenant,
    p_plan                     => v_plan,
    p_status                   => v_status,
    p_billing_interval         => v_interval,
    p_currency                 => v_currency,
    p_current_period_end       => case when p_current_period_end is null then null
                                       else to_timestamp(p_current_period_end) end,
    p_cancel_at_period_end     => coalesce(p_cancel_at_period_end, false),
    p_provider                 => 'stripe',
    p_provider_customer_id     => p_customer_id,
    p_provider_subscription_id => p_subscription_id,
    -- Solo lo mínimo: nada de importes, emails ni datos de tarjeta (D-fase5-7).
    p_payload                  => jsonb_build_object('type', p_event_type,
                                                     'subscription', p_subscription_id),
    p_tenant_status            => v_tenant_status,
    p_event_at                 => to_timestamp(p_event_created)
  );
end;
$$;
revoke all on function public.billing_apply_event(
  text, text, bigint, uuid, text, text, text, text, bigint, boolean
) from public, anon, authenticated;
grant execute on function public.billing_apply_event(
  text, text, bigint, uuid, text, text, text, text, bigint, boolean
) to service_role;


-- ---------------------------------------------------------------------
-- 2. ANTES DE ABRIR EL PAGO O CAMBIAR DE PLAN
--    Solo el dueño, y solo con el flag billing_checkout encendido para
--    su negocio. Errores (el mensaje es el código):
--      not_allowed        no es el dueño
--      checkout_disabled  el flag está apagado
--      price_not_found    el precio no existe o no está activo
--      price_not_linked   el precio no tiene identificador del proveedor
--      not_enough_seats   el plan tiene menos plazas que clientes activos
--                         (D-fase5-10: no se ofrece)
--      already_on_plan    ya tiene ese plan e intervalo
-- ---------------------------------------------------------------------
create function public.billing_checkout_context(p_tenant_id uuid, p_price_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_price  public.plan_prices%rowtype;
  v_max    integer;
  v_used   integer;
  v_sub    public.tenant_subscriptions%rowtype;
  v_plan   text;
begin
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;
  if not exists (
    select 1 from public.tenant_effective_features f
    where f.tenant_id = p_tenant_id and f.feature_key = 'billing_checkout' and f.enabled
  ) then
    raise exception 'checkout_disabled';
  end if;

  select * into v_price from public.plan_prices p where p.id = p_price_id and p.is_active;
  if not found then
    raise exception 'price_not_found';
  end if;
  if v_price.provider_price_id is null then
    raise exception 'price_not_linked';
  end if;

  select pl.max_clients into v_max from public.plans pl where pl.key = v_price.plan;
  select count(*) into v_used
  from public.tenant_members m
  where m.tenant_id = p_tenant_id and m.role = 'client' and m.status = 'active'
    and m.trial_ends_at is null;
  if v_max is not null and v_used > v_max then
    raise exception 'not_enough_seats';
  end if;

  select * into v_sub from public.tenant_subscriptions s where s.tenant_id = p_tenant_id;
  select t.plan into v_plan from public.tenants t where t.id = p_tenant_id;
  if v_plan = v_price.plan and v_sub.billing_interval = v_price.billing_interval
     and v_sub.status in ('active', 'past_due') then
    raise exception 'already_on_plan';
  end if;

  return jsonb_build_object(
    'provider_price_id',   v_price.provider_price_id,
    'plan',                v_price.plan,
    'subscription_id',     v_sub.provider_subscription_id,
    'subscription_status', v_sub.status,
    'customer_id',         v_sub.provider_customer_id
  );
end;
$$;
revoke all on function public.billing_checkout_context(uuid, uuid) from public, anon;
grant execute on function public.billing_checkout_context(uuid, uuid) to authenticated;


-- ---------------------------------------------------------------------
-- 4. RESUMEN DE FACTURACIÓN: igual que en la migración 30, y cada precio
--    lleva su id, que es lo que la web manda a billing-checkout.
-- ---------------------------------------------------------------------
create or replace function public.get_billing_overview(p_tenant_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_result jsonb;
begin
  if not public.is_member(p_tenant_id, array['owner']) then
    raise exception 'not_allowed';
  end if;

  select jsonb_build_object(
    'plan',                 t.plan,
    'status',               coalesce(s.status, 'none'),
    'billing_interval',     s.billing_interval,
    'currency',             s.currency,
    'current_period_end',   s.current_period_end,
    'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
    'seats', jsonb_build_object(
      'used', (select count(*)
               from public.tenant_members m
               where m.tenant_id = t.id and m.role = 'client' and m.status = 'active'
                 and m.trial_ends_at is null),
      'max',  p.max_clients
    ),
    'prices', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id',               pp.id,
               'plan',             pp.plan,
               'max_clients',      pl.max_clients,
               'billing_interval', pp.billing_interval,
               'currency',         pp.currency,
               'amount_cents',     pp.amount_cents,
               'tax_behavior',     pp.tax_behavior)
             order by pl.sort_order, pp.currency, pp.billing_interval)
      from public.plan_prices pp
      join public.plans pl on pl.key = pp.plan
      where pp.is_active
    ), '[]'::jsonb)
  ) into v_result
  from public.tenants t
  join public.plans p on p.key = t.plan
  left join public.tenant_subscriptions s on s.tenant_id = t.id
  where t.id = p_tenant_id;

  return v_result;
end;
$$;
