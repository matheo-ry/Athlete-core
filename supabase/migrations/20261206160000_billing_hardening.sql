-- =====================================================================
-- Migración 38: endurecimientos de los cobros (Fase 5, PR 5.15b,
-- revisión del 5.15)
--
-- 1. Un identificador del proveedor no puede estar en dos filas: índices
--    únicos parciales en plan_prices(provider_price_id) y en
--    tenant_subscriptions(provider_subscription_id).
-- 2. private.billing_anomalies: avisos que no se aplican porque no
--    cuadran, con su motivo (solo ids; nada de datos de pago).
-- 3. billing_apply_event:
--    a) cualquier estado distinto de active/trialing sobre una
--       suscripción que no es la guardada, mientras la guardada siga
--       viva (active o past_due), no se aplica ('other_subscription');
--    b) si el negocio de los metadatos no es el dueño de esa suscripción
--       o de ese cliente, no se aplica y se apunta ('tenant_mismatch');
--    c) un active/trialing del mismo segundo sobre una suscripción ya
--       cancelada no la reactiva ('stale').
-- 4. billing_checkout_context: solo EUR y no con el negocio suspendido
--    (la recuperación va por el portal, PR 5.16).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ÚNICOS
-- ---------------------------------------------------------------------
create unique index plan_prices_provider_price_uniq
  on public.plan_prices (provider_price_id)
  where provider_price_id is not null;

create unique index tenant_subscriptions_provider_subscription_uniq
  on public.tenant_subscriptions (provider_subscription_id)
  where provider_subscription_id is not null;


-- ---------------------------------------------------------------------
-- 2. AVISOS QUE NO CUADRAN (esquema private, no expuesto)
-- ---------------------------------------------------------------------
create table private.billing_anomalies (
  id               bigint generated always as identity primary key,
  event_id         text not null,
  kind             text not null,
  tenant_in_event  uuid,
  tenant_found     uuid,
  recorded_at      timestamptz not null default now()
);
alter table private.billing_anomalies enable row level security;
revoke all on private.billing_anomalies from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. APLICAR UN AVISO (igual que en la migración 34, más a, b y c)
-- ---------------------------------------------------------------------
create or replace function public.billing_apply_event(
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
  v_known         uuid;
  v_status        text;
  v_tenant_status text;
  v_stored        public.tenant_subscriptions%rowtype;
  v_plan          text;
  v_interval      text;
  v_currency      text;
begin
  -- El negocio al que ya pertenece esa suscripción o ese cliente.
  select s.tenant_id into v_known
  from public.tenant_subscriptions s
  where s.provider_subscription_id = p_subscription_id
     or (p_customer_id is not null and s.provider_customer_id = p_customer_id)
  order by (s.provider_subscription_id = p_subscription_id) desc
  limit 1;

  -- (b) Metadatos y lo guardado no coinciden: no se aplica y se apunta.
  if v_tenant is not null and v_known is not null and v_tenant <> v_known then
    insert into private.billing_anomalies (event_id, kind, tenant_in_event, tenant_found)
    values (p_event_id, 'tenant_mismatch', v_tenant, v_known);
    return 'tenant_mismatch';
  end if;
  v_tenant := coalesce(v_tenant, v_known);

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

  -- (a) Una suscripción que no es la guardada no cambia nada mientras la
  --     guardada siga viva, salvo para pasar a ser la actual (active).
  if v_stored.provider_subscription_id is not null
     and v_stored.provider_subscription_id <> p_subscription_id
     and v_stored.status in ('active', 'past_due')
     and v_status <> 'active' then
    return 'other_subscription';
  end if;

  -- (c) En el mismo segundo, active no reactiva una suscripción ya cancelada.
  if v_status = 'active'
     and v_stored.status = 'canceled'
     and v_stored.provider_subscription_id = p_subscription_id
     and v_stored.last_event_at is not null
     and to_timestamp(p_event_created) = v_stored.last_event_at then
    return 'stale';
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
-- 4. ANTES DE ABRIR EL PAGO (igual que en la migración 34, más):
--      currency_not_supported  el precio no es en EUR (P5-D4)
--      tenant_suspended        el negocio está suspendido: ahí no se abre
--                              un pago nuevo; se arregla con el portal
--                              (PR 5.16), que cambia la tarjeta de la
--                              suscripción que ya hay
-- ---------------------------------------------------------------------
create or replace function public.billing_checkout_context(p_tenant_id uuid, p_price_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_price  public.plan_prices%rowtype;
  v_max    integer;
  v_used   integer;
  v_sub    public.tenant_subscriptions%rowtype;
  v_plan   text;
  v_status text;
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

  select t.plan, t.status into v_plan, v_status from public.tenants t where t.id = p_tenant_id;
  if v_status = 'suspended' then
    raise exception 'tenant_suspended';
  end if;

  select * into v_price from public.plan_prices p where p.id = p_price_id and p.is_active;
  if not found then
    raise exception 'price_not_found';
  end if;
  if v_price.currency <> 'EUR' then
    raise exception 'currency_not_supported';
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
