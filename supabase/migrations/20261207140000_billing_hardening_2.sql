-- =====================================================================
-- Migración 41: endurecimiento 5.15c de los cobros (deuda del 5.15b,
-- revisión del 162). Solo hace las comprobaciones MÁS estrictas.
--
-- 1. private.billing_anomalies: único (event_id, kind) (se quitan antes
--    los duplicados, dejando el primero) y las inserciones ignoran el
--    reintento del mismo aviso.
-- 2. billing_apply_event (partiendo de la versión de la migración 38):
--    a) bloquea el negocio (select … for update) antes de decidir;
--    b) other_subscription también queda apuntada en billing_anomalies;
--    c) el guardia del mismo segundo vale para todo estado distinto de
--       canceled, no solo active;
--    d) order by … desc nulls last al buscar el negocio conocido.
-- 3. client_subscriptions: permisos por columna. La app solo lee
--    tenant_id, client_id, fee_id, status y current_period_end; los
--    identificadores del proveedor y last_event_at dejan de ser legibles
--    para authenticated (los usan las funciones definer).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ÚNICO (event_id, kind)
-- ---------------------------------------------------------------------
delete from private.billing_anomalies a
using private.billing_anomalies b
where a.event_id = b.event_id and a.kind = b.kind and a.id > b.id;

alter table private.billing_anomalies
  add constraint billing_anomalies_event_kind_key unique (event_id, kind);


-- ---------------------------------------------------------------------
-- 2. APLICAR UN AVISO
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
  -- (3) Cierra la carrera entre los guardias de abajo y el bloqueo de
  --     apply_subscription_change: dos avisos del mismo negocio se ordenan.
  if v_tenant is not null then
    perform 1 from public.tenants t where t.id = v_tenant for update;
  end if;

  -- El negocio al que ya pertenece esa suscripción o ese cliente.
  select s.tenant_id into v_known
  from public.tenant_subscriptions s
  where s.provider_subscription_id = p_subscription_id
     or (p_customer_id is not null and s.provider_customer_id = p_customer_id)
  order by (s.provider_subscription_id = p_subscription_id) desc nulls last
  limit 1;

  -- (b) Metadatos y lo guardado no coinciden: no se aplica y se apunta.
  if v_tenant is not null and v_known is not null and v_tenant <> v_known then
    insert into private.billing_anomalies (event_id, kind, tenant_in_event, tenant_found)
    values (p_event_id, 'tenant_mismatch', v_tenant, v_known)
    on conflict (event_id, kind) do nothing;
    return 'tenant_mismatch';
  end if;
  v_tenant := coalesce(v_tenant, v_known);
  if p_tenant_id is null and v_tenant is not null then
    perform 1 from public.tenants t where t.id = v_tenant for update;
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

  -- (a) Una suscripción que no es la guardada no cambia nada mientras la
  --     guardada siga viva, salvo para pasar a ser la actual (active).
  if v_stored.provider_subscription_id is not null
     and v_stored.provider_subscription_id <> p_subscription_id
     and v_stored.status in ('active', 'past_due')
     and v_status <> 'active' then
    insert into private.billing_anomalies (event_id, kind, tenant_in_event, tenant_found)
    values (p_event_id, 'other_subscription', v_tenant, v_stored.tenant_id)
    on conflict (event_id, kind) do nothing;
    return 'other_subscription';
  end if;

  -- (c) En el mismo segundo, ningún estado que no sea canceled (active,
  --     past_due, unpaid, paused) revive una suscripción ya cancelada.
  if v_status <> 'canceled'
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
-- 3. PERMISOS POR COLUMNA en client_subscriptions
-- ---------------------------------------------------------------------
revoke select on public.client_subscriptions from authenticated;
grant select (tenant_id, client_id, fee_id, status, current_period_end)
  on public.client_subscriptions to authenticated;
