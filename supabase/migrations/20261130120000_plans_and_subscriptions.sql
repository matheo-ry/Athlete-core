-- =====================================================================
-- Migración 28: precios en céntimos y suscripción del negocio
-- (Fase 5, PR 5.1)
--
-- DECISIONES D-017, D-ideas-13, D-ideas-15, D-fase5-3, D-fase5-4 y
-- D-fase5-7. Sin proveedor de pagos todavía (D-fase5-1): todo habla de
-- "proveedor" y solo el 5.15 conocerá el concreto.
--
-- 1. plan_prices: catálogo de precios de la plataforma (sin tenant_id,
--    como plans; excepción de ARQUITECTURA §8 con el OK de P5-D11).
-- 2. tenant_subscriptions: la suscripción de cada negocio (una por
--    negocio). Solo la lee el dueño; nadie la escribe desde la app.
-- 3. private.billing_events: avisos del proveedor ya aplicados, por id.
-- 4. private.apply_subscription_change: la única forma de cambiar plan y
--    suscripción. Idempotente por id de evento.
-- 5. get_billing_overview: lo que pinta "Plan y facturación" (5.9).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PRECIOS (catálogo de la plataforma)
--    Dinero en céntimos (integer) más moneda ISO 4217 en mayúsculas
--    (D-fase5-4). Nunca numeric ni decimales.
-- ---------------------------------------------------------------------
create table public.plan_prices (
  id                 uuid primary key default gen_random_uuid(),
  plan               text not null references public.plans(key) on delete cascade,
  billing_interval   text not null check (billing_interval in ('month','year')),
  currency           char(3) not null check (currency ~ '^[A-Z]{3}$'),
  amount_cents       integer not null check (amount_cents > 0),
  tax_behavior       text not null default 'exclusive'
                     check (tax_behavior in ('exclusive','inclusive')),
  -- El id del precio en el proveedor (5.15). Null hasta que exista.
  provider_price_id  text check (char_length(provider_price_id) <= 200),
  is_active          boolean not null default true,
  created_at         timestamptz not null default now()
);

-- Un solo precio activo por plan, intervalo y moneda. Los antiguos se
-- desactivan en vez de borrarse: puede haber suscripciones que los usen.
create unique index plan_prices_active_uniq
  on public.plan_prices (plan, billing_interval, currency)
  where is_active;


-- ---------------------------------------------------------------------
-- 2. SUSCRIPCIÓN DEL NEGOCIO (tabla de negocio, AGENTS §5)
--    El plan que manda para los límites sigue siendo tenants.plan; esta
--    tabla guarda cómo se paga. Las dos las cambia solo
--    private.apply_subscription_change.
-- ---------------------------------------------------------------------
create table public.tenant_subscriptions (
  id                        uuid primary key default gen_random_uuid(),
  tenant_id                 uuid not null references public.tenants(id) on delete cascade,
  plan                      text not null default 'free' references public.plans(key),
  billing_interval          text check (billing_interval in ('month','year')),
  currency                  char(3) check (currency ~ '^[A-Z]{3}$'),
  status                    text not null default 'none'
                            check (status in ('none','active','past_due','canceled')),
  current_period_end        timestamptz,
  cancel_at_period_end      boolean not null default false,
  provider                  text check (char_length(provider) <= 40),
  provider_customer_id      text check (char_length(provider_customer_id) <= 200),
  provider_subscription_id  text check (char_length(provider_subscription_id) <= 200),
  updated_at                timestamptz not null default now(),
  unique (tenant_id),          -- una por negocio (y su índice empieza por tenant_id)
  unique (tenant_id, id)
);

create trigger tenant_subscriptions_set_updated_at
  before update on public.tenant_subscriptions
  for each row execute function public.set_updated_at();

-- Cada negocio nace con su fila ('none', plan del negocio). Así el dueño
-- siempre tiene algo que leer y create_tenant no cambia.
create function private.create_tenant_subscription()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.tenant_subscriptions (tenant_id, plan)
  values (new.id, new.plan)
  on conflict (tenant_id) do nothing;
  return new;
end;
$$;
revoke all on function private.create_tenant_subscription() from public, anon, authenticated;

create trigger tenants_create_subscription
  after insert on public.tenants
  for each row execute function private.create_tenant_subscription();

-- Los negocios que ya existían.
insert into public.tenant_subscriptions (tenant_id, plan)
select t.id, t.plan from public.tenants t
on conflict (tenant_id) do nothing;


-- ---------------------------------------------------------------------
-- 3. AVISOS DEL PROVEEDOR YA APLICADOS (esquema private, no expuesto)
--    El id del evento es la clave: un aviso repetido no se aplica dos
--    veces (D-fase5-7). El payload no debe llevar datos de tarjeta.
-- ---------------------------------------------------------------------
create table private.billing_events (
  event_id     text primary key check (char_length(event_id) between 1 and 200),
  event_type   text not null check (char_length(event_type) between 1 and 100),
  tenant_id    uuid references public.tenants(id) on delete cascade,
  received_at  timestamptz not null default now(),
  payload      jsonb not null default '{}'::jsonb
);
create index billing_events_tenant_idx on private.billing_events (tenant_id, received_at desc);
alter table private.billing_events enable row level security;
revoke all on private.billing_events from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. CAMBIAR PLAN Y SUSCRIPCIÓN
--    La llamará la función del proveedor (5.15) y, mientras tanto, el
--    propietario a mano (ARQUITECTURA §8). Sin grant: nadie la llama
--    desde la app.
--    Devuelve:
--      'applied'           aplicado
--      'duplicate'         ese id de evento ya se aplicó: no cambia nada
--      'tenant_not_found'  el negocio ya no existe (borrado): no cambia nada
--    El estado del negocio (tenants.status) lo mueve el 5.2.
-- ---------------------------------------------------------------------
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
  p_payload                  jsonb       default '{}'::jsonb
) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_old_plan text;
begin
  if p_event_id is null or p_tenant_id is null or p_plan is null or p_status is null then
    raise exception 'invalid_arguments';
  end if;

  -- Bloquea el negocio: dos avisos a la vez se aplican uno detrás de otro.
  select t.plan into v_old_plan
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

  return 'applied';
end;
$$;
revoke all on function private.apply_subscription_change(
  text, text, uuid, text, text, text, text, timestamptz, boolean, text, text, text, jsonb
) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 5. RESUMEN PARA "PLAN Y FACTURACIÓN" (5.9)
--    Solo el dueño. Error 'not_allowed' para cualquier otro.
--    Plazas usadas: clientes activos (el 5.4 quitará a los que están
--    en prueba). max null = sin límite.
--    Forma (la valida con Zod src/core/billing, 5.3):
--      { plan, status, billing_interval, currency, current_period_end,
--        cancel_at_period_end, seats: { used, max },
--        prices: [ { plan, max_clients, billing_interval, currency,
--                    amount_cents, tax_behavior } ] }
-- ---------------------------------------------------------------------
create function public.get_billing_overview(p_tenant_id uuid)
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
               where m.tenant_id = t.id and m.role = 'client' and m.status = 'active'),
      'max',  p.max_clients
    ),
    'prices', coalesce((
      select jsonb_agg(jsonb_build_object(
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


-- ---------------------------------------------------------------------
-- 6. PERMISOS Y RLS
-- ---------------------------------------------------------------------
revoke all on public.plan_prices, public.tenant_subscriptions from anon, authenticated;

-- La página de precios es pública: anon también lee el catálogo.
grant select on public.plan_prices to anon, authenticated;
-- Nadie escribe la suscripción desde la app.
grant select on public.tenant_subscriptions to authenticated;

grant execute on function public.get_billing_overview(uuid) to authenticated;

alter table public.plan_prices          enable row level security;
alter table public.tenant_subscriptions enable row level security;

create policy plan_prices_read on public.plan_prices for select to anon, authenticated
  using (true);

create policy tenant_subscriptions_read on public.tenant_subscriptions for select to authenticated
  using (public.is_member(tenant_id, array['owner']));
