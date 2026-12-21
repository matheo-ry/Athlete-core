import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getSupabaseClient } from '@/core/supabase';

import type { ClientProgram } from '../model/assignments';
import { fetchTrainingDaysByBlock } from './useTrainingDaysByBlock';

vi.mock('@/core/supabase', () => ({
  getSupabaseClient: vi.fn(),
}));

function program(id: string): ClientProgram {
  return {
    id,
    name: id,
    clientId: 'c-1',
    startsOn: '2026-11-02',
    endedAt: null,
    mode: 'calendar',
    startBlockId: null,
    blocks: [],
  };
}

describe('fetchTrainingDaysByBlock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // Un constructor de consultas falso que sirve las filas por páginas, como la API.
  function fakeDays(rows: { block_id: string }[]) {
    const ranges: [number, number][] = [];
    const builder: Record<string, unknown> = {};
    for (const method of ['select', 'eq', 'in', 'order']) {
      builder[method] = vi.fn(() => builder);
    }
    builder.range = vi.fn((from: number, to: number) => {
      ranges.push([from, to]);
      return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
    });
    vi.mocked(getSupabaseClient).mockReturnValue({ from: vi.fn(() => builder) } as never);
    return { builder, ranges };
  }

  it('cuenta los días de entreno de cada bloque, solo de las rutinas dadas', async () => {
    const { builder } = fakeDays([
      { block_id: 'b-1' },
      { block_id: 'b-1' },
      { block_id: 'b-1' },
      { block_id: 'b-2' },
    ]);

    const counts = await fetchTrainingDaysByBlock('t-1', [
      program('p-1'),
      program('p-1'),
      program('p-2'),
    ]);

    expect(counts).toEqual(
      new Map([
        ['b-1', 3],
        ['b-2', 1],
      ]),
    );
    expect(builder.eq).toHaveBeenCalledWith('kind', 'training');
    expect(builder.in).toHaveBeenCalledWith('program_id', ['p-1', 'p-2']);
    expect(builder.order).toHaveBeenCalledWith('id', { ascending: true });
  });

  it('con cientos de rutinas pide los días en lotes de 100 ids (más ids dan 414 en la URL)', async () => {
    const { builder } = fakeDays([{ block_id: 'b-1' }]);
    const programs = Array.from({ length: 250 }, (_, index) => program(`p-${String(index)}`));

    await fetchTrainingDaysByBlock('t-1', programs);

    const sizes = vi
      .mocked(builder.in as (...args: unknown[]) => unknown)
      .mock.calls.map((args) => (args[1] as string[]).length);
    expect(sizes).toEqual([100, 100, 50]);
  });

  it('con más de 1000 días lee todas las páginas (la API corta en 1000)', async () => {
    const rows = Array.from({ length: 1500 }, () => ({ block_id: 'b-1' }));
    const { ranges } = fakeDays(rows);

    const counts = await fetchTrainingDaysByBlock('t-1', [program('p-1')]);

    expect(counts.get('b-1')).toBe(1500);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it('sin rutinas no consulta', async () => {
    const from = vi.fn();
    vi.mocked(getSupabaseClient).mockReturnValue({ from } as never);

    expect(await fetchTrainingDaysByBlock('t-1', [])).toEqual(new Map());
    expect(from).not.toHaveBeenCalled();
  });

  it('un error de la base de datos se lanza con su código', async () => {
    const builder: Record<string, unknown> = {};
    for (const method of ['select', 'eq', 'in', 'order']) {
      builder[method] = vi.fn(() => builder);
    }
    builder.range = vi.fn(() => Promise.resolve({ data: null, error: { code: '42501' } }));
    vi.mocked(getSupabaseClient).mockReturnValue({ from: vi.fn(() => builder) } as never);

    await expect(fetchTrainingDaysByBlock('t-1', [program('p-1')])).rejects.toThrow('42501');
  });
});
