// Fechas de calendario "AAAA-MM-DD", sin hora ni zona (D-082): se cuentan en
// días enteros con UTC para que los cambios de hora no muevan nada.

const DAY_MS = 86_400_000;
export const WEEK = 7;

function toDayNumber(date: string): number {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (parts === null) {
    throw new Error('Invalid calendar date');
  }
  return Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) / DAY_MS;
}

function fromDayNumber(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** Suma días a una fecha "AAAA-MM-DD". */
export function addDays(date: string, days: number): string {
  return fromDayNumber(toDayNumber(date) + days);
}

/** Días de una fecha a otra (negativo si la segunda es anterior). */
export function daysBetween(from: string, to: string): number {
  return toDayNumber(to) - toDayNumber(from);
}

/** La fecha de hoy en el dispositivo, "AAAA-MM-DD". */
export function localToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${String(now.getFullYear())}-${month}-${day}`;
}

/** Lunes = 0 … domingo = 6. */
export function weekdayIndex(date: string): number {
  // El 1 de enero de 1970 fue jueves (3).
  return (((toDayNumber(date) + 3) % WEEK) + WEEK) % WEEK;
}

/** Nombre del día de la semana en minúsculas en el idioma del usuario ("martes", "Tuesday"). */
export function formatWeekdayName(date: string, language: string): string {
  const parts = date.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) {
    return '';
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  const name = new Intl.DateTimeFormat(language, { weekday: 'long', timeZone: 'UTC' }).format(d);
  return language.startsWith('es') ? name.toLowerCase() : name;
}
