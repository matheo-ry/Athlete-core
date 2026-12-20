import { describe, expect, it } from 'vitest';

import { calendarPosition, programEndsOn, scheduleBlocks } from './calendar';
import { MONDAY, weekly, cycle8 } from './calendar-test-data';

describe('las tres reglas del día saltado (D-125, D-139)', () => {
  // Lunes 16 es día 1 (entreno); martes 17 es día 2 (descanso); miércoles 18 es día 3 (entreno).
  // Jueves 19 es día 4 (descanso); viernes 20 es día 5 (entreno); sábado 21 y domingo 22 descanso.
  const isRest = (_b: number, day: number) => day === 2 || day === 4 || day === 6 || day === 7;

  describe('1. Se pierde (lose)', () => {
    it('Criterio 1: sin entrenar el lunes, el martes es descanso y el fin de bloque no cambia', () => {
      const blocks = [weekly(4)];
      const missedMonday = [{ dayNumber: 1, missedOn: '2026-11-16' }];
      const options = {
        rules: [{ rule: 'lose' as const, startsOn: '2026-11-16' }],
        missedDays: missedMonday,
        isRestDay: isRest,
      };

      // El martes toca lo del martes (descanso, día 2)
      const tuesdayPos = calendarPosition(blocks, MONDAY, '2026-11-17', null, options);
      expect(tuesdayPos).toMatchObject({
        status: 'running',
        dayNumber: 2,
        isRecovery: false,
      });

      // El final del bloque sigue siendo el 13 de diciembre
      expect(programEndsOn(blocks, MONDAY, null, options)).toBe('2026-12-13');
    });
  });

  describe('2. Se recupera en el siguiente descanso (recover)', () => {
    it('Criterio 2: tras faltar el lunes, el martes (descanso) sale con isRecovery: true y día 1', () => {
      const blocks = [weekly(4)];
      const missedMonday = [{ dayNumber: 1, missedOn: '2026-11-16' }];
      const options = {
        rules: [{ rule: 'recover' as const, startsOn: '2026-11-16' }],
        missedDays: missedMonday,
        isRestDay: isRest,
      };

      const tuesdayPos = calendarPosition(blocks, MONDAY, '2026-11-17', null, options);
      expect(tuesdayPos).toMatchObject({
        status: 'running',
        dayNumber: 1,
        isRecovery: true,
        recoveredDayNumber: 1,
      });

      // El miércoles toca el día 3 normal (entreno), no es recuperación
      const wednesdayPos = calendarPosition(blocks, MONDAY, '2026-11-18', null, options);
      expect(wednesdayPos).toMatchObject({
        status: 'running',
        dayNumber: 3,
        isRecovery: false,
      });

      // En 'recover', el fin de bloque no se retrasa
      expect(programEndsOn(blocks, MONDAY, null, options)).toBe('2026-12-13');
    });

    it('si faltan varios, se recuperan por orden en los descansos sucesivos', () => {
      const blocks = [weekly(4)];
      const missedDays = [
        { dayNumber: 1, missedOn: '2026-11-16' },
        { dayNumber: 3, missedOn: '2026-11-18' },
      ];
      const options = {
        rules: [{ rule: 'recover' as const, startsOn: '2026-11-16' }],
        missedDays,
        isRestDay: isRest,
      };

      // Martes 17 recupera el lunes 16 (día 1)
      const tue = calendarPosition(blocks, MONDAY, '2026-11-17', null, options);
      expect(tue).toMatchObject({ dayNumber: 1, isRecovery: true });

      // Jueves 19 recupera el miércoles 18 (día 3)
      const thu = calendarPosition(blocks, MONDAY, '2026-11-19', null, options);
      expect(thu).toMatchObject({ dayNumber: 3, isRecovery: true });
    });
  });

  describe('3. Se mueve todo (shift)', () => {
    it('Criterio 3: tras faltar un día, el ciclo se mueve 1 y el bloque termina un día más tarde', () => {
      // Ciclo de 8 días de Bruno
      const blocks = [cycle8(3)];
      const missedMonday = [{ dayNumber: 1, missedOn: '2026-11-16' }];
      const options = {
        rules: [{ rule: 'shift' as const, startsOn: '2026-11-16' }],
        missedDays: missedMonday,
      };

      // El martes toca lo del lunes (día 1)
      const tuesdayPos = calendarPosition(blocks, MONDAY, '2026-11-17', null, options);
      expect(tuesdayPos).toMatchObject({
        status: 'running',
        dayNumber: 1,
      });

      // 3 vueltas de 8 días = 24 días. Sin saltos terminaría el 9 de diciembre (startsOn + 23).
      // Con 1 día saltado, termina el 10 de diciembre (+1 día).
      const normalEndsOn = programEndsOn(blocks, MONDAY, null);
      const shiftedEndsOn = programEndsOn(blocks, MONDAY, null, options);
      expect(normalEndsOn).toBe('2026-12-09');
      expect(shiftedEndsOn).toBe('2026-12-10');
    });

    it('con varios bloques, se retrasa también el fin de cada bloque y el inicio del siguiente', () => {
      const blocks = [weekly(2), weekly(2)];
      const missedMonday = [{ dayNumber: 1, missedOn: '2026-11-16' }];
      const options = {
        rules: [{ rule: 'shift' as const, startsOn: '2026-11-16' }],
        missedDays: missedMonday,
      };

      const schedule = scheduleBlocks(blocks, MONDAY, null, options);
      // Bloque 1: dura 14 + 1 = 15 días: del 16 al 30 de nov
      expect(schedule[0]?.startsOn).toBe('2026-11-16');
      expect(schedule[0]?.endsOn).toBe('2026-11-30');

      // Bloque 2: empieza el 1 de dic en vez del 30 de nov
      expect(schedule[1]?.startsOn).toBe('2026-12-01');
    });

    it('una rutina próxima empieza en su fecha aunque la vigente se haya movido', () => {
      const currentBlocks = [weekly(2)];
      const options = {
        rules: [{ rule: 'shift' as const, startsOn: '2026-11-16' }],
        missedDays: [{ dayNumber: 1, missedOn: '2026-11-16' }],
      };

      // La vigente se mueve
      expect(programEndsOn(currentBlocks, MONDAY, null, options)).toBe('2026-11-30');

      // La próxima mantiene su startsOn asignado (D-125)
      const nextStartsOn = '2026-11-30';
      const nextBlocks = [weekly(null)];
      expect(scheduleBlocks(nextBlocks, nextStartsOn)[0]?.startsOn).toBe('2026-11-30');
    });
  });
});
