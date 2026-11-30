import { useQuery } from '@tanstack/react-query';

import { useTenancy } from '@/core/tenancy';

import { buildTrialSummary } from '../model/trial-summary';
import type { TrialSummary } from '../model/trial-summary';
import type { TrialSummaryData } from '../model/trial-summary-schema';
import { fetchLibraryNames, fetchTrialSummary } from './trial-summary-api';
import type { LibraryNames } from './trial-summary-api';

export interface TrialSummaryView {
  data: TrialSummaryData;
  summary: TrialSummary;
  libraryNames: LibraryNames;
}

/** El resumen de la prueba del espacio activo, con las cuentas del 5.6 y los nombres. */
export function useTrialSummary() {
  const { tenant } = useTenancy();
  const tenantId = tenant?.id ?? null;
  return useQuery<TrialSummaryView>({
    queryKey: ['progress', 'trial-summary', tenantId],
    queryFn: async () => {
      const data = await fetchTrialSummary(tenantId ?? '');
      const keys = new Set(
        data.workouts.flatMap((workout) =>
          workout.exercises.flatMap((exercise) =>
            exercise.library_key === null ? [] : [exercise.library_key],
          ),
        ),
      );
      const libraryNames = await fetchLibraryNames([...keys]);
      return { data, summary: buildTrialSummary(data), libraryNames };
    },
    enabled: tenantId !== null,
  });
}
