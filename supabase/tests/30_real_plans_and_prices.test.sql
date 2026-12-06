-- =====================================================================
-- Planes y precios (PR 5.14, migración 20261206110000).
-- =====================================================================
begin;
set local role postgres;
grant usage on schema extensions to public;
create extension if not exists pgtap with schema extensions;
set local search_path to "$user", public, extensions;

select plan(5);

select results_eq(
  $$ select key, max_clients from public.plans order by sort_order $$,
  $$ values ('free', 3), ('starter', 15), ('pro', 40), ('studio', 100), ('max', 500) $$,
  'los cinco planes y sus plazas (P5-D1)');

select results_eq(
  $$ select p.plan, p.billing_interval, p.amount_cents
     from public.plan_prices p join public.plans l on l.key = p.plan
     where p.is_active and p.currency = 'EUR'
     order by l.sort_order, p.billing_interval $$,
  $$ values ('starter', 'month', 1900), ('starter', 'year', 19000),
            ('pro', 'month', 3900), ('pro', 'year', 39000),
            ('studio', 'month', 7900), ('studio', 'year', 79000),
            ('max', 'month', 19900), ('max', 'year', 199000) $$,
  'precios al mes y al año (10 meses), en céntimos (P5-D2)');

select is(
  (select count(*)::int from public.plan_prices
   where is_active and (currency <> 'EUR' or tax_behavior <> 'exclusive')),
  0, 'solo EUR y sin IVA (P5-D4)');
select is((select count(*)::int from public.plan_prices where plan = 'free'), 0,
  'free no tiene precio (P5-D3)');
select is((select count(*)::int from public.plans where max_clients is null), 0,
  'ningún plan queda sin límite');

select * from finish();
rollback;
