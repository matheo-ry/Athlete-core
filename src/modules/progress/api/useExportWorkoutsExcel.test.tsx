import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { logger } from '@/core/lib';

import { useExportWorkoutsExcel } from './useExportWorkoutsExcel';

const model = vi.hoisted(() => ({
  exportWorkoutsToExcel: vi.fn<() => Promise<'ok' | 'failed'>>(),
}));
vi.mock('../model/export-excel', () => model);
vi.mock('@/core/tenancy', () => ({ useTenancy: () => ({ tenant: null }) }));

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

describe('useExportWorkoutsExcel: registro de errores (AGENTS §4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('un fallo inesperado registra solo el mensaje, no el objeto de error entero', async () => {
    const error = Object.assign(new Error('boom'), { details: 'Key (client_id)=(abc) is bad' });
    model.exportWorkoutsToExcel.mockRejectedValue(error);
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const { result } = renderHook(() => useExportWorkoutsExcel(), { wrapper });

    await act(async () => {
      await result.current.exportExcel({
        clientId: null,
        workouts: [],
        exerciseOptionsById: new Map(),
        unit: 'kg',
      });
    });

    expect(errorSpy).toHaveBeenCalledWith('Error no controlado al exportar entrenos a Excel', {
      message: 'boom',
    });
  });
});
