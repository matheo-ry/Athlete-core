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
    for (const method of ['select', 'eq', 'not', 'in', 'gte', 'lt', 'order', 'limit']) {
      builder[method] = (...args: unknown[]) => {
        own.push({ table, method, args });
        calls.push({ table, method, args });
        return builder;
      };
    }
    builder.then = (resolve: (value: unknown) => void) => {
      const isOlder = own.some((call) => call.method === 'lt');
      const data = table !== 'workouts' ? [] : isOlder ? rows.older : rows.recent;
      resolve({ data, error: null });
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
