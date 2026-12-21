import { QueryClient, dehydrate } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { createDeviceStore } from '@/core/native';

import { PERSISTED_MAX_AGE_MS, persistQueryCache, restoreQueryCache } from './query-persistence';

function memoryStore() {
  const data = new Map<string, string>();
  return createDeviceStore({
    get: (key) => Promise.resolve(data.get(key) ?? null),
    set: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      data.delete(key);
      return Promise.resolve();
    },
    keys: () => Promise.resolve([...data.keys()]),
  });
}

async function saveWith(store: ReturnType<typeof memoryStore>, now: number) {
  const before = new QueryClient();
  const stop = persistQueryCache(before, store, () => now);
  before.setQueryData(['programs', 'client-programs', 'tenant-1'], [{ id: 'program-1' }]);
  await vi.advanceTimersByTimeAsync(1000);
  stop();
}

describe('query cache persistence', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lo cargado vuelve al abrir la app otra vez', async () => {
    vi.useFakeTimers();
    const store = memoryStore();
    await saveWith(store, 1_000);

    const after = new QueryClient();
    await restoreQueryCache(after, store, 2_000);

    expect(after.getQueryData(['programs', 'client-programs', 'tenant-1'])).toEqual([
      { id: 'program-1' },
    ]);
  });

  it('al vaciar la caché (cerrar sesión) se guarda vacía', async () => {
    vi.useFakeTimers();
    const store = memoryStore();
    const client = new QueryClient();
    const stop = persistQueryCache(client, store, () => 1_000);
    client.setQueryData(['profile'], { name: 'x' });
    await vi.advanceTimersByTimeAsync(1000);
    client.clear();
    await vi.advanceTimersByTimeAsync(1000);
    stop();

    const after = new QueryClient();
    await restoreQueryCache(after, store, 2_000);

    expect(after.getQueryData(['profile'])).toBeUndefined();
  });

  it('lo guardado hace demasiado no se usa', async () => {
    vi.useFakeTimers();
    const store = memoryStore();
    await saveWith(store, 1_000);

    const after = new QueryClient();
    await restoreQueryCache(after, store, 1_000 + PERSISTED_MAX_AGE_MS + 1);

    expect(after.getQueryData(['programs', 'client-programs', 'tenant-1'])).toBeUndefined();
  });

  it('los flags guardados con la clave de antes del PR 5.8 se leen con la nueva (D-5.9-1)', async () => {
    const store = memoryStore();
    const old = new QueryClient();
    old.setQueryData(['flags', 'tenant-1'], ['programs', 'workouts']);
    await store.write('query-cache', { savedAt: 1_000, state: dehydrate(old) });

    const after = new QueryClient();
    await restoreQueryCache(after, store, 2_000);

    expect(after.getQueryData(['flags', 'tenant-1', 'member'])).toEqual(['programs', 'workouts']);
    expect(after.getQueryData(['flags', 'tenant-1'])).toBeUndefined();
  });

  it('una caché guardada con la forma equivocada se descarta sin romper el arranque', async () => {
    const store = memoryStore();
    // Pasa el esquema por fuera pero a una consulta le falta su estado.
    await store.write('query-cache', {
      savedAt: 1_000,
      state: { queries: [{ queryKey: ['x'], queryHash: '["x"]' }] },
    });
    const client = new QueryClient();

    await expect(restoreQueryCache(client, store, 2_000)).resolves.toBeUndefined();
    expect(client.getQueryCache().getAll()).toEqual([]);
  });

  it('si hydrate lanza, se borra la caché guardada y se sigue', async () => {
    const store = memoryStore();
    await store.write('query-cache', {
      savedAt: 1_000,
      state: { queries: [{ queryKey: ['x'], queryHash: '["x"]', state: { data: 1 } }] },
    });
    const client = new QueryClient();
    vi.spyOn(client.getQueryCache(), 'build').mockImplementation(() => {
      throw new Error('boom');
    });

    await expect(restoreQueryCache(client, store, 2_000)).resolves.toBeUndefined();

    expect(await store.read('query-cache', z.unknown())).toBeNull();
  });
});
