import type { ActiveExercise, ActiveSet, Side } from './active-workout-schema';

// Utilidades de series del entreno abierto: crear, contar y pasos de los botones.

export function emptySet(
  id: string,
  setNumber: number,
  isExtra: boolean,
  side: Side = 'none',
  isWarmup = false,
): ActiveSet {
  return {
    id,
    setNumber,
    side,
    weightKg: null,
    reps: null,
    durationSeconds: null,
    distanceMeters: null,
    intensityType: null,
    intensityValue: null,
    isDone: false,
    isExtra,
    isWarmup,
    recordedAt: null,
  };
}

/** Los lados en que se apunta cada serie: derecha e izquierda en un unilateral (D-121). */
export function sidesOf(isUnilateral: boolean): readonly Side[] {
  return isUnilateral ? ['right', 'left'] : ['none'];
}

/** Series vacías numeradas desde 1, una por lado si es unilateral; las de `firstExtra` en adelante son extra. */
export function emptySets(
  isUnilateral: boolean,
  count: number,
  newId: () => string,
  firstExtra = Number.POSITIVE_INFINITY,
): ActiveSet[] {
  return Array.from({ length: count }, (_, index) =>
    sidesOf(isUnilateral).map((side) =>
      emptySet(newId(), index + 1, index + 1 >= firstExtra, side),
    ),
  ).flat();
}

/** Los números de serie efectiva de un ejercicio, sin repetir y en orden. */
export function setNumbers(exercise: Pick<ActiveExercise, 'sets'>): number[] {
  return [
    ...new Set(exercise.sets.filter((set) => !set.isWarmup).map((set) => set.setNumber)),
  ].sort((a, b) => a - b);
}

/** Máximo de series de calentamiento por ejercicio (D-ideas-2). */
export const MAX_WARMUP_SETS = 5;

/** Las series de calentamiento de un ejercicio, ordenadas. */
export function warmupSets(exercise: Pick<ActiveExercise, 'sets'>): ActiveSet[] {
  return exercise.sets
    .filter((set) => Boolean(set.isWarmup))
    .sort((a, b) => a.setNumber - b.setNumber);
}
/**
 * "¿Seguro?": avisa si el peso cambia más de un 50 % respecto a la vez anterior (D-120).
 * Compara |actual - anterior| / anterior > 0.5. Si no hay anterior o es <= 0, no aplica.
 */
export function isWeightJump(currentKg: number, previousKg: number | null): boolean {
  if (previousKg === null || previousKg <= 0) {
    return false;
  }
  return Math.abs(currentKg - previousKg) / previousKg > 0.5;
}

/**
 * Series hechas y totales: de un ejercicio, o de todo el entreno. Un
 * unilateral cuenta una serie cuando están hechos los dos lados (D-121), y un
 * ejercicio saltado no cuenta (D-122).
 */
export function setCounts(exercises: readonly ActiveExercise[]): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const exercise of exercises) {
    if (exercise.isSkipped) {
      continue;
    }
    for (const number of setNumbers(exercise)) {
      total += 1;
      const sets = exercise.sets.filter((set) => !set.isWarmup && set.setNumber === number);
      done += sets.every((set) => set.isDone) ? 1 : 0;
    }
  }
  return { done, total };
}

/** Pasos de los botones − y + (D-120); segundos y metros, D-146. */
export const STEPS = {
  kg: 2.5,
  lb: 5,
  reps: 1,
  rir: 1,
  rpe: 0.5,
  seconds: 5,
  meters: 10,
} as const;

/** Un paso arriba o abajo, nunca por debajo de 0 ni por encima de `max`. */
export function stepValue(value: number, step: number, direction: 1 | -1, max: number): number {
  const next = Math.round((value + step * direction) / step) * step;
  return Math.min(max, Math.max(0, Number(next.toFixed(2))));
}
/** Como mucho 10 series por ejercicio (D-086). */
export const MAX_SETS = 10;
