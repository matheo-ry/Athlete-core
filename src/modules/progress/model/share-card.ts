// Qué tarjetas puede compartir un cliente (D-fase6-6). La imagen es pública, así que
// aquí no entra ningún dato de salud ni el nombre de nadie: solo ejercicios, marcas,
// racha y número de entrenos.

import { calculateEstimatedRm } from '@/modules/workouts';

import type { ExerciseInfo, RawWorkout, RawWorkoutSet } from './exercise-history';

export const STREAK_MILESTONES = [4, 12] as const;
export const WORKOUT_MILESTONES = [10, 25, 50, 100] as const;

interface ExerciseCardBase {
  exerciseId: string;
  exerciseName: string;
  /** Fecha del entreno (YYYY-MM-DD) en el que se logró por primera vez. */
  performedOn: string;
}

export type ShareCard =
  | (ExerciseCardBase & { kind: 'max_weight'; weightKg: number; reps: number })
  | (ExerciseCardBase & { kind: 'estimated_rm'; rmKg: number })
  // Peso corporal: solo el lastre y las repeticiones. Ni RM ni total, porque con
  // ellos se deduce el peso corporal (D-fase6-6).
  | (ExerciseCardBase & { kind: 'bodyweight'; addedWeightKg: number | null; reps: number })
  | { kind: 'streak'; weeks: (typeof STREAK_MILESTONES)[number] }
  | { kind: 'workouts'; count: (typeof WORKOUT_MILESTONES)[number] };

export interface ShareCardsInput {
  workouts: readonly RawWorkout[];
  exercises: ReadonlyMap<string, ExerciseInfo>;
  /** Racha más larga y entrenos terminados, como los calcula `motivation.ts`. */
  maxStreak: number;
  totalWorkouts: number;
}

interface DatedSet {
  set: RawWorkoutSet;
  performedOn: string;
}

/** Series que cuentan, de cada ejercicio, de la más antigua a la más nueva. */
function effectiveSetsByExercise(workouts: readonly RawWorkout[]): Map<string, DatedSet[]> {
  const sorted = [...workouts].sort(
    (a, b) =>
      a.performed_on.localeCompare(b.performed_on) || a.started_at.localeCompare(b.started_at),
  );
  const byExercise = new Map<string, DatedSet[]>();
  for (const workout of sorted) {
    for (const exercise of workout.workout_exercises) {
      if (exercise.is_skipped) continue;
      const sets = byExercise.get(exercise.exercise_id) ?? [];
      for (const set of exercise.workout_sets) {
        if (set.is_done && !set.is_warmup) {
          sets.push({ set, performedOn: workout.performed_on });
        }
      }
      byExercise.set(exercise.exercise_id, sets);
    }
  }
  return byExercise;
}

/** La mejor serie según `score` (se compara elemento a elemento); empate, la primera. */
function best(
  sets: readonly DatedSet[],
  score: (set: RawWorkoutSet) => readonly number[] | null,
): { entry: DatedSet; score: readonly number[] } | null {
  let winner: { entry: DatedSet; score: readonly number[] } | null = null;
  for (const entry of sets) {
    const current = score(entry.set);
    if (current === null) continue;
    const previous = winner?.score;
    const firstDifference = previous
      ? current.map((value, i) => value - (previous[i] ?? 0)).find((diff) => diff !== 0)
      : 1;
    if (firstDifference !== undefined && firstDifference > 0) {
      winner = { entry, score: current };
    }
  }
  return winner;
}

function exerciseCards(info: ExerciseInfo, sets: readonly DatedSet[]): ShareCard[] {
  const base = (performedOn: string) => ({
    exerciseId: info.id,
    exerciseName: info.name,
    performedOn,
  });

  if (info.measurement === 'bodyweight_reps') {
    const top = best(sets, (s) => (s.reps && s.reps > 0 ? [s.weight_kg ?? 0, s.reps] : null));
    if (!top) return [];
    const added = top.entry.set.weight_kg;
    return [
      {
        ...base(top.entry.performedOn),
        kind: 'bodyweight',
        addedWeightKg: added !== null && added > 0 ? added : null,
        reps: top.entry.set.reps ?? 0,
      },
    ];
  }

  // Tiempo y distancia no tienen récord definido (D-129).
  if (info.measurement !== 'weight_reps') return [];

  const cards: ShareCard[] = [];
  const heaviest = best(sets, (s) =>
    s.weight_kg && s.weight_kg > 0 && s.reps && s.reps > 0 ? [s.weight_kg, s.reps] : null,
  );
  if (heaviest) {
    cards.push({
      ...base(heaviest.entry.performedOn),
      kind: 'max_weight',
      weightKg: heaviest.score[0] ?? 0,
      reps: heaviest.score[1] ?? 0,
    });
  }
  const strongest = best(sets, (s) => {
    const rm = calculateEstimatedRm({
      weightKg: s.weight_kg,
      reps: s.reps,
      intensityType: s.intensity_type,
      intensityValue: s.intensity_value,
    });
    return rm === null ? null : [rm];
  });
  if (strongest) {
    cards.push({
      ...base(strongest.entry.performedOn),
      kind: 'estimated_rm',
      rmKg: strongest.score[0] ?? 0,
    });
  }
  return cards;
}

/** Récords de cada ejercicio (por nombre), y los hitos de racha y de entrenos. */
export function buildShareCards(input: ShareCardsInput): ShareCard[] {
  const records: { name: string; cards: ShareCard[] }[] = [];
  for (const [exerciseId, sets] of effectiveSetsByExercise(input.workouts)) {
    // Sin la ficha del ejercicio no se sabe si es de peso corporal: no hay tarjeta.
    const info = input.exercises.get(exerciseId);
    if (!info) continue;
    records.push({ name: info.name, cards: exerciseCards(info, sets) });
  }
  records.sort((a, b) => a.name.localeCompare(b.name));

  return [
    ...records.flatMap((record) => record.cards),
    ...STREAK_MILESTONES.filter((weeks) => input.maxStreak >= weeks).map((weeks): ShareCard => ({
      kind: 'streak',
      weeks,
    })),
    ...WORKOUT_MILESTONES.filter((count) => input.totalWorkouts >= count).map(
      (count): ShareCard => ({ kind: 'workouts', count }),
    ),
  ];
}
