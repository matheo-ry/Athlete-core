import { useQuery } from '@tanstack/react-query';

import { useTenancy } from '../tenancy';
import { fetchBillingOverview } from './api/billing-api';
import type { BillingOverview } from './billing-overview-schema';

export function billingOverviewQueryKey(tenantId: string | null) {
  return ['billing', 'overview', tenantId] as const;
}

/**
 * "Plan y facturación" del negocio activo (PR 5.9). Solo para el dueño: con
 * otro rol no se pide. `fetcher` es para los tests (sin Supabase).
 */
export function useBillingOverview(
  fetcher: (tenantId: string) => Promise<BillingOverview> = fetchBillingOverview,
) {
  const { tenant, role } = useTenancy();
  const tenantId = tenant?.id ?? null;
  return useQuery({
    queryKey: billingOverviewQueryKey(tenantId),
    queryFn: () => fetcher(tenantId ?? ''),
    enabled: tenantId !== null && role === 'owner',
  });
}
