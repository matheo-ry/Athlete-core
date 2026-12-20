import { describe, expect, it } from 'vitest';

import type { TargetProgram } from './training-target';
import { compliance, mondayOf, trainingGaps, weeklyTarget } from './training-target';

// 2026-11-02 es lunes. Todas las fechas son de calendario ("AAAA-MM-DD"), sin hora.
const START = '2026-11-02';
const MON = (weeksAfter: number) => {
  const date = new Date(Date.UTC(2026, 10, 2 + weeksAfter * 7));
  return date.toISOString().slice(0, 10);
};

function program(overrides: Partial<TargetProgram> = {}): TargetProgram {
  return {
    startsOn: START,
    startBlockId: null,
    mode: 'calendar',
    endedAt: null,
    blocks: [{ id: 'b1', cycleDays: 7, laps: null, trainingDaysCount: 4 }],
    ...overrides,
  };
}

describe('weeklyTarget', () => {
  it('pide 4 a una rutina semanal de 4 días de entreno', () => {
    expect(weeklyTarget(program(), MON(1))).toBe(4);
  });

  it('pide 4 a un ciclo de 8 días con 5 de entreno', () => {
    const p = program({ blocks: [{ id: 'b', cycleDays: 8, laps: null, trainingDaysCount: 5 }] });
    expect(weeklyTarget(p, MON(1))).toBe(4);
  });

  it('pide 2 a un ciclo de 3 días con 1 de entreno', () => {
    const p = program({ blocks: [{ id: 'b', cycleDays: 3, laps: null, trainingDaysCount: 1 }] });
    expect(weeklyTarget(p, MON(1))).toBe(2);
  });

  it('no pasa de 7 ni baja de 1', () => {
    const many = program({ blocks: [{ id: 'b', cycleDays: 1, laps: null, trainingDaysCount: 1 }] });
    const few = program({ blocks: [{ id: 'b', cycleDays: 30, laps: null, trainingDaysCount: 1 }] });
    expect(weeklyTarget(many, MON(1))).toBe(7);
    expect(weeklyTarget(few, MON(1))).toBe(1);
  });

  it('no cuenta una semana anterior al inicio de la rutina', () => {
    expect(weeklyTarget(program(), MON(-1))).toBeNull();
  });

  it('no cuenta una semana posterior al final de una rutina terminada', () => {
    const ended = program({ endedAt: `${MON(2)}T10:00:00Z` });
    expect(weeklyTarget(ended, MON(2))).toBe(4);
    expect(weeklyTarget(ended, MON(3))).toBeNull();
  });

  it('no cuenta un bloque sin días de entreno conocidos', () => {
    const p = program({ blocks: [{ id: 'b', cycleDays: 7, laps: null }] });
    expect(weeklyTarget(p, MON(1))).toBeNull();
  });

  it('usa los días de entreno que dé quien llama si el bloque no los trae', () => {
    const p = program({ blocks: [{ id: 'b', cycleDays: 7, laps: null }] });
    expect(weeklyTarget(p, MON(1), { trainingDaysPerBlock: [3] })).toBe(3);
  });

  it('toma el bloque en curso el lunes', () => {
    const p = program({
      blocks: [
        { id: 'a', cycleDays: 7, laps: 2, trainingDaysCount: 3 },
        { id: 'b', cycleDays: 7, laps: null, trainingDaysCount: 5 },
      ],
    });
    expect(weeklyTarget(p, MON(1))).toBe(3);
    expect(weeklyTarget(p, MON(2))).toBe(5);
  });

  it('en modo lista el bloque avanza por entrenos hechos', () => {
    const p = program({
      mode: 'list',
      blocks: [
        { id: 'a', cycleDays: 7, laps: 1, trainingDaysCount: 3 },
        { id: 'b', cycleDays: 7, laps: null, trainingDaysCount: 5 },
      ],
      workouts: [
        { performedOn: '2026-11-02' },
        { performedOn: '2026-11-03' },
        { performedOn: '2026-11-04' },
      ],
    });
    expect(weeklyTarget(p, MON(1))).toBe(5);
  });
});

describe('compliance', () => {
  // Hoy: jueves de la semana 5 (la semana en curso no cuenta).
  const today = '2026-12-10';
  const week = (n: number, offset: number) => {
    const date = new Date(Date.UTC(2026, 10, 2 + n * 7 + offset));
    return date.toISOString().slice(0, 10);
  };

  it('cuenta las últimas 4 semanas completas', () => {
    // Semanas 1..4 (la 5 es la actual): 4, 2, 4 y 0 días entrenados.
    const dates = [
      ...[0, 1, 2, 3].map((o) => week(1, o)),
      ...[0, 2].map((o) => week(2, o)),
      ...[0, 1, 2, 3].map((o) => week(3, o)),
    ];
    const result = compliance(dates, program(), today);
    expect(result).toMatchObject({ done: 10, target: 16, percent: 63 });
    expect(result?.weeks).toHaveLength(4);
  });

  it('no pasa del objetivo: seis entrenos con objetivo 4 cuentan 4', () => {
    const dates = [0, 1, 2, 3, 4, 5].map((o) => week(4, o));
    const result = compliance(dates, program(), today, 1);
    expect(result).toMatchObject({ done: 4, target: 4, percent: 100 });
  });

  it('dos entrenos el mismo día cuentan uno', () => {
    const result = compliance([week(4, 0), week(4, 0)], program(), today, 1);
    expect(result?.done).toBe(1);
  });

  it('la semana en curso no cuenta', () => {
    const dates = [0, 1, 2, 3].map((o) => week(5, o));
    expect(compliance(dates, program(), today, 1)?.done).toBe(0);
  });

  it('un día faltado no suma', () => {
    const p = program({
      missedDays: [{ dayNumber: 2, missedOn: week(4, 1) }],
    });
    const result = compliance([week(4, 0)], p, today, 1);
    expect(result?.done).toBe(1);
  });

  it('solo cuenta las semanas con objetivo', () => {
    const p = program({ startsOn: week(3, 0) });
    const result = compliance([], p, today, 4);
    expect(result?.weeks.map((w) => w.monday)).toEqual([week(3, 0), week(4, 0)]);
  });

  it('da null si ninguna semana tiene objetivo', () => {
    expect(compliance([], program({ startsOn: week(5, 0) }), today)).toBeNull();
  });
});

describe('trainingGaps', () => {
  it('da los huecos entre días distintos y el de hoy desde el último', () => {
    expect(
      trainingGaps(['2026-12-01', '2026-12-04', '2026-12-04', '2026-12-05'], '2026-12-10'),
    ).toEqual([3, 1, 5]);
  });

  it('da vacío sin entrenos', () => {
    expect(trainingGaps([], '2026-12-10')).toEqual([]);
  });

  it('con un solo entreno, solo el hueco hasta hoy', () => {
    expect(trainingGaps(['2026-12-08'], '2026-12-10')).toEqual([2]);
  });
});

describe('mondayOf', () => {
  it('devuelve el lunes de la semana ISO, sin desfase por zona horaria', () => {
    expect(mondayOf('2026-11-08')).toBe('2026-11-02');
    expect(mondayOf('2026-11-02')).toBe('2026-11-02');
  });
});
