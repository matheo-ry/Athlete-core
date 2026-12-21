import type { QueryClient } from '@tanstack/react-query';

import type { Measurement } from '../model/exercise-schema';
import { exercisesQueryKey } from './useExercises';
import { fetchExercises } from './exercises-api';

/** Cómo se mide un ejercicio y si es unilateral: lo que hace falta para montar un entreno. */
export interface ExerciseMeasure {
  exerciseId: string;
  measurement: Measurement;
  isUnilateral: boolean;
}

/**
 * Lee (o refresca) los ejercicios del negocio y devuelve de cada uno cómo se mide. La usa la
 * copia para entrenar sin conexión de `workouts`, para que un ejercicio nuevo no se monte
 * como "peso y repeticiones" por no conocerlo. Comparte caché con la lista de ejercicios.
 */
export async function loadExerciseMeasures(
  queryClient: QueryClient,
  tenantId: string,
): Promise<ExerciseMeasure[]> {
  const exercises = await queryClient.fetchQuery({
    queryKey: exercisesQueryKey(tenantId),
    queryFn: () => fetchExercises(tenantId),
    staleTime: 0,
  });
  return exercises.map((exercise) => ({
    exerciseId: exercise.id,
    measurement: exercise.measurement,
    isUnilateral: exercise.isUnilateral,
  }));
}
