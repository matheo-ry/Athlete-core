import { Preferences } from '@capacitor/preferences';
import type { z } from 'zod';

import { errorName, logger } from '../lib';
import { isNativeApp } from './platform';

// El almacén del teléfono (DECISIONES D-118): lo que tiene que seguir ahí
// aunque se quite la app de la multitarea o se apague el móvil. En la app
// instalada es `@capacitor/preferences`, que el sistema no borra; en el
// navegador (desarrollo y tests), el `localStorage` de siempre.
//
// Lo que se lee pasa siempre por un esquema Zod: lo guardado puede venir de una
// versión anterior de la app o estar dañado, y entonces se trata como si no
// hubiera nada.

const PREFIX = 'athlete-core.';

/** Lo mínimo que necesita el almacén. Los tests pasan uno en memoria. */
export interface KeyValueBackend {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

const nativeBackend: KeyValueBackend = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
  remove: (key) => Preferences.remove({ key }),
  keys: async () => (await Preferences.keys()).keys,
};

// En el navegador, en modo privado estricto, `localStorage` puede fallar: se
// comporta como un almacén vacío que no guarda nada, y el fallo se registra.
const browserBackend: KeyValueBackend = {
  get: (key) => Promise.resolve(safely('get', () => localStorage.getItem(key), null)),
  set: (key, value) =>
    Promise.resolve(safely('set', () => localStorage.setItem(key, value), undefined)),
  remove: (key) => Promise.resolve(safely('remove', () => localStorage.removeItem(key), undefined)),
  keys: () =>
    Promise.resolve(
      safely(
        'keys',
        () =>
          Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index) ?? ''),
        [],
      ),
    ),
};

// `warn` y no `error`: en modo privado falla en cada lectura y no es un fallo de
// la app que haya que mandar a Sentry. Solo el tipo del error: su texto (por
// ejemplo, el de `QuotaExceededError`) puede llevar la clave, con el id del
// usuario, y Sentry guarda los `warn` como migas de pan (D-pulido-core-2).
function safely<T>(action: string, run: () => T, fallback: T): T {
  try {
    return run();
  } catch (error) {
    logger.warn('Device store: browser storage unavailable', {
      action,
      errorName: errorName(error),
    });
    return fallback;
  }
}

/**
 * Lo que hay guardado, sin validar y sin perder la diferencia entre "no hay nada" y "no se pudo
 * leer": para quien no puede permitirse tratar un fallo de lectura como un valor vacío (la cola
 * de subidas: reescribirla sobre un fallo perdería todo lo pendiente).
 */
export type RawRead =
  | { status: 'missing' }
  | { status: 'ok'; value: unknown }
  /** El almacén falló al leer: lo guardado puede estar intacto. */
  | { status: 'unreadable' }
  /** Hay algo guardado que no es JSON: se devuelve tal cual. */
  | { status: 'corrupt'; raw: string };

export interface DeviceStore {
  /** Lo guardado con esa clave, validado; `null` si no hay nada o no es válido. */
  read<T>(key: string, schema: z.ZodType<T>): Promise<T | null>;
  /** Lo guardado, sin validar y distinguiendo "vacío", "no se pudo leer" y "dañado". */
  readRaw(key: string): Promise<RawRead>;
  /** Guarda un valor que se pueda pasar a JSON. Si el teléfono falla, lo registra y devuelve `false`. */
  write(key: string, value: unknown): Promise<boolean>;
  remove(key: string): Promise<void>;
  /** Borra todo lo de un usuario (lo guardado con `userKey`): al cerrar sesión a propósito. */
  removeUser(userId: string): Promise<void>;
}

/**
 * La clave de algo que es de un usuario. Todo lo personal se guarda así, para
 * poder borrarlo entero al cerrar sesión: en un móvil compartido, otra persona
 * no debe encontrarlo.
 */
export function userKey(userId: string, name: string): string {
  return `user.${userId}.${name}`;
}

export function createDeviceStore(backend: KeyValueBackend): DeviceStore {
  return {
    async read(key, schema) {
      let raw: string | null;
      try {
        raw = await backend.get(PREFIX + key);
      } catch (error) {
        logStoreError('read', error);
        return null;
      }
      if (raw === null) {
        return null;
      }
      const parsed = schema.safeParse(parseJson(raw));
      if (!parsed.success) {
        // Sin el contenido: puede llevar datos del usuario.
        logger.warn('Device store: discarded an invalid value', { key });
        return null;
      }
      return parsed.data;
    },
    async readRaw(key) {
      let raw: string | null;
      try {
        raw = await backend.get(PREFIX + key);
      } catch (error) {
        logStoreError('read', error);
        return { status: 'unreadable' };
      }
      if (raw === null) {
        return { status: 'missing' };
      }
      const value = parseJson(raw);
      return value === undefined ? { status: 'corrupt', raw } : { status: 'ok', value };
    },
    async write(key, value) {
      try {
        await backend.set(PREFIX + key, JSON.stringify(value));
        return true;
      } catch (error) {
        logStoreError('write', error);
        return false;
      }
    },
    async remove(key) {
      try {
        await backend.remove(PREFIX + key);
      } catch (error) {
        logStoreError('remove', error);
      }
    },
    async removeUser(userId) {
      const prefix = PREFIX + userKey(userId, '');
      try {
        const keys = (await backend.keys()).filter((key) => key.startsWith(prefix));
        await Promise.all(keys.map((key) => backend.remove(key)));
      } catch (error) {
        logStoreError('removeUser', error);
      }
    },
  };
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function logStoreError(action: string, error: unknown): void {
  // Solo el tipo del error, por lo mismo que en `safely` (D-pulido-core-2).
  logger.error('Device store failed', { action, errorName: errorName(error) });
}

let store: DeviceStore | null = null;

/** El almacén de este dispositivo: el del teléfono en la app y el del navegador fuera de ella. */
export function getDeviceStore(): DeviceStore {
  store ??= createDeviceStore(isNativeApp() ? nativeBackend : browserBackend);
  return store;
}
