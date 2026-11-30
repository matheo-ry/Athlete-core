import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useClientToday } from './useClientToday';

interface FakeQuery {
  data: unknown;
  isError: boolean;
  isSuccess: boolean;
  refetch: () => Promise<unknown>;
}

const refetchPrograms = vi.fn(() => Promise.resolve());
let programsQuery: FakeQuery;

vi.mock('../api/useAssignments', () => ({
  useClientPrograms: () => programsQuery,
}));
vi.mock('../api/useProgram', () => ({
  useProgram: () => ({
    data: undefined,
    isError: false,
    isSuccess: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('../api/useSyncMissedDays', () => ({
  useSyncMissedDays: () => undefined,
}));

describe('useClientToday', () => {
  beforeEach(() => {
    refetchPrograms.mockClear();
  });

  it('sin datos y con la consulta en error, dice "error" y deja reintentar', () => {
    programsQuery = {
      data: undefined,
      isError: true,
      isSuccess: false,
      refetch: refetchPrograms,
    };
    const { result } = renderHook(() => useClientToday());

    expect(result.current.status).toBe('error');
    if (result.current.status === 'error') {
      result.current.retry();
    }
    expect(refetchPrograms).toHaveBeenCalledTimes(1);
  });

  it('mientras carga, dice "loading"', () => {
    programsQuery = { data: undefined, isError: false, isSuccess: false, refetch: refetchPrograms };
    const { result } = renderHook(() => useClientToday());

    expect(result.current.status).toBe('loading');
  });

  it('si falla una recarga pero hay copia guardada, usa la copia', () => {
    programsQuery = { data: [], isError: true, isSuccess: false, refetch: refetchPrograms };
    const { result } = renderHook(() => useClientToday());

    expect(result.current).toEqual({ status: 'none', next: null });
  });
});
