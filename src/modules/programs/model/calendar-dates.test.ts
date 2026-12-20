import { describe, expect, it } from 'vitest';

import { addDays, daysBetween, formatWeekdayName, localToday, weekdayIndex } from './calendar';
import { MONDAY, WEDNESDAY } from './calendar-test-data';

describe('fechas de calendario', () => {
  it('suma días y cruza meses y años', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2027-01-02', '2026-12-30')).toBe(-3);
  });

  it('"hoy" es la fecha del dispositivo, sin hora', () => {
    expect(localToday(new Date(2026, 10, 5, 23, 59))).toBe('2026-11-05');
  });

  it('el día de la semana va de lunes (0) a domingo (6), también antes de 1970', () => {
    expect(weekdayIndex(MONDAY)).toBe(0);
    expect(weekdayIndex(WEDNESDAY)).toBe(2);
    expect(weekdayIndex('2026-11-22')).toBe(6);
    expect(weekdayIndex('1969-12-31')).toBe(2);
  });

  it('el nombre del día sale en el idioma pedido, y vacío si la fecha no es válida', () => {
    expect(formatWeekdayName(WEDNESDAY, 'es').toLowerCase()).toBe('miércoles');
    expect(formatWeekdayName(WEDNESDAY, 'en').toLowerCase()).toBe('wednesday');
    expect(formatWeekdayName('', 'es')).toBe('');
  });

  it('una fecha mal escrita es un error', () => {
    expect(() => addDays('16/11/2026', 1)).toThrow();
  });
});
