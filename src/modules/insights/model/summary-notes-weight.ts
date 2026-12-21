import { addDays, daysBetween } from './summary-dates';
import type {
  SummaryHealth,
  SummaryExercise,
  SummaryNote,
  SummaryWeight,
  SummaryWorkout,
} from './summary-types';

export const RECENT_NOTES_LIMIT = 5;
const WEIGHT_WINDOW_DAYS = 28;

/** Las notas más recientes, de entreno y del día de cada ejercicio (D-fase7-10, D-fase7-11). */
export function recentNotes(
  workouts: readonly SummaryWorkout[],
  exercises: ReadonlyMap<string, SummaryExercise>,
): SummaryNote[] {
  const notes: SummaryNote[] = [];
  for (const workout of workouts) {
    const text = workout.note?.trim() ?? '';
    if (text !== '') {
      notes.push({
        kind: 'workout',
        workoutId: workout.id,
        performedOn: workout.performed_on,
        text,
      });
    }
    for (const exercise of workout.workout_exercises) {
      const dayText = exercise.day_note?.trim() ?? '';
      if (dayText !== '') {
        notes.push({
          kind: 'day',
          workoutId: workout.id,
          performedOn: workout.performed_on,
          exerciseId: exercise.exercise_id,
          exerciseName: exercises.get(exercise.exercise_id)?.name ?? null,
          text: dayText,
        });
      }
    }
  }
  return notes
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
    .slice(0, RECENT_NOTES_LIMIT);
}

/**
 * El último peso y su cambio en unas 4 semanas. Sin consentimiento, ningún dato de peso
 * (D-126): solo `{ hasConsent: false }`.
 */
export function weightSummary(health: SummaryHealth | null): SummaryWeight {
  if (health === null || !health.hasConsent) {
    return { hasConsent: false };
  }
  const weights = [...health.weights].sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  const last = weights.at(-1);
  if (last === undefined) {
    return { hasConsent: true, latest: null, changeKg: null };
  }
  const cutoff = addDays(last.measured_on, -WEIGHT_WINDOW_DAYS);
  const older = weights.filter((weight) => weight.measured_on < last.measured_on);
  // El de hace 4 semanas o el más cercano anterior; si no hay, el más viejo de las 4 semanas.
  const reference =
    [...older].reverse().find((weight) => weight.measured_on <= cutoff) ??
    older.find((weight) => daysBetween(weight.measured_on, last.measured_on) <= WEIGHT_WINDOW_DAYS);
  return {
    hasConsent: true,
    latest: { measuredOn: last.measured_on, weightKg: last.weight_kg },
    changeKg: reference === undefined ? null : round1(last.weight_kg - reference.weight_kg),
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
