import type { Compliance } from '@/modules/programs';
import type { RawWorkout } from '@/modules/progress';

// Lo que entra y sale del resumen del cliente (D-fase7-10). Pesos siempre en kg: la
// conversión a lb se hace en la pantalla (AGENTS §4).

/** Un entreno como lo lee `progress`, más su nota de entreno (`workouts.note`). */
export type SummaryWorkout = RawWorkout & { note?: string | null };

export interface SummaryExercise {
  name: string;
  /** `weight_reps`, `bodyweight_reps`, `time` o `distance`. */
  measurement: string;
}

/** Peso corporal del cliente; solo lo lee el coach con el consentimiento de salud (D-126). */
export interface SummaryHealth {
  hasConsent: boolean;
  weights: readonly { measured_on: string; weight_kg: number }[];
}

export type RecordKind = 'maxWeight' | 'estimatedRm';

export interface SummaryRecord {
  workoutId: string;
  performedOn: string;
  exerciseId: string;
  exerciseName: string | null;
  kind: RecordKind;
  valueKg: number;
}

export type SummaryNote =
  | { kind: 'workout'; workoutId: string; performedOn: string; text: string }
  | {
      kind: 'day';
      workoutId: string;
      performedOn: string;
      exerciseId: string;
      exerciseName: string | null;
      text: string;
    };

export type SummaryWeight =
  | { hasConsent: false }
  | {
      hasConsent: true;
      latest: { measuredOn: string; weightKg: number } | null;
      /** Último menos el de hace unas 4 semanas; `null` si no hay con qué comparar. */
      changeKg: number | null;
    };

export interface SummaryFrequency {
  /** Media de días entre entrenos en las 4 últimas semanas; `null` con menos de 2 entrenos. */
  recentAverageGap: number | null;
  /** Lo mismo en las 4 semanas anteriores. */
  previousAverageGap: number | null;
}

export interface ClientSummary {
  compliance: Compliance | null;
  currentWeek: { done: number; target: number | null };
  lastWorkout: { performedOn: string; daysAgo: number } | null;
  frequency: SummaryFrequency;
  streak: { current: number; max: number; targetDays: number };
  records: SummaryRecord[];
  weight: SummaryWeight;
  notes: SummaryNote[];
}
