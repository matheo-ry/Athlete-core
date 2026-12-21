// Fechas de calendario "AAAA-MM-DD", sin hora ni zona: se cuentan en días enteros con UTC
// para que los cambios de hora no muevan nada (como `programs/model/calendar-dates`).

const DAY_MS = 86_400_000;

function toDay(date: string): number {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (parts === null) {
    throw new Error('Invalid calendar date');
  }
  return Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) / DAY_MS;
}

export function addDays(date: string, days: number): string {
  return new Date((toDay(date) + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Días de una fecha a otra (negativo si la segunda es anterior). */
export function daysBetween(from: string, to: string): number {
  return toDay(to) - toDay(from);
}
