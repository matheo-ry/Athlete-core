import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchExercises, isExerciseInUse } from './exercises-api';

interface Call {
  table: string;
  steps: [string, unknown[]][];
}

// Un cliente de Supabase de mentira: cada consulta se resuelve con lo que diga `answer`.
const db = vi.hoisted(() => {
  const state: { calls: Call[]; answer: (call: Call) => unknown } = {
    calls: [],
    answer: () => ({}),
  };
  return state;
});

vi.mock('@/core/supabase', () => ({
  getSupabaseClient: () => ({
    from: (table: string) => {
      const call = { table, steps: [] as [string, unknown[]][] };
      db.calls.push(call);
      const builder: Record<string, unknown> = {
        then: (resolve: (value: unknown) => unknown) => resolve(db.answer(call)),
      };
      for (const name of ['select', 'eq', 'order', 'range', 'or']) {
        builder[name] = (...args: unknown[]) => {
          call.steps.push([name, args]);
          return builder;
        };
      }
      return builder;
    },
  }),
}));
vi.mock('../model/exercise-schema', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  parseExercises: (rows: unknown[]) => rows,
}));

const rows = (count: number, offset = 0) =>
  Array.from({ length: count }, (_, index) => ({ id: `e-${String(offset + index)}` }));

describe('fetchExercises', () => {
  beforeEach(() => {
    db.calls.length = 0;
  });

  it('lee por páginas: con más de 1.000 ejercicios (archivados incluidos) no se corta', async () => {
    db.answer = (call: Call) => {
      const range = call.steps.find(([name]) => name === 'range')?.[1] as [number, number];
      return { data: range[0] === 0 ? rows(1000) : rows(300, 1000), error: null };
    };

    const result = (await fetchExercises('t1')) as unknown[];

    expect(result).toHaveLength(1300);
    expect(db.calls).toHaveLength(2);
    // Orden estable entre páginas: desempate por id.
    expect(db.calls[0]?.steps.filter(([name]) => name === 'order')).toHaveLength(2);
  });

  it('con menos de una página, una sola consulta', async () => {
    db.answer = () => ({ data: rows(5), error: null });
    expect(await fetchExercises('t1')).toHaveLength(5);
    expect(db.calls).toHaveLength(1);
  });
});

describe('isExerciseInUse', () => {
  beforeEach(() => {
    db.calls.length = 0;
  });

  function counts(inPrograms: number, inWorkouts: number) {
    db.answer = (call: Call) => ({
      count: call.table === 'program_day_exercises' ? inPrograms : inWorkouts,
      error: null,
    });
  }

  it('un ejercicio que solo está en entrenos (hecho o cambiado) también está en uso', async () => {
    counts(0, 2);
    expect(await isExerciseInUse('e-1')).toBe(true);
    const workouts = db.calls.find((call) => call.table === 'workout_exercises');
    expect(workouts?.steps.find(([name]) => name === 'or')?.[1]).toEqual([
      'exercise_id.eq.e-1,replaces_exercise_id.eq.e-1',
    ]);
  });

  it('en una rutina, en uso; en ninguna parte, no', async () => {
    counts(1, 0);
    expect(await isExerciseInUse('e-1')).toBe(true);
    counts(0, 0);
    expect(await isExerciseInUse('e-1')).toBe(false);
  });

  it('si falla una consulta, lanza (no dice "libre")', async () => {
    db.answer = (call: Call) =>
      call.table === 'workout_exercises'
        ? { count: null, error: { code: '500' } }
        : { count: 0, error: null };
    await expect(isExerciseInUse('e-1')).rejects.toThrow('Could not check exercise use');
  });
});
