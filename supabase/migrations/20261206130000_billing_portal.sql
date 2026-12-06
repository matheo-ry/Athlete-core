-- =====================================================================
-- Migración 35: portal de facturación y facturas (Fase 5, PR 5.16)
--
-- DECISIONES D-fase5-5 y D-fase5-6. Las funciones billing-portal y
-- billing-invoices piden aquí, con la sesión del dueño, el cliente del
-- proveedor de su negocio.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PORTAL Y FACTURAS (5.16): el cliente del proveedor del negocio.
--    Errores: not_allowed, checkout_disabled, no_customer (todavía no ha
--    pagado nada).
-- ---------------------------------------------------------------------
create function public.billing_customer_context(p_tenant_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_customer text;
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

  select s.provider_customer_id into v_customer
  from public.tenant_subscriptions s where s.tenant_id = p_tenant_id;
  if v_customer is null then
    raise exception 'no_customer';
  end if;

  return jsonb_build_object('customer_id', v_customer);
end;
$$;
revoke all on function public.billing_customer_context(uuid) from public, anon;
grant execute on function public.billing_customer_context(uuid) to authenticated;
