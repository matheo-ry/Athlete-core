import { getSupabaseClient } from '../../supabase';
import { parseBillingOverview } from '../billing-overview-schema';
import type { BillingOverview } from '../billing-overview-schema';

/**
 * El plan, la suscripción, las plazas y los precios activos del negocio
 * (`get_billing_overview`, PR 5.1). Solo el dueño: a cualquier otro, la base de
 * datos le responde 'not_allowed'. Se valida con el esquema del 5.3.
 */
export async function fetchBillingOverview(tenantId: string): Promise<BillingOverview> {
  const { data, error } = await getSupabaseClient().rpc('get_billing_overview', {
    p_tenant_id: tenantId,
  });
  if (error !== null) {
    throw new Error(`Could not load billing overview: ${error.code}`);
  }
  return parseBillingOverview(data);
}
