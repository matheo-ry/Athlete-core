import { useMutation } from '@tanstack/react-query';

import type { LeaveCoachResult } from './membership';
import { useTenancyContext } from './useTenancy';

/**
 * Dejar a un coach (D-fase4-7): queda dado de baja en ese negocio y libera la
 * plaza. Si sale bien, se vuelven a pedir los espacios: la app sale de ese
 * espacio y "/" lleva a otro o a la bienvenida (D-056). Sin conexión no se intenta.
 */
export function useLeaveCoach() {
  const { source, refresh } = useTenancyContext();
  return useMutation<LeaveCoachResult, Error, string>({
    mutationFn: async (tenantId) => {
      if (!navigator.onLine) {
        return 'offline';
      }
      const result = await source.leaveCoach(tenantId);
      if (result === 'ok') {
        await refresh();
      }
      return result;
    },
  });
}
