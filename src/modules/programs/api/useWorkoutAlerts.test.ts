import { afterEach, describe, expect, it, vi } from 'vitest';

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

// Un constructor de consultas falso: apunta cada llamada y devuelve filas según la tabla
// y según sea la consulta de la ventana (gte) o la de los entrenos más viejos (lt).
function fakeSupabase(rows: { recent: unknown[]; older: unknown[] }) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const own: Call[] = [];
    const builder: Record<string, unknown> = {};
    for (const method of ['select', 'eq', 'not', 'in', 'gte', 'lt', 'order', 'limit', 'range']) {
      builder[method] = (...args: unknown[]) => {
        own.push({ table, method, args });
        calls.push({ table, method, args });
        return builder;
      };
    }
    builder.then = (resolve: (value: unknown) => void) => {
      const isOlder = own.some((call) => call.method === 'lt');
      const all = table !== 'workouts' ? [] : isOlder ? rows.older : rows.recent;
      // Como la API: con `.range()` devuelve solo esa página; sin él, corta en 1000 filas.
      const range = own.find((call) => call.method === 'range');
      const [from, to] = range === undefined ? [0, 999] : (range.args as [number, number]);
      resolve({ data: all.slice(from, to + 1), error: null });
    };
    return builder;
  };
  vi.mocked(getSupabaseClient).mockReturnValue({ from } as never);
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
      older: [{ client_id: 'bruno' }],
    });

    const result = await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', [
      'ana',
      'bruno',
      'carla',
    ]);

    expect(result.get('bruno')).toMatchObject({ daysSinceLastWorkout: null, trainedBefore: true });
    // Carla nunca ha entrenado: no sale nada (como antes).
    expect(result.has('carla')).toBe(false);
  });

  it('con todos entrenando en la ventana no busca entrenos más viejos', async () => {
    const calls = fakeSupabase({
      recent: [{ id: 'w1', client_id: 'ana', performed_on: '2026-12-04' }],
      older: [],
    });

    await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', ['ana']);

    expect(calls.some((call) => call.method === 'lt')).toBe(false);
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
    const ranges = calls.filter((call) => call.method === 'range').map((call) => call.args);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    // El orden es estable: por fecha y desempate por id.
    expect(calls.filter((call) => call.method === 'order').map((call) => call.args[0])).toEqual([
      'performed_on',
      'id',
      'performed_on',
      'id',
    ]);
  });

  it('una página justo llena pide otra y acaba con la vacía', async () => {
    const recent = Array.from({ length: 1000 }, (_, index) => ({
      id: `w-${index}`,
      client_id: 'ana',
      performed_on: '2026-12-05',
    }));
    const calls = fakeSupabase({ recent, older: [] });

    await fetchWorkoutAlertData('t-1', '2026-12-07', 'es', ['ana']);

    expect(calls.filter((call) => call.method === 'range')).toHaveLength(2);
  });
});
