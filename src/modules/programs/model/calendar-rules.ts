import type { CalendarBlock, MissedDayRule, MissedDayRuleHistory } from './calendar-types';

// Reglas del día saltado (D-125, D-139) y avance en modo lista.

/** Devuelve la regla del día saltado activa en una fecha (D-125, D-139). Por defecto 'lose'. */
export function activeMissedDayRule(
  rules: readonly MissedDayRuleHistory[] | undefined,
  date: string,
): MissedDayRule {
  if (!rules || rules.length === 0) {
    return 'lose';
  }
  const sorted = [...rules].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const active = sorted.filter((r) => r.startsOn <= date).at(-1);
  return active?.rule ?? 'lose';
}

/** Determina si un día faltado produce retraso en el calendario. */
export function doesMissedDayShift(
  missedOn: string,
  rules: readonly MissedDayRuleHistory[] | undefined,
  referenceDate?: string,
): boolean {
  if (!rules || rules.length === 0) {
    return false;
  }
  const ruleAtMissed = activeMissedDayRule(rules, missedOn);
  if (ruleAtMissed === 'shift') {
    return true;
  }
  if (referenceDate !== undefined) {
    const ruleAtRef = activeMissedDayRule(rules, referenceDate);
    if (ruleAtRef === 'shift') {
      return true;
    }
  }
  return false;
}

/**
 * En modo lista (D-125): el bloque avanza por entrenos hechos, no por fechas.
 * Un bloque de laps vueltas con T días de entreno dura laps * T entrenos.
 */
export function listPosition(
  blocks: readonly CalendarBlock[],
  completedWorkouts: number,
  trainingDaysPerBlock?: readonly number[],
): {
  blockIndex: number;
  lap: number;
  dayIndex: number;
  isRepeating: boolean;
} {
  let remaining = Math.max(0, completedWorkouts);
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block === undefined) break;
    const trainingDays =
      trainingDaysPerBlock?.[index] ?? block.trainingDaysCount ?? block.cycleDays;
    const isLast = index === blocks.length - 1;
    const laps = block.laps ?? (isLast ? null : 1);
    const capacity = laps === null ? null : laps * trainingDays;

    if (capacity === null || remaining < capacity) {
      const lap = Math.floor(remaining / Math.max(1, trainingDays)) + 1;
      const dayIndex = remaining % Math.max(1, trainingDays);
      return { blockIndex: index, lap, dayIndex, isRepeating: false };
    }
    if (isLast) {
      const lap = Math.floor(remaining / Math.max(1, trainingDays)) + 1;
      const dayIndex = remaining % Math.max(1, trainingDays);
      return { blockIndex: index, lap, dayIndex, isRepeating: true };
    }
    remaining -= capacity;
  }
  return { blockIndex: 0, lap: 1, dayIndex: 0, isRepeating: false };
}
