import { checkSetRecord, computeExerciseRecords } from '@/modules/workouts';
import type { SetWithRecordInput } from '@/modules/workouts';

import type { SummaryExercise, SummaryRecord, SummaryWorkout } from './summary-types';

// Récords recientes del cliente (D-127, D-129): peso máximo y RM estimado, recorriendo
// los entrenos del más viejo al más nuevo para saber qué se batió en su momento.

export const RECENT_RECORDS_LIMIT = 5;

export function recentRecords(
  workouts: readonly SummaryWorkout[],
  exercises: ReadonlyMap<string, SummaryExercise>,
  since: string,
): SummaryRecord[] {
  const ordered = [...workouts].sort(
    (a, b) =>
      a.performed_on.localeCompare(b.performed_on) || a.started_at.localeCompare(b.started_at),
  );
  const history = new Map<string, SetWithRecordInput[]>();
  const found: SummaryRecord[] = [];

  for (const workout of ordered) {
    // Por entreno, ejercicio y tipo se queda el último récord (el más alto).
    const inWorkout = new Map<string, SummaryRecord>();
    // La primera vez que se hace un ejercicio no cuenta como récord: no hay con qué
    // compararlo (misma regla que `countRecords` en workouts).
    const hadHistory = new Set<string>(
      workout.workout_exercises
        .filter((exercise) => (history.get(exercise.exercise_id)?.length ?? 0) > 0)
        .map((exercise) => exercise.exercise_id),
    );
    for (const exercise of workout.workout_exercises) {
      if (exercise.is_skipped) {
        continue;
      }
      const info = exercises.get(exercise.exercise_id);
      const sets = history.get(exercise.exercise_id) ?? [];
      history.set(exercise.exercise_id, sets);
      for (const set of exercise.workout_sets) {
        // Los calentamientos y las series sin hacer no dan récord ni cuentan de base.
        if (!set.is_done || set.is_warmup === true) {
          continue;
        }
        const input: SetWithRecordInput = {
          weightKg: set.weight_kg,
          reps: set.reps,
          intensityType: set.intensity_type,
          intensityValue: set.intensity_value,
          isDone: true,
        };
        const check = checkSetRecord(input, computeExerciseRecords(sets));
        sets.push(input);
        const base = {
          workoutId: workout.id,
          performedOn: workout.performed_on,
          exerciseId: exercise.exercise_id,
          exerciseName: info?.name ?? null,
        };
        if (!hadHistory.has(exercise.exercise_id)) {
          continue;
        }
        if (check.isMaxWeightRecord && set.weight_kg !== null) {
          inWorkout.set(`${exercise.exercise_id}/maxWeight`, {
            ...base,
            kind: 'maxWeight',
            valueKg: set.weight_kg,
          });
        }
        // En peso corporal el RM se estimaría sobre la carga añadida, no sobre el total
        // (D-127): no se enseña.
        if (
          check.isMaxRmRecord &&
          check.newRm !== null &&
          info?.measurement !== 'bodyweight_reps'
        ) {
          inWorkout.set(`${exercise.exercise_id}/estimatedRm`, {
            ...base,
            kind: 'estimatedRm',
            valueKg: check.newRm,
          });
        }
      }
    }
    found.push(...inWorkout.values());
  }

  return found
    .filter((record) => record.performedOn >= since)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
    .slice(0, RECENT_RECORDS_LIMIT);
}
