import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { claimReferral, fetchReferralOverview } from './api/referrals-api';
import type { ClaimReferralResult } from './referrals';
import { useTenancyContext } from './useTenancy';

function useActiveTenantId(): string | null {
  return useTenancyContext().tenancy.tenant?.id ?? null;
}

const overviewKey = (tenantId: string | null) => ['tenancy', 'referrals', tenantId] as const;

/** Lo que ve el dueño de los embajadores. Solo se pide con el flag encendido. */
export function useReferralOverview(enabled: boolean) {
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: overviewKey(tenantId),
    queryFn: () => fetchReferralOverview(tenantId ?? ''),
    enabled: enabled && tenantId !== null,
  });
}

/** Aplicar el código de otro coach. Sin conexión no se intenta. */
export function useClaimReferral() {
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation<ClaimReferralResult, Error, string>({
    mutationFn: async (code) => {
      if (!navigator.onLine) {
        return { status: 'offline' };
      }
      return claimReferral(tenantId ?? '', code);
    },
    // Aunque falle, los intentos cambian lo que puede hacer (tope de intentos).
    onSettled: () => queryClient.invalidateQueries({ queryKey: overviewKey(tenantId) }),
  });
}
