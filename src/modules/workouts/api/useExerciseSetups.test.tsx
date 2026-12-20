import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { logger } from '@/core/lib';

import { useExerciseSetups } from './useExerciseSetups';

vi.mock('@/core/auth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
vi.mock('@/core/tenancy', () => ({
  useTenancy: () => ({ tenant: { id: 'tenant-1', name: 'Iron Lab' } }),
}));
vi.mock('@/core/native', () => ({
  getUploadQueue: () => ({ enqueue: vi.fn().mockResolvedValue(undefined) }),
}));

const api = vi.hoisted(() => ({
  fetchMySetups: vi.fn(),
  readOfflineSetups: vi.fn(),
  saveClientSetup: vi.fn(),
  writeOfflineSetups: vi.fn(),
}));
vi.mock('./setups-api', () => api);

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useExerciseSetups: los fallos de red no se pierden en silencio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.readOfflineSetups.mockResolvedValue({ 'ex-1': 'banco 3' });
    api.writeOfflineSetups.mockResolvedValue(undefined);
    vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
  });

  it('si no se pueden cargar, usa la copia del dispositivo y lo registra', async () => {
    api.fetchMySetups.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useExerciseSetups(), { wrapper });

    await waitFor(() => {
      expect(result.current.getSetup('ex-1')).toBe('banco 3');
    });
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Could not load'), {
      errorName: 'Error',
    });
  });

  it('si no se puede subir ahora, queda en la cola y lo registra', async () => {
    api.fetchMySetups.mockResolvedValue({});
    api.saveClientSetup.mockRejectedValue(new Error('timeout'));
    const { result } = renderHook(() => useExerciseSetups(), { wrapper });
    await waitFor(() => {
      expect(result.current.isPending).toBe(false);
    });

    await act(async () => {
      await result.current.saveSetup('ex-1', ' nuevo ');
    });

    expect(api.writeOfflineSetups).toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Could not upload'), {
      errorName: 'Error',
    });
  });
});
