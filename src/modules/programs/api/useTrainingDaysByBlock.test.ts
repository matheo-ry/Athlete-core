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

  it('cuenta los días de entreno de cada bloque, solo de las rutinas dadas', async () => {
    const inFilter = vi.fn();
    const result = {
      data: [{ block_id: 'b-1' }, { block_id: 'b-1' }, { block_id: 'b-1' }, { block_id: 'b-2' }],
      error: null,
    };
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: inFilter.mockResolvedValue(result),
    };
    vi.mocked(getSupabaseClient).mockReturnValue({ from: vi.fn(() => builder) } as never);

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
    expect(inFilter).toHaveBeenCalledWith('program_id', ['p-1', 'p-2']);
  });

  it('sin rutinas no consulta', async () => {
    const from = vi.fn();
    vi.mocked(getSupabaseClient).mockReturnValue({ from } as never);

    expect(await fetchTrainingDaysByBlock('t-1', [])).toEqual(new Map());
    expect(from).not.toHaveBeenCalled();
  });

  it('un error de la base de datos se lanza con su código', async () => {
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } }),
    };
    vi.mocked(getSupabaseClient).mockReturnValue({ from: vi.fn(() => builder) } as never);

    await expect(fetchTrainingDaysByBlock('t-1', [program('p-1')])).rejects.toThrow('42501');
  });
});
