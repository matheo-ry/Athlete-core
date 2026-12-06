import { useMutation, useQuery } from '@tanstack/react-query';

import { useTenancy } from '../tenancy';
import { fetchInvoices, openBillingPortal } from './api/portal-api';
import type { Invoice, PortalResult } from './portal';

/** Abrir el portal del proveedor. Sin conexión no se intenta. */
export function useOpenBillingPortal(
  opener: (tenantId: string) => Promise<PortalResult> = openBillingPortal,
) {
  const { tenant } = useTenancy();
  return useMutation<PortalResult, Error, void>({
    mutationFn: () =>
      navigator.onLine
        ? opener(tenant?.id ?? '')
        : Promise.resolve({ status: 'error', reason: 'offline' }),
  });
}

/** Las facturas del negocio activo; solo se piden si `enabled`. */
export function useInvoices(
  enabled: boolean,
  fetcher: (tenantId: string) => Promise<Invoice[]> = fetchInvoices,
) {
  const { tenant } = useTenancy();
  const tenantId = tenant?.id ?? null;
  return useQuery({
    queryKey: ['billing', 'invoices', tenantId],
    queryFn: () => fetcher(tenantId ?? ''),
    enabled: enabled && tenantId !== null,
  });
}
