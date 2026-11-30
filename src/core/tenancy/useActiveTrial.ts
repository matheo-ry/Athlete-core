import { useEffect, useState } from 'react';

import { trialStatus } from './trial-status';
import type { TrialStatus } from './trial-status';
import { useTenancyContext } from './useTenancy';

// setTimeout no admite esperas de más de ~24,8 días.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

/**
 * Cómo va la prueba gratuita del usuario en el espacio activo (PR 5.8). Solo
 * para un cliente: un coach nunca está en prueba. La hora se fija al montar y,
 * si la prueba acaba con la app abierta, se vuelve a mirar justo después: así
 * la carcasa pasa a la pantalla de cierre sin recargar.
 */
export function useActiveTrial(): TrialStatus {
  const { tenancy, memberships } = useTenancyContext();
  const [now, setNow] = useState(() => Date.now());
  const tenantId = tenancy.role === 'client' ? (tenancy.tenant?.id ?? null) : null;
  const trialEndsAt =
    tenantId === null
      ? null
      : (memberships.find((item) => item.tenantId === tenantId && item.status === 'active')
          ?.trialEndsAt ?? null);

  useEffect(() => {
    if (trialEndsAt === null) {
      return undefined;
    }
    const wait = Date.parse(trialEndsAt) - Date.now();
    if (!Number.isFinite(wait) || wait <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setNow(Date.now()), Math.min(wait + 1000, MAX_TIMEOUT_MS));
    return () => clearTimeout(timer);
  }, [trialEndsAt]);

  return trialStatus(trialEndsAt, now);
}
