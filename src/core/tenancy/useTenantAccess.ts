import { isTenantInactive } from './membership';
import { useActiveTenantStatus } from './useActiveTenantStatus';
import { useActiveTrial } from './useActiveTrial';
import { useTenancyContext } from './useTenancy';

/**
 * Qué deja leer la base de datos al usuario en el espacio activo:
 * - 'member': lo normal.
 * - 'trial-ended': su prueba gratuita terminó (PR 5.8).
 * - 'paused': el negocio está suspendido o cancelado y no es el dueño (PR 5.9).
 *
 * Va en la clave de las consultas que `is_member` deja vacías (flags y
 * consentimiento de salud): al cambiar el acceso, la consulta es otra y se
 * vuelve a pedir, en vez de quedarse con lo leído cuando no podía leer nada
 * (D-5.8-6, D-5.9-6).
 */
export type TenantAccess = 'member' | 'trial-ended' | 'paused';

export function useTenantAccess(): TenantAccess {
  const { tenancy } = useTenancyContext();
  const status = useActiveTenantStatus();
  const trial = useActiveTrial();
  if (tenancy.role !== null && tenancy.role !== 'owner' && isTenantInactive(status)) {
    return 'paused';
  }
  return trial.kind === 'ended' ? 'trial-ended' : 'member';
}
