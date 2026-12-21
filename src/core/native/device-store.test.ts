import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@capacitor/preferences', () => ({ Preferences: {} }));

const { createDeviceStore, getDeviceStore, userKey } = await import('./device-store');
const { logger } = await import('../lib');

const schema = z.object({ name: z.string() });

function setup() {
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

describe('readRaw', () => {
  it('distingue vacío, válido, dañado y fallo de lectura', async () => {
    const data = new Map<string, string>();
    let fail = false;
    const store = createDeviceStore({
      get: (key) =>
        fail ? Promise.reject(new Error('boom')) : Promise.resolve(data.get(key) ?? null),
      set: () => Promise.resolve(),
      remove: () => Promise.resolve(),
      keys: () => Promise.resolve([]),
    });

    expect(await store.readRaw('k')).toEqual({ status: 'missing' });
    data.set('athlete-core.k', '[1,2]');
    expect(await store.readRaw('k')).toEqual({ status: 'ok', value: [1, 2] });
    data.set('athlete-core.k', '{roto');
    expect(await store.readRaw('k')).toEqual({ status: 'corrupt', raw: '{roto' });
    fail = true;
    expect(await store.readRaw('k')).toEqual({ status: 'unreadable' });
  });
});

describe('device store', () => {
  it('guarda, lee y borra con el prefijo de la app', async () => {
    const { store, data } = setup();

    expect(await store.write('item', { name: 'Fuerza' })).toBe(true);
    expect([...data.keys()]).toEqual(['athlete-core.item']);
    expect(await store.read('item', schema)).toEqual({ name: 'Fuerza' });

    await store.remove('item');
    expect(await store.read('item', schema)).toBeNull();
  });

  it('lo que no pasa el esquema o no es JSON se trata como si no hubiera nada', async () => {
    const { store, data } = setup();
    data.set('athlete-core.old', JSON.stringify({ title: 'otra versión' }));
    data.set('athlete-core.broken', '{nope');

    expect(await store.read('old', schema)).toBeNull();
    expect(await store.read('broken', schema)).toBeNull();
  });

  it('si el teléfono falla al guardar, lo dice sin romper la app', async () => {
    const store = createDeviceStore({
      get: () => Promise.reject(new Error('disk')),
      set: () => Promise.reject(new Error('disk')),
      remove: () => Promise.reject(new Error('disk')),
      keys: () => Promise.reject(new Error('disk')),
    });

    expect(await store.write('item', { name: 'x' })).toBe(false);
    expect(await store.read('item', schema)).toBeNull();
    await expect(store.remove('item')).resolves.toBeUndefined();
    await expect(store.removeUser('user-1')).resolves.toBeUndefined();
  });

  it('al fallar el teléfono registra solo el tipo del error, no su texto con la clave', async () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const store = createDeviceStore({
      get: () => Promise.resolve(null),
      set: (key) => Promise.reject(new TypeError(`cannot write ${key}`)),
      remove: () => Promise.resolve(),
      keys: () => Promise.resolve([]),
    });

    await store.write(userKey('user-1', 'snapshot'), { name: 'x' });

    expect(error).toHaveBeenCalledWith('Device store failed', {
      action: 'write',
      errorName: 'TypeError',
    });
    expect(JSON.stringify(error.mock.calls)).not.toContain('user-1');
    error.mockRestore();
  });
});

describe('userKey y removeUser', () => {
  it('al cerrar sesión se borra todo lo del usuario y nada de los demás', async () => {
    const { store } = setup();
    await store.write(userKey('user-1', 'workouts.snapshot'), { name: 'a' });
    await store.write(userKey('user-1', 'upload-queue'), { name: 'b' });
    await store.write(userKey('user-10', 'upload-queue'), { name: 'c' });
    await store.write('query-cache', { name: 'd' });

    await store.removeUser('user-1');

    expect(await store.read(userKey('user-1', 'workouts.snapshot'), schema)).toBeNull();
    expect(await store.read(userKey('user-1', 'upload-queue'), schema)).toBeNull();
    expect(await store.read(userKey('user-10', 'upload-queue'), schema)).toEqual({ name: 'c' });
    expect(await store.read('query-cache', schema)).toEqual({ name: 'd' });
  });
});

describe('almacén del navegador', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('si localStorage falla, actúa como vacío y registra solo el tipo del error', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    // Como Chrome: el texto del error lleva la clave, con el id del usuario.
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => {
      throw new DOMException(`Access denied reading '${key}'`, 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key) => {
      throw new DOMException(
        `Setting the value of '${key}' exceeded the quota.`,
        'QuotaExceededError',
      );
    });

    const store = getDeviceStore();
    expect(await store.write(userKey('user-1', 'secret'), { name: 'Ana' })).toBe(true);
    expect(await store.read(userKey('user-1', 'other'), schema)).toBeNull();

    expect(warn).toHaveBeenCalledWith('Device store: browser storage unavailable', {
      action: 'set',
      errorName: 'QuotaExceededError',
    });
    expect(warn).toHaveBeenCalledWith('Device store: browser storage unavailable', {
      action: 'get',
      errorName: 'SecurityError',
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('user-1');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Ana');
  });
});
