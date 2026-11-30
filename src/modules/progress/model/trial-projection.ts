// Proyección prudente a 4 semanas para la pantalla de cierre de la prueba
// (D-fase5-15). Es una estimación, nunca una promesa (D-ideas-9): se extiende el
// progreso semanal observado y se limita a un 10 % de cambio en un mes.

export const PROJECTION_WEEKS = 4;

/** Cambio máximo en un mes: 10 % del último valor. */
export const MAX_MONTHLY_CHANGE = 0.1;

/** Puntos mínimos para proyectar (2 entrenos de ese ejercicio o 2 pesos). */
export const MIN_PROJECTION_POINTS = 2;

const MS_PER_DAY = 86_400_000;

const DAYS_PER_WEEK = 7;

export interface DatedValue {
  /** Fecha `YYYY-MM-DD`. */
  date: string;
  value: number;
}

export interface Projection {
  /** Último valor observado. */
  fromValue: number;
  /** Valor estimado dentro de 4 semanas, ya con el tope. */
  projectedValue: number;
  /** El ritmo observado daba otro valor y se ha recortado (al 10 % o, sin bajadas, al último). */
  isCapped: boolean;
}

export interface ProjectionOptions {
  /**
   * Si se puede proyectar una bajada. En el peso corporal sí (bajar puede ser el
   * objetivo); en la fuerza no: con tan pocos datos, una bajada es ruido.
   */
  allowDecline: boolean;
}

/** Días entre dos fechas `YYYY-MM-DD` (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / MS_PER_DAY);
}

/**
 * Proyección a 4 semanas, o null si no hay datos suficientes: menos de 2 puntos o
 * todos el mismo día (no se puede sacar un ritmo semanal).
 */
export function projectFourWeeks(
  points: readonly DatedValue[],
  { allowDecline }: ProjectionOptions,
): Projection | null {
  if (points.length < MIN_PROJECTION_POINTS) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last) return null;
  const days = daysBetween(first.date, last.date);
  if (days <= 0) return null;

  const weeklyChange = ((last.value - first.value) / days) * DAYS_PER_WEEK;
  const raw = last.value + weeklyChange * PROJECTION_WEEKS;
  const upper = last.value * (1 + MAX_MONTHLY_CHANGE);
  const lower = allowDecline ? last.value * (1 - MAX_MONTHLY_CHANGE) : last.value;
  const projectedValue = Math.min(upper, Math.max(lower, raw));

  return { fromValue: last.value, projectedValue, isCapped: projectedValue !== raw };
}
