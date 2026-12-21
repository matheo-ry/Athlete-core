import { afterEach, describe, expect, it, vi } from 'vitest';

import { logger } from '@/core/lib';
import { getSupabaseClient } from '@/core/supabase';

import { daysAgo, fetchWorkoutAlertData } from './useWorkoutAlerts';

vi.mock('@/core/supabase', () => ({
  getSupabaseClient: vi.fn(),
}));

interface Call {
  table: string;
  method: string;
  args: unknown[];
}

// Un constructor de consultas falso: apunta cada llamada y devuelve filas según la tabla.
// Los entrenos de la ventana salen de `recent`; los más viejos, de la función
// `clients_trained_before` (`older`, los ids de los clientes).
interface Rows {
  recent: unknown[];
  older: string[];
  replacements?: unknown[];
  exercises?: unknown[];
  exercisesError?: { code: string } | null;
}

function fakeSupabase(rows: Rows) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const builder: Record<string, unknown> = {};
    const own: Call[] = [];
    for (const method of ['select', 'eq', 'not', 'in', 'gte', 'lt', 'order', 'limit', 'range']) {
      builder[method] = (...args: unknown[]) => {
        own.push({ table, method, args });
        calls.push({ table, method, args });
        return builder;
      };
    }
    builder.then = (resolve: (value: unknown) => void) => {
      const all =
        table === 'workouts'
          ? rows.recent
          : table === 'workout_exercises'
            ? (rows.replacements ?? [])
            : (rows.exercises ?? []);
      if (table === 'exercises' && rows.exercisesError) {
        resolve({ data: null, error: rows.exercisesError });
        return;
      }
      // Como la API: con `.range()` devuelve solo esa página; sin él, corta en 1000 filas.
      const range = own.find((call) => call.method === 'range');
      const [start, end] = range === undefined ? [0, 999] : (range.args as [number, number]);
      resolve({ data: all.slice(start, end + 1), error: null });
    };
    return builder;
  };
  const rpc = (fn: string, args: unknown) => {
    calls.push({ table: 'rpc', method: fn, args: [args] });
    return Promise.resolve({ data: rows.older, error: null });
  };
  vi.mocked(getSupabaseClient).mockReturnValue({ from, rpc } as never);
  return calls;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv('TZ', 'Europe/Madrid');
});

describe('daysAgo', () => {
  it.each(['Europe/Madrid', 'America/New_York', 'Pacific/Auckland'])(
    'resta días de calendario en %s sin correrse un día',
    (zone) => {
      vi.stubEnv('TZ', zone);

      expect(daysAgo('2026-12-07', 28)).toBe('2026-11-09');
      expect(daysAgo('2026-03-02', 2)).toBe('2026-02-28');
    },
  );
});

describe('fetchWorkoutAlertData: ventana de 12 semanas (D-fase7-9)', () => {
  it('pide solo los entrenos cerrados de las últimas 12 semanas', async () => {
    const calls = fakeSupabase({ recent: [], older: [] });

    await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', []);

    const windowFilter = calls.find((call) => call.method === 'gte' && call.table === 'workouts');
    expect(windowFilter?.args).toEqual(['performed_on', '2026-09-14']);
    expect(calls.some((call) => call.method === 'not' && call.args[0] === 'closed_at')).toBe(true);
  });

  it('da por cliente los días desde el último entreno y las fechas de la ventana', async () => {
    fakeSupabase({
      recent: [
        { id: 'w2', client_id: 'ana', performed_on: '2026-12-04' },
        { id: 'w1', client_id: 'ana', performed_on: '2026-11-30' },
      ],
      older: [],
    });

    const result = await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', ['ana']);

    expect(result.get('ana')).toMatchObject({
      daysSinceLastWorkout: 3,
      workoutDates: ['2026-12-04', '2026-11-30'],
    });
  });

  it('quien no entrenó en la ventana pero sí antes sale como "entrenó antes"', async () => {
    fakeSupabase({
      recent: [{ id: 'w1', client_id: 'ana', performed_on: '2026-12-04' }],
      older: ['bruno', 'zoe'],
    });

    const result = await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', [
      'ana',
      'bruno',
      'carla',
    ]);

    expect(result.get('bruno')).toMatchObject({ daysSinceLastWorkout: null, trainedBefore: true });
    // Carla nunca ha entrenado: no sale nada (como antes). Zoe no está entre los clientes pedidos.
    expect(result.has('carla')).toBe(false);
    expect(result.has('zoe')).toBe(false);
  });

  it('pide a la base de datos una fila por cliente, sin tope de 500 ni listas de ids', async () => {
    // Antes: un cliente con años de historial ocupaba las 500 filas y los demás inactivos no salían.
    const calls = fakeSupabase({ recent: [], older: ['ana', 'bruno', 'carla'] });

    const result = await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', [
      'ana',
      'bruno',
      'carla',
    ]);

    expect([...result.keys()].sort()).toEqual(['ana', 'bruno', 'carla']);
    const rpcCall = calls.find((call) => call.table === 'rpc');
    expect(rpcCall).toEqual({
      table: 'rpc',
      method: 'clients_trained_before',
      args: [{ p_tenant: 't-1', p_before: '2026-09-14' }],
    });
    expect(calls.some((call) => call.method === 'limit')).toBe(false);
    expect(calls.some((call) => call.method === 'in' && call.args[0] === 'client_id')).toBe(false);
  });

  it('el aviso "entrenó antes" sale siempre, también con el flag insights apagado (D-128)', async () => {
    // El hook no mira el flag: `notTrained` es de D-128 y solo lowCompliance y growingGaps dependen de él.
    const calls = fakeSupabase({
      recent: [{ id: 'w1', client_id: 'ana', performed_on: '2026-12-04' }],
      older: ['bruno'],
    });

    const result = await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', ['ana', 'bruno']);

    expect(result.get('bruno')).toMatchObject({ trainedBefore: true });
    expect(calls.some((call) => call.table === 'rpc')).toBe(true);
  });

  it('con todos entrenando en la ventana no busca entrenos más viejos', async () => {
    const calls = fakeSupabase({
      recent: [{ id: 'w1', client_id: 'ana', performed_on: '2026-12-04' }],
      older: [],
    });

    await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', ['ana']);

    expect(calls.some((call) => call.table === 'rpc')).toBe(false);
  });
});

describe('fetchWorkoutAlertData: más de 1000 entrenos (la API corta en 1000 filas)', () => {
  it('lee todas las páginas: no pierde los entrenos más viejos', async () => {
    // 1500 entrenos de Ana en 12 semanas, del más nuevo al más viejo; el más viejo cae
    // en la segunda página.
    const recent = Array.from({ length: 1500 }, (_, index) => ({
      id: `w-${String(index).padStart(4, '0')}`,
      client_id: index === 1499 ? 'bruno' : 'ana',
      performed_on: index === 1499 ? '2026-09-20' : '2026-12-05',
    }));
    const calls = fakeSupabase({ recent, older: [] });

    const result = await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', ['ana', 'bruno']);

    expect(result.get('bruno')).toMatchObject({
      daysSinceLastWorkout: 78,
      workoutDates: ['2026-09-20'],
    });
    expect(result.get('ana')?.workoutDates).toHaveLength(1499);
    const ranges = calls
      .filter((call) => call.table === 'workouts' && call.method === 'range')
      .map((call) => call.args);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    // El orden es estable: por fecha y desempate por id.
    expect(
      calls
        .filter((call) => call.table === 'workouts' && call.method === 'order')
        .map((call) => call.args[0]),
    ).toEqual(['performed_on', 'id', 'performed_on', 'id']);
  });

  it('una página justo llena pide otra y acaba con la vacía', async () => {
    const recent = Array.from({ length: 1000 }, (_, index) => ({
      id: `w-${index}`,
      client_id: 'ana',
      performed_on: '2026-12-05',
    }));
    const calls = fakeSupabase({ recent, older: [] });

    await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', ['ana']);

    expect(
      calls.filter((call) => call.table === 'workouts' && call.method === 'range'),
    ).toHaveLength(2);
  });
});

describe('fetchWorkoutAlertData: cambios de ejercicio', () => {
  const swaps = (count: number, exercise = 'e-1') =>
    Array.from({ length: count }, (_, index) => ({
      workout_id: `w-${String(index).padStart(4, '0')}`,
      replaces_exercise_id: exercise,
      workouts: { client_id: index >= 1000 ? 'bruno' : 'ana', performed_on: '2026-12-01' },
    }));

  it('lee todas las páginas de cambios: con más de 1000 filas no pierde a los últimos clientes', async () => {
    // Bruno solo aparece pasada la fila 1000: sin paginar, el aviso de Bruno se perdería.
    const calls = fakeSupabase({ recent: [], older: [], replacements: swaps(1003) });

    const result = await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', []);

    expect(result.get('bruno')?.exerciseReplacement).toMatchObject({ times: 3 });
    const ranges = calls
      .filter((call) => call.table === 'workout_exercises' && call.method === 'range')
      .map((call) => call.args);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    expect(
      calls
        .filter((call) => call.table === 'workout_exercises' && call.method === 'order')
        .map((call) => call.args[0]),
    ).toEqual(['id', 'id']);
  });

  it('si fallan los nombres de los ejercicios el aviso sale igual, sin nombre', async () => {
    fakeSupabase({
      recent: [],
      older: [],
      replacements: swaps(3),
      exercisesError: { code: '500' },
    });
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);

    const result = await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', []);

    expect(result.get('ana')?.exerciseReplacement).toEqual({ exerciseName: null, times: 3 });
    expect(warn).toHaveBeenCalledWith(
      'Could not load exercise names for alerts',
      expect.objectContaining({ errorName: 'Unknown', code: '500' }),
    );
    warn.mockRestore();
  });

  it('pide los nombres de los ejercicios en lotes de 100 ids', async () => {
    const many = Array.from({ length: 250 }, (_, index) =>
      swaps(3, `e-${String(index)}`).map((row, i) => ({
        ...row,
        workout_id: `w-${String(index)}-${String(i)}`,
      })),
    ).flat();
    const calls = fakeSupabase({
      recent: [],
      older: [],
      replacements: many.map((row) => ({
        ...row,
        workouts: { client_id: 'ana', performed_on: '2026-12-01' },
      })),
    });

    await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', []);

    const sizes = calls
      .filter((call) => call.table === 'exercises' && call.method === 'in')
      .map((call) => (call.args[1] as string[]).length);
    expect(sizes).toEqual([100, 100, 50]);
  });
});
