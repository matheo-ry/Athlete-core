-- =====================================================================
-- Migración 33: planes y precios (Fase 5, PR 5.14)
--
-- P5-D1 a P5-D4, decididas por Claude por delegación del propietario
-- (docs/cambios/fase-5-decisiones-delegadas.md). PROVISIONALES y
-- editables: se cambian con otra migración (o a mano en plan_prices,
-- desactivando el precio antiguo).
--
--   free 3 · starter 15 · pro 40 · studio 100 · max 500 clientes
--   al mes en EUR sin IVA: 19, 39, 79 y 199; el año, 10 meses.
--
-- Nadie pierde plazas: los negocios en 'studio' (hoy sin límite) pasan
-- antes a 'max'. No hay provider_price_id: se ponen cuando exista la
-- cuenta del proveedor (P5-3).
-- =====================================================================

insert into public.plans (key, name, max_clients, sort_order)
values ('max', 'Max', 500, 4);

-- Lo que incluyera 'studio' lo incluye también 'max'.
insert into public.plan_features (plan, feature_key)
select 'max', f.feature_key from public.plan_features f where f.plan = 'studio';

-- Los de 'studio' pasan a 'max' antes de ponerle límite a 'studio'.
insert into public.audit_log (tenant_id, actor_id, action, meta)
select t.id, null, 'billing.plan_changed', jsonb_build_object('from', 'studio', 'to', 'max')
from public.tenants t
where t.plan = 'studio';

update public.tenant_subscriptions set plan = 'max' where plan = 'studio';
update public.tenants set plan = 'max' where plan = 'studio';

update public.plans set max_clients = 15 where key = 'starter';
update public.plans set max_clients = 40 where key = 'pro';
update public.plans set max_clients = 100 where key = 'studio';

-- Los precios anteriores (los inventados del seed, en local y staging)
-- se desactivan, no se borran.
update public.plan_prices set is_active = false where is_active;

insert into public.plan_prices (plan, billing_interval, currency, amount_cents, tax_behavior)
select p.plan, i.billing_interval, 'EUR', p.monthly_cents * i.months, 'exclusive'
from (values ('starter', 1900), ('pro', 3900), ('studio', 7900), ('max', 19900))
       as p(plan, monthly_cents)
cross join (values ('month', 1), ('year', 10)) as i(billing_interval, months);
