import type { ActiveSet, ActiveWorkout } from './active-workout-schema';
import { MAX_WARMUP_SETS, emptySet, warmupSets } from './active-workout-sets';
import { withExercise, type SetPatch } from './active-workout-edit';

/** "+ Calentamiento" (D-ideas-2): añade una serie de calentamiento (máximo 5, sin lado ni intensidad). */
export function addWarmupSet(
  workout: ActiveWorkout,
  position: number,
  now: string,
  newId: () => string,
): ActiveWorkout {
  return withExercise(workout, position, now, (exercise) => {
    const warmups = warmupSets(exercise);
    if (warmups.length >= MAX_WARMUP_SETS) {
      return exercise;
    }
    const nextNumber = (warmups.at(-1)?.setNumber ?? 0) + 1;
    if (nextNumber > MAX_WARMUP_SETS) {
      return exercise;
    }
    return {
      ...exercise,
      sets: [emptySet(newId(), nextNumber, false, 'none', true), ...exercise.sets],
    };
  });
}

/** Cambia una serie de calentamiento y la marca como hecha (sin intensidad ni lado, D-ideas-2). */
export function changeWarmupSet(
  workout: ActiveWorkout,
  position: number,
  setNumber: number,
  patch: Pick<SetPatch, 'weightKg' | 'reps' | 'durationSeconds' | 'distanceMeters'>,
  now: string,
): ActiveWorkout {
  return withExercise(workout, position, now, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) =>
      set.isWarmup && set.setNumber === setNumber
        ? { ...set, ...patch, isDone: true, recordedAt: now }
        : set,
    ),
  }));
}

/** Quita o desmarca una serie de calentamiento (D-ideas-2). */
export function removeWarmupSet(
  workout: ActiveWorkout,
  position: number,
  setNumber: number,
  now: string,
): ActiveWorkout {
  return withExercise(workout, position, now, (exercise) => {
    const target = exercise.sets.find((set) => set.isWarmup && set.setNumber === setNumber);
    if (target === undefined) {
      return exercise;
    }
    if (target.recordedAt !== null) {
      return {
        ...exercise,
        sets: exercise.sets.map((set) =>
          set.id === target.id ? { ...set, isDone: false, recordedAt: now } : set,
        ),
      };
    }
    let nextNum = 1;
    const updatedSets: ActiveSet[] = [];
    for (const set of exercise.sets) {
      if (set.id === target.id) {
        continue;
      }
      if (set.isWarmup) {
        updatedSets.push({ ...set, setNumber: nextNum });
        nextNum += 1;
      } else {
        updatedSets.push(set);
      }
    }
    return { ...exercise, sets: updatedSets };
  });
}
