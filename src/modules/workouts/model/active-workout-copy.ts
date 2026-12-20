import { z } from 'zod';

import { changeSet } from './active-workout-edit';
import type { ActiveExercise, ActiveWorkout, Side } from './active-workout-schema';

// Referencias para apuntar: lo prescrito, la vez anterior y lo que copia "Igual" (D-120).

const prescribedSetSchema = z.object({
  repsMin: z.number().nullable(),
  repsMax: z.number().nullable(),
  durationSeconds: z.number().nullable(),
  distanceMeters: z.number().nullable(),
  intensityValue: z.number().nullable(),
  targetLoadKg: z.number().nullable(),
});

export interface Reference {
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  intensityValue: number | null;
}

/** Lo prescrito por el coach en una serie, de referencia mientras no se apunta nada (D-120). */
export function prescribedReference(exercise: ActiveExercise, setNumber: number): Reference | null {
  const parsed = prescribedSetSchema.safeParse(exercise.prescribedSets[setNumber - 1]);
  if (!parsed.success) {
    return null;
  }
  const set = parsed.data;
  return {
    // La carga prescrita es del ejercicio de la rutina: no vale para el que lo sustituye (D-122).
    weightKg: exercise.replacesExerciseId === null ? set.targetLoadKg : null,
    // Con un rango ("8-12"), el tope: es a lo que se apunta.
    reps: set.repsMax ?? set.repsMin,
    durationSeconds: set.durationSeconds,
    distanceMeters: set.distanceMeters,
    intensityValue: set.intensityValue,
  };
}
/** Una serie de la vez anterior (en un unilateral, un lado). */
export interface PreviousSetValues {
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  intensityType: 'rir' | 'rpe' | 'failure' | null;
  intensityValue: number | null;
}

/** La serie con ese número (y lado) de la vez anterior; `null` si entonces no la hizo. */
export function previousSet(
  previous: {
    sets: readonly (PreviousSetValues & { setNumber: number; side: string; isWarmup?: boolean })[];
  } | null,
  setNumber: number,
  side: Side = 'none',
): PreviousSetValues | null {
  const set = previous?.sets.find(
    (item) => !item.isWarmup && item.setNumber === setNumber && item.side === side,
  );
  return set === undefined
    ? null
    : {
        weightKg: set.weightKg,
        reps: set.reps,
        durationSeconds: set.durationSeconds,
        distanceMeters: set.distanceMeters,
        intensityType: set.intensityType,
        intensityValue: set.intensityValue,
      };
}

/** Serie de calentamiento `setNumber` de la vez anterior (D-ideas-2). */
export function previousWarmupSet(
  previous: {
    sets: readonly (PreviousSetValues & { setNumber: number; side: string; isWarmup?: boolean })[];
  } | null,
  setNumber: number,
): PreviousSetValues | null {
  const set = previous?.sets.find(
    (item) => item.isWarmup === true && item.setNumber === setNumber && item.side === 'none',
  );
  return set === undefined
    ? null
    : {
        weightKg: set.weightKg,
        reps: set.reps,
        durationSeconds: set.durationSeconds,
        distanceMeters: set.distanceMeters,
        intensityType: null,
        intensityValue: null,
      };
}

/** "Igual" (D-120, forma por defecto): copia lo gris, la vez anterior en esa serie, y la ilumina. */
export function copyPrevious(
  workout: ActiveWorkout,
  position: number,
  setNumber: number,
  previous: PreviousSetValues,
  now: string,
): ActiveWorkout {
  return changeSet(workout, position, setNumber, previous, now);
}

/** "Igual" en un unilateral (D-121): copia cada lado que tenga algo que copiar. */
export function copySides(
  workout: ActiveWorkout,
  position: number,
  setNumber: number,
  sources: Partial<Record<Side, PreviousSetValues | null>>,
  now: string,
): ActiveWorkout {
  let result = workout;
  for (const side of ['none', 'right', 'left'] as const) {
    const source = sources[side];
    if (source !== undefined && source !== null) {
      result = changeSet(result, position, setNumber, source, now, side);
    }
  }
  return result;
}
/**
 * Lo que copia "Igual" (D-120). Por defecto, la vez anterior en esa serie. Con
 * el ajuste `previous_then_today` (Perfil → "Entreno"), la serie 1 copia la vez
 * anterior y las siguientes, la serie anterior de hoy si ya está hecha.
 */
export function copySource(
  mode: 'previous' | 'previous_then_today',
  exercise: ActiveExercise,
  setNumber: number,
  previous: PreviousSetValues | null,
  side: Side = 'none',
): PreviousSetValues | null {
  if (mode === 'previous' || setNumber === 1) {
    return previous;
  }
  const before = exercise.sets.find(
    (set) => !set.isWarmup && set.setNumber === setNumber - 1 && set.side === side,
  );
  if (before === undefined || !before.isDone) {
    return null;
  }
  return {
    weightKg: before.weightKg,
    reps: before.reps,
    durationSeconds: before.durationSeconds,
    distanceMeters: before.distanceMeters,
    intensityType: before.intensityType,
    intensityValue: before.intensityValue,
  };
}
