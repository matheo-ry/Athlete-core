import { fromKg } from '@/core/lib';
import type { WeightUnit } from '@/core/lib';

import type { ComparisonArrow, WorkoutSetRecord } from './workout-types';

/**
 * Cómo se escribe una serie para quien la lee: su unidad de peso (los pesos se
 * guardan en kg) y las abreviaturas de lado y de calentamiento en su idioma.
 */
export interface SetFormat {
  unit: WeightUnit;
  /** "D" / "R": serie del lado derecho. */
  rightPrefix: string;
  /** "I" / "L": serie del lado izquierdo. */
  leftPrefix: string;
}

/** Un decimal como mucho: 45, 99.2. */
function shortNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

/**
 * Formatea una serie individual al estilo Excel / app de notas:
 * Ej: "45×8(1)", "45s", "400m", "(F)". El peso va en la unidad del lector.
 */
export function formatSetExcel(set: WorkoutSetRecord, format: SetFormat): string {
  let main: string;
  if (set.duration_seconds !== null && set.duration_seconds > 0) {
    main = `${set.duration_seconds}s`;
  } else if (set.distance_meters !== null && set.distance_meters > 0) {
    main = `${set.distance_meters}m`;
  } else {
    const weightStr =
      set.weight_kg !== null && set.weight_kg > 0
        ? shortNumber(fromKg(set.weight_kg, format.unit))
        : null;

    const repsStr = set.reps !== null ? String(set.reps) : '';

    if (weightStr !== null && repsStr !== '') {
      main = `${weightStr}×${repsStr}`;
    } else if (weightStr !== null) {
      main = `${weightStr} ${format.unit}`;
    } else {
      main = repsStr;
    }
  }

  let intensityStr = '';
  if (set.intensity_type === 'failure' || set.intensity_value === -1) {
    intensityStr = '(F)';
  } else if (set.intensity_type === 'rir' && set.intensity_value !== null) {
    intensityStr = `(${set.intensity_value})`;
  } else if (set.intensity_type === 'rpe' && set.intensity_value !== null) {
    intensityStr = `(@${set.intensity_value})`;
  }

  const sidePrefix =
    set.side === 'right'
      ? `${format.rightPrefix}: `
      : set.side === 'left'
        ? `${format.leftPrefix}: `
        : '';

  return `${sidePrefix}${main}${intensityStr}`.trim();
}

/**
 * Une las series hechas de un ejercicio con " / ".
 * Ej: "45×8(1) / 45×7(1)" o para unilaterales "D: 30×9(1) / I: 30×8(1)".
 */
export function formatExerciseSetsExcel(
  sets: readonly WorkoutSetRecord[],
  format: SetFormat,
): string {
  const doneSets = sets.filter((s) => s.is_done && !s.is_warmup);
  if (doneSets.length === 0) {
    return '—';
  }

  return doneSets.map((set) => formatSetExcel(set, format)).join(' / ');
}

/**
 * Formatea las series de calentamiento hechas para la vista del coach (D-ideas-2):
 * Ej: "C1 20×10 / C2 40×6".
 */
export function formatWarmupSets(
  sets: readonly WorkoutSetRecord[],
  prefix: string,
  format: SetFormat,
): string | null {
  const warmups = sets
    .filter((s) => s.is_done && s.is_warmup)
    .sort((a, b) => a.set_number - b.set_number);
  if (warmups.length === 0) {
    return null;
  }
  return warmups.map((s) => `${prefix}${s.set_number} ${formatSetExcel(s, format)}`).join(' / ');
}

/**
 * Formato de duración en horas y minutos.
 * Ej: "45 min" o "1 h 12 min".
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${Math.max(1, minutes)} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining > 0 ? `${hours} h ${remaining} min` : `${hours} h`;
}

/**
 * Calcula la duración a partir de started_at y closed_at.
 */
export function formatDurationBetween(startedAt: string, closedAt: string | null): string | null {
  if (closedAt === null) {
    return null;
  }
  const start = new Date(startedAt).getTime();
  const end = new Date(closedAt).getTime();
  if (isNaN(start) || isNaN(end) || end < start) {
    return null;
  }
  const minutes = Math.round((end - start) / 60000);
  return formatDuration(minutes);
}

/**
 * Compara el rendimiento de las series hechas de un ejercicio frente a la vez anterior.
 * Devuelve 'up' (↑), 'down' (↓), 'same' (→), o null si es la primera vez o no hay datos.
 */
export function compareExercisePerformance(
  currentSets: readonly WorkoutSetRecord[],
  previousSets: readonly WorkoutSetRecord[] | null,
): ComparisonArrow {
  if (previousSets === null) {
    return null;
  }

  const currentDone = currentSets.filter((s) => s.is_done && !s.is_warmup);
  const previousDone = previousSets.filter((s) => s.is_done && !s.is_warmup);

  if (currentDone.length === 0 || previousDone.length === 0) {
    return null;
  }

  const score = (sets: readonly WorkoutSetRecord[]) => {
    let maxWeight = 0;
    let totalVolume = 0;
    let totalReps = 0;
    let totalSeconds = 0;

    for (const s of sets) {
      const w = s.weight_kg ?? 0;
      const r = s.reps ?? 0;
      const sec = s.duration_seconds ?? 0;

      if (w > maxWeight) maxWeight = w;
      totalVolume += (w > 0 ? w : 1) * (r > 0 ? r : 1);
      totalReps += r;
      totalSeconds += sec;
    }

    return { maxWeight, totalVolume, totalReps, totalSeconds };
  };

  const curr = score(currentDone);
  const prev = score(previousDone);

  if (curr.totalSeconds > 0 || prev.totalSeconds > 0) {
    if (curr.totalSeconds > prev.totalSeconds) return 'up';
    if (curr.totalSeconds < prev.totalSeconds) return 'down';
    return 'same';
  }

  if (curr.maxWeight > prev.maxWeight) return 'up';
  if (curr.maxWeight < prev.maxWeight) return 'down';

  if (curr.totalVolume > prev.totalVolume) return 'up';
  if (curr.totalVolume < prev.totalVolume) return 'down';

  if (curr.totalReps > prev.totalReps) return 'up';
  if (curr.totalReps < prev.totalReps) return 'down';

  return 'same';
}

/**
 * Busca las series de la vez anterior en que se hizo ese ejercicio (D-120):
 * primero en el mismo día de la rutina; si no, en cualquier día.
 */
export function findPreviousExerciseSets(
  workouts: readonly {
    id: string;
    day_number: number;
    workout_exercises: readonly {
      exercise_id: string;
      is_skipped: boolean;
      workout_sets: readonly WorkoutSetRecord[];
    }[];
  }[],
  currentWorkoutId: string,
  exerciseId: string,
): readonly WorkoutSetRecord[] | null {
  const currentIndex = workouts.findIndex((w) => w.id === currentWorkoutId);
  if (currentIndex === -1) return null;

  const currentWorkout = workouts[currentIndex];
  const olderWorkouts = workouts.slice(currentIndex + 1);

  // 1. Mismo día de la rutina (D-120: lunes con lunes)
  for (const w of olderWorkouts) {
    if (currentWorkout !== undefined && w.day_number === currentWorkout.day_number) {
      const match = w.workout_exercises.find(
        (we) => we.exercise_id === exerciseId && !we.is_skipped,
      );
      if (match && match.workout_sets.some((s) => s.is_done && !s.is_warmup)) {
        return match.workout_sets;
      }
    }
  }

  // 2. Cualquier día anterior
  for (const w of olderWorkouts) {
    const match = w.workout_exercises.find((we) => we.exercise_id === exerciseId && !we.is_skipped);
    if (match && match.workout_sets.some((s) => s.is_done && !s.is_warmup)) {
      return match.workout_sets;
    }
  }

  return null;
}
