import { compliance, mondayOf, weeklyTarget } from '@/modules/programs';
import type { TargetProgram } from '@/modules/programs';
import { calculateStreakAndTracker } from '@/modules/progress';

import { addDays, daysBetween } from './summary-dates';
import { recentNotes, weightSummary } from './summary-notes-weight';
import { recentRecords } from './summary-records';
import type {
  ClientSummary,
  SummaryExercise,
  SummaryFrequency,
  SummaryHealth,
  SummaryWorkout,
} from './summary-types';

// Todo lo que enseña la pestaña "Resumen" de la ficha, calculado en código puro
// (D-fase7-10): sin pantallas, consultas ni textos.

const COMPLIANCE_WEEKS = 4;
const WINDOW_DAYS = 28;
/** Sin rutina en curso la racha pide lo de siempre (como `calculateMotivation`). */
const DEFAULT_TARGET_DAYS = 4;

export interface ClientSummaryInput {
  workouts: readonly SummaryWorkout[];
  /** La rutina vigente del cliente, o `null` si no tiene. */
  program: TargetProgram | null;
  /** Días de entreno de cada bloque, sacados del documento de la rutina. */
  trainingDaysPerBlock?: readonly number[];
  exercises: ReadonlyMap<string, SummaryExercise>;
  /** Peso corporal, o `null` si no se ha podido leer. */
  health: SummaryHealth | null;
  /** Hoy, "AAAA-MM-DD" en el calendario del coach. */
  today: string;
}

/** Días distintos con un entreno cerrado, del más viejo al más nuevo. */
function closedDays(workouts: readonly SummaryWorkout[]): string[] {
  const days = new Set<string>();
  for (const workout of workouts) {
    if (workout.closed_at !== null) {
      days.add(workout.performed_on.slice(0, 10));
    }
  }
  return [...days].sort();
}

function averageGap(days: readonly string[]): number | null {
  if (days.length < 2) {
    return null;
  }
  const first = days[0] ?? '';
  const last = days.at(-1) ?? first;
  return Math.round((daysBetween(first, last) / (days.length - 1)) * 10) / 10;
}

function frequency(days: readonly string[], today: string): SummaryFrequency {
  const recentStart = addDays(today, -(WINDOW_DAYS - 1));
  const previousStart = addDays(today, -(2 * WINDOW_DAYS - 1));
  return {
    recentAverageGap: averageGap(days.filter((day) => day >= recentStart && day <= today)),
    previousAverageGap: averageGap(days.filter((day) => day >= previousStart && day < recentStart)),
  };
}

export function buildClientSummary(input: ClientSummaryInput): ClientSummary {
  const { workouts, program, exercises, health, today } = input;
  const options = { trainingDaysPerBlock: input.trainingDaysPerBlock ?? [] };
  const closed = workouts.filter((workout) => workout.closed_at !== null);
  const days = closedDays(workouts);
  const currentMonday = mondayOf(today);
  const target = program === null ? null : weeklyTarget(program, currentMonday, options);

  const lastDay = days.at(-1);
  const streak = calculateStreakAndTracker(closed, target ?? DEFAULT_TARGET_DAYS, today);

  return {
    compliance:
      program === null ? null : compliance(days, program, today, COMPLIANCE_WEEKS, options),
    currentWeek: {
      done: days.filter((day) => day >= currentMonday && day <= today).length,
      target,
    },
    lastWorkout:
      lastDay === undefined ? null : { performedOn: lastDay, daysAgo: daysBetween(lastDay, today) },
    frequency: frequency(days, today),
    streak: {
      current: streak.currentStreak,
      max: streak.maxStreak,
      targetDays: target ?? DEFAULT_TARGET_DAYS,
    },
    // Récords y notas, solo de entrenos cerrados, como la racha y el cumplimiento.
    records: recentRecords(closed, exercises, addDays(today, -(WINDOW_DAYS - 1))),
    weight: weightSummary(health),
    notes: recentNotes(closed, exercises),
  };
}
