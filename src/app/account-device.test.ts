import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
  cancelAllLocalNotifications,
  clearSharedExports,
  createDeviceStore,
  createUploadQueue,
} from '@/core/native';
import { clearLastSpace, readLastSpace, rememberLastSpace } from '@/core/tenancy';

import { forgetDeletedAccount } from './account-device';

vi.mock('@/core/native', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  cancelAllLocalNotifications: vi.fn(() => Promise.resolve()),
  clearSharedExports: vi.fn(() => Promise.resolve()),
}));

const USER_ID = 'user-deleted';

function memoryStore() {
  const data = new Map<string, string>();
  const store = createDeviceStore({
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
  return { store, data };
}

describe('forgetDeletedAccount (D-fase4-9)', () => {
  it('vacía la cola de subida, la caché de consultas guardada y el último espacio', async () => {
    const { store, data } = memoryStore();
    const uploadQueue = createUploadQueue(store);
    await uploadQueue.enqueue(USER_ID, {
      id: 'workout-1',
      kind: 'workout',
      tenantId: 'tenant-1',
      tenantName: 'Iron Lab',
      payload: { sets: 3 },
    });
    await store.write('query-cache', { savedAt: 1, state: { queries: [], mutations: [] } });
    rememberLastSpace(USER_ID, 'tenant-1');

    await forgetDeletedAccount(USER_ID, { uploadQueue, deviceStore: store, clearLastSpace });

    expect(await uploadQueue.list(USER_ID)).toEqual([]);
    expect(await store.read('query-cache', z.unknown())).toBeNull();
    expect(readLastSpace(USER_ID)).toBeNull();
    expect(cancelAllLocalNotifications).toHaveBeenCalled();
    expect(clearSharedExports).toHaveBeenCalled();
    expect([...data.keys()].some((key) => key.includes(USER_ID))).toBe(false);
  });
});
