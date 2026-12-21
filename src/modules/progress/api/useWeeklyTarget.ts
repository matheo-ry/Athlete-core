import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useTenancy } from '@/core/tenancy';

import { fetchWeeklyTarget } from './weekly-target-api';

export interface UseWeeklyTargetResult {
  /** Entrenos que pide la rutina esta semana; `undefined` si no se sabe (la racha usa el de siempre). */
  targetDaysPerWeek: number | undefined;
  isPending: boolean;
}

/**
 * El objetivo semanal de la rutina del cliente para la racha (D-130). Si no hay rutina,
 * no se puede leer o aún carga, se devuelve `undefined` y la racha mantiene su valor por
 * defecto: un fallo aquí nunca debe esconder la racha.
 */
export function useWeeklyTarget(clientId: string | null): UseWeeklyTargetResult {
  const { tenant } = useTenancy();
  const tenantId = tenant?.id ?? null;
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['progress', 'weekly-target', tenantId, clientId],
    queryFn: () => fetchWeeklyTarget(queryClient, tenantId ?? '', clientId ?? ''),
    enabled: tenantId !== null && clientId !== null,
  });
  return { targetDaysPerWeek: query.data ?? undefined, isPending: query.isPending };
}
