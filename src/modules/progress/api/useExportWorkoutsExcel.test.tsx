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
const tenancy = vi.hoisted(() => ({ tenant: null as { id: string } | null }));
vi.mock('@/core/tenancy', () => ({ useTenancy: () => tenancy }));
const workoutsModule = vi.hoisted(() => ({
  fetchClientHealthData: vi.fn<() => Promise<never>>(),
}));
vi.mock('@/modules/workouts', () => ({
  clientHealthQueryKey: (tenantId: string, clientId: string) => ['health', tenantId, clientId],
  fetchClientHealthData: workoutsModule.fetchClientHealthData,
}));

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

describe('useExportWorkoutsExcel: registro de errores (AGENTS §4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    tenancy.tenant = null;
  });

  it('si fallan los datos de salud, avisa con solo el mensaje y exporta igualmente', async () => {
    tenancy.tenant = { id: 'tenant-1' };
    workoutsModule.fetchClientHealthData.mockRejectedValue(
      Object.assign(new Error('rls'), { details: 'Key (client_id)=(abc) is bad' }),
    );
    model.exportWorkoutsToExcel.mockResolvedValue('ok');
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const { result } = renderHook(() => useExportWorkoutsExcel(), { wrapper });

    await act(async () => {
      await result.current.exportExcel({
        clientId: 'client-1',
        workouts: [],
        exerciseOptionsById: new Map(),
        unit: 'kg',
      });
    });

    expect(warn).toHaveBeenCalledWith('No se pudieron obtener los datos de salud para el Excel', {
      errorName: 'Error',
    });
    expect(model.exportWorkoutsToExcel).toHaveBeenCalledTimes(1);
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
      errorName: 'Error',
    });
  });
});
