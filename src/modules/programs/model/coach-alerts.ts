import { routineProgress } from './assignments';
import type { ClientProgram, ClientRoutines } from './assignments';
import { daysBetween } from './calendar';
import { compliance, trainingGaps } from './training-target';

// Los avisos del inicio del coach (PR 2.18, PR 3.14, D-085, D-114, D-128):
// a qué clientes hay que prestar atención (rutina, inactividad o ejercicios cambiados).
// Sin emails ni notificaciones (P-07). Lógica pura.

/** Con cuántos días de margen se avisa de que una rutina se acaba. */
export const ENDS_SOON_DAYS = 7;
/** Semanas de entrenos que leen los avisos (D-fase7-9). */
export const ALERTS_WINDOW_WEEKS = 12;
/** Desde cuántos días sin entrenar se avisa (D-128). */
export const NOT_TRAINED_DAYS = 7;

// Avisos nuevos de la Fase 7 (D-fase7-8). Solo con el flag `insights` encendido.
/** Semanas completas que se miran para "cumple poco su rutina". */
export const LOW_COMPLIANCE_WEEKS = 2;
/** Por debajo de este % de cumplimiento (exclusivo) se avisa. */
export const LOW_COMPLIANCE_PERCENT = 50;
/** Mínimo de días de entreno distintos en las últimas 12 semanas para mirar los huecos. */
export const GROWING_GAPS_MIN_WORKOUTS = 6;
/** Cuántos de los últimos huecos son "lo reciente". */
export const GROWING_GAPS_RECENT_COUNT = 3;
/** La media reciente tiene que ser de al menos estos días... */
export const GROWING_GAPS_MIN_RECENT_DAYS = 4;
/** ...y al menos esta vez la media de los huecos anteriores. */
export const GROWING_GAPS_RATIO = 1.5;

export interface ClientWorkoutAlerts {
  daysSinceLastWorkout?: number | null;
  /** Días con un entreno cerrado en las últimas 12 semanas (D-fase7-9). */
  workoutDates?: readonly string[];
  /**
   * `true` si no entrenó en las últimas 12 semanas pero sí antes (D-fase7-9): sale como
   * "sin entrenar desde hace más de 12 semanas". Quien nunca entrenó no da aviso.
   */
  trainedBefore?: boolean;
  exerciseReplacement?: {
    /** `null` si no se encontró su nombre: la pantalla pone un texto traducido. */
    exerciseName: string | null;
    times: number;
  } | null;
}

export type CoachAlert =
  | { kind: 'noProgram'; clientId: string; clientName: string }
  | { kind: 'notTrained'; clientId: string; clientName: string; days: number | null }
  | { kind: 'lowCompliance'; clientId: string; clientName: string; percent: number }
  | {
      kind: 'growingGaps';
      clientId: string;
      clientName: string;
      recentDays: number;
      previousDays: number;
    }
  | {
      kind: 'exerciseChanged';
      clientId: string;
      clientName: string;
      exerciseName: string | null;
      times: number;
    }
  | { kind: 'endsSoon'; clientId: string; clientName: string; endsOn: string }
  | { kind: 'repeating'; clientId: string; clientName: string };

interface AlertClient {
  userId: string;
  displayName: string;
}

export interface CoachAlertOptions {
  /**
   * Flag `insights` encendido (D-fase7-4). Apagado, los avisos son los de D-128 y los
   * dos nuevos no se calculan.
   */
  insights?: boolean;
  /** Días de entreno de cada bloque (por id de bloque), del documento de la rutina. */
  trainingDaysByBlock?: ReadonlyMap<string, number>;
}

/**
 * Un aviso por cliente activo, como mucho (D-114, D-128, D-fase7-8):
 * 1. Sin rutina
 * 2. Sin entrenar desde hace 7 días o más
 * 3. Cumple poco su rutina (con `insights`)
 * 4. Entrena cada vez más espaciado (con `insights`)
 * 5. Cambió el mismo ejercicio 3 veces en 4 semanas
 * 6. Rutina terminada y repitiéndose
 * 7. Rutina a 7 días o menos de terminar
 *
 * Una rutina sin fecha de fin no da aviso (D-075), y quien tiene una próxima
 * asignada tampoco: ya está resuelto. Primero lo más urgente.
 */
export function coachAlerts(
  clients: readonly AlertClient[],
  routines: ReadonlyMap<string, ClientRoutines>,
  today: string,
  workoutAlerts?: ReadonlyMap<string, ClientWorkoutAlerts>,
  options: CoachAlertOptions = {},
): CoachAlert[] {
  const alerts: CoachAlert[] = [];
  for (const client of clients) {
    const own = routines.get(client.userId);
    const base = { clientId: client.userId, clientName: client.displayName };
    if (own !== undefined && own.next !== null) {
      continue;
    }
    const current = own?.current ?? null;
    if (current === null) {
      alerts.push({ kind: 'noProgram', ...base });
      continue;
    }

    const wAlerts = workoutAlerts?.get(client.userId);
    const days = wAlerts?.daysSinceLastWorkout ?? null;
    if (days !== null && days >= NOT_TRAINED_DAYS) {
      alerts.push({ kind: 'notTrained', ...base, days });
      continue;
    }
    if (days === null && wAlerts?.trainedBefore === true) {
      // Sin entrenos en las 12 semanas que se leen, pero con entrenos de antes (D-fase7-9).
      alerts.push({ kind: 'notTrained', ...base, days: null });
      continue;
    }

    if (options.insights === true) {
      const insight = insightAlert(current, wAlerts?.workoutDates ?? [], today, options);
      if (insight !== null) {
        alerts.push({ ...base, ...insight });
        continue;
      }
    }

    if (wAlerts?.exerciseReplacement) {
      alerts.push({
        kind: 'exerciseChanged',
        ...base,
        exerciseName: wAlerts.exerciseReplacement.exerciseName,
        times: wAlerts.exerciseReplacement.times,
      });
      continue;
    }

    const progress = routineProgress(current, today);
    if (progress === null) {
      continue;
    }
    if (progress.isRepeating) {
      alerts.push({ kind: 'repeating', ...base });
    } else if (progress.endsOn !== null && daysBetween(today, progress.endsOn) <= ENDS_SOON_DAYS) {
      alerts.push({ kind: 'endsSoon', ...base, endsOn: progress.endsOn });
    }
  }

  const urgency = {
    noProgram: 0,
    notTrained: 1,
    lowCompliance: 2,
    growingGaps: 3,
    exerciseChanged: 4,
    repeating: 5,
    endsSoon: 6,
  } as const;

  return alerts.sort(
    (a, b) => urgency[a.kind] - urgency[b.kind] || a.clientName.localeCompare(b.clientName),
  );
}

type InsightAlert =
  | { kind: 'lowCompliance'; percent: number }
  | { kind: 'growingGaps'; recentDays: number; previousDays: number };

/** Los dos avisos nuevos de D-fase7-8, el de cumplimiento primero. */
function insightAlert(
  program: ClientProgram,
  workoutDates: readonly string[],
  today: string,
  options: CoachAlertOptions,
): InsightAlert | null {
  // Los bloques de una rutina leída no traen sus días de entreno: salen del documento.
  // Un bloque desconocido vale 0 y no da objetivo (nunca un aviso inventado).
  const trainingDaysPerBlock = program.blocks.map(
    (block) => (block.id === null ? undefined : options.trainingDaysByBlock?.get(block.id)) ?? 0,
  );
  const result = compliance(workoutDates, program, today, LOW_COMPLIANCE_WEEKS, {
    trainingDaysPerBlock,
  });
  if (
    result !== null &&
    result.weeks.length === LOW_COMPLIANCE_WEEKS &&
    result.percent < LOW_COMPLIANCE_PERCENT
  ) {
    return { kind: 'lowCompliance', percent: result.percent };
  }

  if (new Set(workoutDates).size < GROWING_GAPS_MIN_WORKOUTS) {
    return null;
  }
  const gaps = trainingGaps(workoutDates, today);
  const recent = gaps.slice(-GROWING_GAPS_RECENT_COUNT);
  const previous = gaps.slice(0, -GROWING_GAPS_RECENT_COUNT);
  if (previous.length === 0) {
    return null;
  }
  const recentMean = mean(recent);
  const previousMean = mean(previous);
  if (
    recentMean >= GROWING_GAPS_MIN_RECENT_DAYS &&
    recentMean >= previousMean * GROWING_GAPS_RATIO
  ) {
    return {
      kind: 'growingGaps',
      recentDays: Math.round(recentMean),
      previousDays: Math.round(previousMean),
    };
  }
  return null;
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
