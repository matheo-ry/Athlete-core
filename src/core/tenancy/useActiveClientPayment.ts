import type { PaymentStatus } from './membership';
import { useTenancyContext } from './useTenancy';

export interface ActiveClientPayment {
  /** `null`: sin cuota, no es cliente o la función está apagada. */
  status: PaymentStatus | null;
  /** Debe ver la pantalla de "cuota pendiente" en vez del negocio. */
  blocked: boolean;
}

const NO_PAYMENT: ActiveClientPayment = { status: null, blocked: false };

/**
 * El estado de pago del cliente en el espacio activo (PR 6.9, D-fase6-17). Sale de
 * `my_spaces`: no hace falta otra consulta, y un bloqueado la sigue recibiendo.
 */
export function useActiveClientPayment(): ActiveClientPayment {
  const { tenancy, memberships } = useTenancyContext();
  const tenantId = tenancy.role === 'client' ? (tenancy.tenant?.id ?? null) : null;
  if (tenantId === null) {
    return NO_PAYMENT;
  }
  const membership = memberships.find(
    (item) => item.tenantId === tenantId && item.status === 'active',
  );
  return {
    status: membership?.paymentStatus ?? null,
    blocked: membership?.accessBlocked === true,
  };
}
