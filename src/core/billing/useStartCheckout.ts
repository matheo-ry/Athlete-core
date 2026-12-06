import { useMutation } from '@tanstack/react-query';

import { useTenancy } from '../tenancy';
import { startCheckout } from './api/checkout-api';
import type { CheckoutResult } from './checkout';

/**
 * Elegir un plan (PR 5.15). Sin conexión no se intenta. `starter` es para los
 * tests (sin Supabase).
 */
export function useStartCheckout(
  starter: (tenantId: string, priceId: string) => Promise<CheckoutResult> = startCheckout,
) {
  const { tenant } = useTenancy();
  return useMutation<CheckoutResult, Error, string>({
    mutationFn: (priceId) =>
      navigator.onLine
        ? starter(tenant?.id ?? '', priceId)
        : Promise.resolve({ status: 'error', reason: 'offline' }),
  });
}
