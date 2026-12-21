import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { changeSet } from '../model/active-workout';
import { workout } from '../model/active-workout-test-data';
import { useDiscardActiveWorkout, useSaveActiveWorkout } from './useActiveWorkout';

// Al cerrar, la copia del teléfono se borra DESPUÉS de encolar el cierre: si la cola
// falla, el entreno no se pierde.

const calls = vi.hoisted(() => ({
  order: [] as string[],
  enqueue: vi.fn(),
  remove: vi.fn(),
}));

vi.mock('@/core/native', () => ({
  getDeviceId: () => Promise.resolve('device-1'),
  userKey: (userId: string, key: string) => `${userId}.${key}`,
  getDeviceStore: () => ({
    write: () => Promise.resolve(true),
    read: () => Promise.resolve(null),
    remove: (key: string) => {
      calls.order.push('remove');
      return calls.remove(key) as Promise<void>;
    },
  }),
  getUploadQueue: () => ({
    enqueue: (...args: unknown[]) => {
      calls.order.push('enqueue');
      return calls.enqueue(...args) as Promise<void>;
    },
  }),
}));
vi.mock('@/core/auth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/core/tenancy', () => ({
  useTenancy: () => ({ tenant: { id: 't1', name: 'Iron Lab' } }),
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function closedWorkout() {
  const done = changeSet(workout(), 1, 1, { weightKg: 60, reps: 8 }, '2026-11-25T10:05:00.000Z');
  return { ...done, closedAt: '2026-11-25T10:30:00.000Z' };
}

describe('useSaveActiveWorkout · cerrar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calls.order.length = 0;
    calls.enqueue.mockResolvedValue(undefined);
    calls.remove.mockResolvedValue(undefined);
  });

  it('encola el cierre antes de borrar la copia del teléfono', async () => {
    const { result } = renderHook(() => useSaveActiveWorkout(), { wrapper });
    await result.current.mutateAsync(closedWorkout());
    expect(calls.order).toEqual(['enqueue', 'remove']);
  });

  it('si encolar falla, la copia del teléfono sigue ahí', async () => {
    calls.enqueue.mockRejectedValue(new Error('disk full'));
    const { result } = renderHook(() => useSaveActiveWorkout(), { wrapper });
    await expect(result.current.mutateAsync(closedWorkout())).rejects.toThrow('disk full');
    expect(calls.remove).not.toHaveBeenCalled();
  });
});

describe('useDiscardActiveWorkout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calls.order.length = 0;
    calls.enqueue.mockResolvedValue(undefined);
    calls.remove.mockResolvedValue(undefined);
  });

  it('encola el descarte antes de borrar la copia del teléfono', async () => {
    const { result } = renderHook(() => useDiscardActiveWorkout(), { wrapper });
    await result.current.mutateAsync(workout());
    expect(calls.order).toEqual(['enqueue', 'remove']);
  });

  it('si la cola falla, el entreno sigue en el teléfono', async () => {
    calls.enqueue.mockRejectedValue(new Error('unreadable'));
    const { result } = renderHook(() => useDiscardActiveWorkout(), { wrapper });
    await expect(result.current.mutateAsync(workout())).rejects.toThrow('unreadable');
    expect(calls.remove).not.toHaveBeenCalled();
  });
});
