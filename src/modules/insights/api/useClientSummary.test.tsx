import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useClientSummary } from './useClientSummary';

// "Reintentar" del resumen vuelve a pedir lo que falló: los entrenos y también los
// ejercicios, de los que salen los nombres de los récords y las notas.

const mocks = vi.hoisted(() => ({
  fetchSummaryWorkouts: vi.fn(),
  refetchExercises: vi.fn(),
}));

vi.mock('./summary-api', () => ({ fetchSummaryWorkouts: mocks.fetchSummaryWorkouts }));
vi.mock('@/core/tenancy', () => ({ useTenancy: () => ({ tenant: { id: 't1' } }) }));
vi.mock('@/modules/exercises', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useExerciseOptions: () => ({
    byId: new Map(),
    isPending: false,
    isError: true,
    refetch: mocks.refetchExercises,
  }),
}));
vi.mock('@/modules/programs', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  loadCurrentClientProgram: () => Promise.resolve(null),
  localToday: () => '2026-12-10',
}));
vi.mock('@/modules/workouts', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useClientHealthData: () => ({
    data: undefined,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useClientSummary · reintentar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchSummaryWorkouts.mockResolvedValue([]);
    mocks.refetchExercises.mockResolvedValue(undefined);
  });

  it('vuelve a pedir también las opciones de ejercicio', async () => {
    const { result } = renderHook(() => useClientSummary('c1'), { wrapper });
    await waitFor(() => {
      expect(result.current.workouts.isError).toBe(true);
    });

    act(() => {
      result.current.workouts.retry();
    });

    await waitFor(() => {
      expect(mocks.refetchExercises).toHaveBeenCalledTimes(1);
    });
    expect(mocks.fetchSummaryWorkouts).toHaveBeenCalledTimes(2);
  });
});
