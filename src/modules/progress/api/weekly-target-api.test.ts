import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CurrentClientProgram } from '@/modules/programs';

import { fetchWeeklyTarget } from './weekly-target-api';

const programs = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('@/modules/programs', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  loadCurrentClientProgram: programs.load,
}));

// Rutina semanal con 3 días de entreno y 4 de descanso. Los días del documento son lo
// único que dice cuántos entrenos pide: los bloques cargados no traen `trainingDaysCount`.
function current(training: number, rest: number, overrides = {}): CurrentClientProgram {
  const days = [
    ...Array.from({ length: training }, () => ({ kind: 'training' })),
    ...Array.from({ length: rest }, () => ({ kind: 'rest' })),
  ];
  return {
    program: {
      id: 'p1',
      name: 'Rutina',
      clientId: 'c1',
      startsOn: '2026-11-02',
      startBlockId: null,
      mode: 'calendar',
      endedAt: null,
      blocks: [{ id: 'b1', cycleDays: training + rest, laps: null }],
      ...overrides,
    },
    document: { blocks: [{ days }] },
  } as unknown as CurrentClientProgram;
}

describe('fetchWeeklyTarget', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 27, 12, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saca los días de entreno del documento de la rutina', async () => {
    programs.load.mockResolvedValue(current(3, 4));
    expect(await fetchWeeklyTarget(new QueryClient(), 't1', 'c1')).toBe(3);
  });

  it('pide la rutina de ese cliente (el coach lee las de todos)', async () => {
    programs.load.mockResolvedValue(current(3, 4));
    await fetchWeeklyTarget(new QueryClient(), 't1', 'c1');
    expect(programs.load).toHaveBeenCalledWith(expect.anything(), 't1', '2026-11-27', 'c1');
  });

  it('da null sin rutina en curso', async () => {
    programs.load.mockResolvedValue(null);
    expect(await fetchWeeklyTarget(new QueryClient(), 't1', 'c1')).toBeNull();
  });
});
