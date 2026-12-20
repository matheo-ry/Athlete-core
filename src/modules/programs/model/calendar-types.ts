// Tipos del calendario de una rutina asignada (D-075, D-125, D-139).

/** Lo que el calendario necesita de cada bloque. `laps` vacío = sin fin. */
export interface CalendarBlock {
  id: string | null;
  cycleDays: number;
  laps: number | null;
  trainingDaysCount?: number;
}

/** Las tres reglas del día saltado (D-125, D-139). */
export type MissedDayRule = 'lose' | 'recover' | 'shift';

export interface MissedDayRuleHistory {
  rule: MissedDayRule;
  startsOn: string;
}

export interface MissedDayRecord {
  id?: string;
  blockId?: string | null;
  programDayId?: string | null;
  dayNumber: number;
  missedOn: string;
}

export interface CalendarOptions {
  rules?: readonly MissedDayRuleHistory[];
  missedDays?: readonly MissedDayRecord[];
  /** Indica si un día de un bloque es de descanso. */
  isRestDay?: (blockIndex: number, dayNumber: number) => boolean;
  /** Para modo lista: número de entrenos completados (D-125). */
  completedWorkouts?: number;
  /** Días de entreno por bloque en modo lista. */
  trainingDaysPerBlock?: readonly number[];
}

/** Un bloque colocado en el calendario. `endsOn` vacío = se repite sin fin. */
export interface ScheduledBlock {
  /** Posición en la rutina, desde 0. */
  index: number;
  startsOn: string;
  endsOn: string | null;
  /** Días de la primera semana a medias de un bloque semanal (D-075). */
  partialDays: number;
}

export type CalendarPosition =
  | { status: 'upcoming'; startsOn: string }
  | {
      status: 'running';
      blockIndex: number;
      /** 0 = la semana a medias del principio; después, 1, 2… */
      lap: number;
      dayNumber: number;
      /** El último bloque terminó sus vueltas y se sigue repitiendo (D-075). */
      isRepeating: boolean;
      /** Si hoy toca recuperar un día faltado anterior (D-125). */
      isRecovery?: boolean;
      /** El número de día original que se recupera hoy. */
      recoveredDayNumber?: number;
    };
