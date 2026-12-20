import type { CalendarBlock } from './calendar';

// Datos inventados que comparten los tests del calendario.

// 2026-11-16 es lunes; 2026-11-18, miércoles.
export const MONDAY = '2026-11-16';
export const WEDNESDAY = '2026-11-18';

export const weekly = (laps: number | null, id: string | null = null): CalendarBlock => ({
  id,
  cycleDays: 7,
  laps,
});
export const cycle8 = (laps: number | null, id: string | null = null): CalendarBlock => ({
  id,
  cycleDays: 8,
  laps,
});
