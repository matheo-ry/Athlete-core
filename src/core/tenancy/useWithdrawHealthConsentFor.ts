import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { HealthConsentChange } from './health-consent';
import { healthDataQueryKey } from './useHealthConsent';
import { useTenancyContext } from './useTenancy';

/**
 * Retirar el permiso de salud de un negocio concreto, también de uno que ya no es el activo:
 * un cliente dado de baja o que dejó a su coach sigue teniendo derecho a retirarlo (RGPD 7.3).
 * La base de datos borra peso, medidas y notas de ese negocio.
 */
export function useWithdrawHealthConsentFor() {
  const { source } = useTenancyContext();
  const queryClient = useQueryClient();
  return useMutation<HealthConsentChange, Error, string>({
    mutationFn: async (tenantId) => {
      if (!navigator.onLine) {
        return 'offline';
      }
      const result = await source.withdrawHealthConsent(tenantId);
      if (result === 'ok') {
        // Que no quede nada de lo borrado en la caché ni en el teléfono.
        queryClient.removeQueries({ queryKey: healthDataQueryKey(tenantId) });
      }
      return result;
    },
  });
}
