import type { WeightUnit } from '@/core/lib';
import { fromKg } from '@/core/lib';

import type { RawWorkoutSet } from './raw-workout-schema';

/** Prefijos de lado de las series unilaterales, ya traducidos (p. ej. "D: " e "I: "). */
export interface SideLabels {
  right: string;
  left: string;
}

/** Formatea una sola serie en texto, ej. "45×8(1)", "D: 30×9(1)", "40s" */
export function formatSetText(
  set: RawWorkoutSet,
  measurement: string,
  isUnilateral: boolean,
  sides: SideLabels,
  unit: WeightUnit = 'kg',
): string {
  // Prefijo de lado en unilaterales
  let sidePrefix = '';
  if (isUnilateral) {
    if (set.side === 'right') {
      sidePrefix = sides.right;
    } else if (set.side === 'left') {
      sidePrefix = sides.left;
    }
  }

  // Intensidad en paréntesis: (1), (F), etc.
  let intensityText = '';
  if (set.intensity_type === 'failure') {
    intensityText = '(F)';
  } else if (set.intensity_type === 'rir' && set.intensity_value != null) {
    intensityText = `(${set.intensity_value})`;
  } else if (set.intensity_type === 'rpe' && set.intensity_value != null) {
    const rir = Math.max(0, 10 - set.intensity_value);
    intensityText = `(${rir})`;
  } else if (set.intensity_value != null) {
    intensityText = `(${set.intensity_value})`;
  }

  if (measurement === 'time') {
    const dur = set.duration_seconds ?? 0;
    return `${sidePrefix}${dur}s${intensityText}`;
  }

  if (measurement === 'distance') {
    const dist = set.distance_meters ?? 0;
    return `${sidePrefix}${dist}m${intensityText}`;
  }

  // weight_reps o bodyweight_reps
  const rawWeight = set.weight_kg ?? 0;
  const convertedWeight = fromKg(rawWeight, unit);
  // Redondeo a 1 decimal si tiene decimales, o entero
  const formattedWeight =
    Math.round(convertedWeight * 10) / 10 === Math.round(convertedWeight)
      ? Math.round(convertedWeight).toString()
      : (Math.round(convertedWeight * 10) / 10).toString();

  const reps = set.reps ?? 0;
  return `${sidePrefix}${formattedWeight}×${reps}${intensityText}`;
}
