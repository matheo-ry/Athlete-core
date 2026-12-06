// Cómo va una prueba gratuita: "quedan N días" en la lista del coach (PR 5.7)
// y en el inicio del cliente, y si ya terminó (PR 5.8). Lógica pura. La base de datos guarda el fin de la prueba en UTC; los días se
// cuentan en la zona del usuario (AGENTS §4): por días del calendario, para que
// el número no cambie a mitad del día.

export type TrialStatus =
  | { kind: 'none' }
  | { kind: 'trial'; daysLeft: number }
  /** La fecha de borrado, si la hay, la da `get_trial_summary` (`purge_at`, PR 5.5). */
  | { kind: 'ended' };

const DAY_MS = 24 * 60 * 60 * 1000;

/** El día del calendario de un instante en una zona, como milisegundos de su medianoche UTC. */
function calendarDay(instant: number, timeZone: string | undefined): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(instant));
  const part = (type: 'year' | 'month' | 'day') =>
    Number(parts.find((item) => item.type === type)?.value ?? Number.NaN);
  return Date.UTC(part('year'), part('month') - 1, part('day'));
}

/**
 * Cómo va la prueba de un cliente. `daysLeft` son los días del calendario que
 * faltan hasta el día en que acaba (0 = acaba hoy). `timeZone` sin dar es la
 * del dispositivo.
 */
export function trialStatus(
  trialEndsAt: string | null,
  now: number,
  timeZone?: string,
): TrialStatus {
  if (trialEndsAt === null) {
    return { kind: 'none' };
  }
  const ends = Date.parse(trialEndsAt);
  if (!Number.isFinite(ends) || ends <= now) {
    return { kind: 'ended' };
  }
  const daysLeft = Math.round((calendarDay(ends, timeZone) - calendarDay(now, timeZone)) / DAY_MS);
  return { kind: 'trial', daysLeft: Math.max(0, daysLeft) };
}
