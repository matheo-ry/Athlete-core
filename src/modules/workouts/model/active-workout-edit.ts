import type {
  ActiveExercise,
  ActiveSet,
  ActiveWorkout,
  CloseReason,
  Side,
} from './active-workout-schema';
import { MAX_SETS, emptySet, setNumbers, sidesOf } from './active-workout-sets';

// Cambios del entreno abierto: cada uno apunta cuándo, para el cierre y la subida (D-119).

export type SetPatch = Partial<
  Pick<
    ActiveSet,
    'weightKg' | 'reps' | 'durationSeconds' | 'distanceMeters' | 'intensityType' | 'intensityValue'
  >
>;

/** Cambia un ejercicio del entreno y apunta cuándo, para el cierre y la subida (D-119). */
export function withExercise(
  workout: ActiveWorkout,
  position: number,
  now: string,
  change: (exercise: ActiveExercise) => ActiveExercise,
): ActiveWorkout {
  return {
    ...workout,
    lastChangedAt: now,
    lastExercise: position,
    exercises: workout.exercises.map((exercise) =>
      exercise.position === position ? { ...change(exercise), changedAt: now } : exercise,
    ),
  };
}

/**
 * Cambiar un dato de una serie la ilumina: queda hecha, sin botón (D-120). En
 * un unilateral, `side` es el lado que se toca.
 */
export function changeSet(
  workout: ActiveWorkout,
  position: number,
  setNumber: number,
  patch: SetPatch,
  now: string,
  side: Side = 'none',
): ActiveWorkout {
  return withExercise(workout, position, now, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) =>
      !set.isWarmup && set.setNumber === setNumber && set.side === side
        ? { ...set, ...patch, isDone: true, recordedAt: now }
        : set,
    ),
  }));
}

/**
 * Nota del día en cada ejercicio del entreno (D-122).
 * Hasta 500 caracteres; vacío se guarda como null.
 */
export function setDayNote(
  workout: ActiveWorkout,
  position: number,
  note: string | null,
  now: string,
): ActiveWorkout {
  const trimmed = note === null ? null : note.trim();
  const value = trimmed === '' || trimmed === null ? null : trimmed.slice(0, 500);
  return withExercise(workout, position, now, (exercise) => ({
    ...exercise,
    dayNote: value,
  }));
}

/**
 * Nota final del entreno entero (D-ideas-10).
 * Hasta 500 caracteres; vacío se guarda como null.
 */
export function setWorkoutNote(
  workout: ActiveWorkout,
  note: string | null,
  now: string,
): ActiveWorkout {
  const trimmed = note === null ? null : note.trim();
  const value = trimmed === '' || trimmed === null ? null : trimmed.slice(0, 500);
  return {
    ...workout,
    note: value,
    lastChangedAt:
      Date.parse(now) > Date.parse(workout.lastChangedAt) ? now : workout.lastChangedAt,
  };
}
/**
 * Cierra el entreno (D-119): a mano, porque está todo hecho o por tiempo. No
 * toca `lastChangedAt`: la fecha sigue siendo la del último dato cambiado.
 */
export function finishWorkout(
  workout: ActiveWorkout,
  now: string,
  reason: CloseReason = 'manual',
): ActiveWorkout {
  return { ...workout, closedAt: now, closeReason: reason };
}
/**
 * Tocar una serie iluminada la apaga (D-120), con sus dos lados si es
 * unilateral. Lo escrito se queda, pero no cuenta.
 */
export function unmarkSet(
  workout: ActiveWorkout,
  position: number,
  setNumber: number,
  now: string,
): ActiveWorkout {
  return withExercise(workout, position, now, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) =>
      !set.isWarmup && set.setNumber === setNumber
        ? { ...set, isDone: false, recordedAt: now }
        : set,
    ),
  }));
}
/** "+ Serie" (D-120): una más que las prescritas, vacía, hasta 10. */
export function addSet(
  workout: ActiveWorkout,
  position: number,
  now: string,
  newId: () => string,
): ActiveWorkout {
  return withExercise(workout, position, now, (exercise) => {
    const count = setNumbers(exercise).length;
    return count >= MAX_SETS
      ? exercise
      : {
          ...exercise,
          sets: [
            ...exercise.sets,
            ...sidesOf(exercise.isUnilateral).map((side) =>
              emptySet(newId(), count + 1, true, side),
            ),
          ],
        };
  });
}
/**
 * El ejercicio que toca al abrir la app (D-119): el último que se tocó si le
 * quedan series; si no, el siguiente con series pendientes (dando la vuelta);
 * `null` si ya no queda nada (se va al resumen).
 */
export function exerciseToResume(workout: ActiveWorkout): number | null {
  const count = workout.exercises.length;
  for (let offset = 0; offset < count; offset += 1) {
    const position = ((workout.lastExercise - 1 + offset) % count) + 1;
    const exercise = workout.exercises[position - 1];
    if (
      exercise !== undefined &&
      !exercise.isSkipped &&
      exercise.sets.some((set) => !set.isWarmup && !set.isDone)
    ) {
      return position;
    }
  }
  return null;
}
