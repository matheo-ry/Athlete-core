import type { TenantStatus } from './membership';
import { useTenancyContext } from './useTenancy';

/**
 * Estado del negocio del espacio activo (PR 5.2 y 5.9), o null si no hay espacio
 * o no se sabe (una base sin la migración 29). Sale de `my_spaces`: no hace falta
 * otra consulta.
 */
export function useActiveTenantStatus(): TenantStatus | null {
  const { tenancy, memberships } = useTenancyContext();
  const tenantId = tenancy.tenant?.id ?? null;
  if (tenantId === null) {
    return null;
  }
  return (
    memberships.find((item) => item.tenantId === tenantId && item.status === 'active')
      ?.tenantStatus ?? null
  );
}
