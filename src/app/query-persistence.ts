import { dehydrate, hashKey, hydrate } from '@tanstack/react-query';
import type { DehydratedState, QueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { errorName, logger } from '@/core/lib';
import { getDeviceStore } from '@/core/native';
import type { DeviceStore } from '@/core/native';

// En la app del móvil, lo ya cargado sigue ahí al volver a abrirla sin
// conexión, aunque se haya quitado de la multitarea o apagado el móvil
// (DECISIONES D-061 y D-118): los espacios, los flags, la marca, la rutina…
// Se guarda en el almacén del teléfono y se recupera antes de pintar la primera
// pantalla. Con conexión, cada pantalla lo vuelve a pedir como siempre.
//
// Al cerrar sesión, `core/tenancy` vacía la caché y aquí se guarda vacía: no
// queda nada del usuario anterior. En el navegador no se usa (todo sigue igual).

const KEY = 'query-cache';
/** Lo guardado hace más de esto ya no sirve: mejor pedirlo otra vez. */
export const PERSISTED_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 1000;

// Lo que `hydrate` necesita de cada consulta: su clave, su hash y su estado. Con menos, en
// vez de ignorarla se rompería al arrancar.
const dehydratedStateSchema = z.custom<DehydratedState>(
  (value) =>
    z
      .object({
        queries: z.array(
          z.object({
            queryKey: z.array(z.unknown()),
            queryHash: z.string(),
            state: z.looseObject({}),
          }),
        ),
      })
      .safeParse(value).success,
);

const persistedSchema = z.object({
  savedAt: z.number(),
  state: dehydratedStateSchema,
});

/** Borra la caché guardada en el teléfono (tras borrar la cuenta, D-fase4-9). */
export async function clearPersistedQueryCache(
  store: DeviceStore = getDeviceStore(),
): Promise<void> {
  await store.remove(KEY);
}

/**
 * La clave de los flags pasó de `['flags', tenantId]` a `['flags', tenantId, acceso]`
 * (PR 5.8, D-5.8-6). Lo guardado por una versión anterior se pasa a la clave nueva
 * como `'member'`: si no, la primera vez que se abre sin conexión tras actualizar
 * no saldría ningún módulo (D-5.9-1).
 */
export function migratePersistedState(state: DehydratedState): DehydratedState {
  return {
    ...state,
    queries: state.queries.map((query) => {
      const key = query.queryKey;
      if (key.length !== 2 || key[0] !== 'flags') {
        return query;
      }
      const queryKey = [...key, 'member'];
      return { ...query, queryKey, queryHash: hashKey(queryKey) };
    }),
  };
}

/** Recupera lo guardado. Se llama una vez, antes de pintar. */
export async function restoreQueryCache(
  client: QueryClient,
  store: DeviceStore = getDeviceStore(),
  now: number = Date.now(),
): Promise<void> {
  const saved = await store.read(KEY, persistedSchema);
  if (saved === null) {
    return;
  }
  if (now - saved.savedAt > PERSISTED_MAX_AGE_MS) {
    await store.remove(KEY);
    return;
  }
  try {
    hydrate(client, migratePersistedState(saved.state));
  } catch (error) {
    // Una caché dañada no puede dejar la app en blanco en cada arranque: se borra y se sigue
    // sin ella (cada pantalla vuelve a pedir lo suyo).
    logger.error('Could not restore the query cache', { errorName: errorName(error) });
    client.clear();
    await store.remove(KEY);
  }
}

/** Guarda la caché cada vez que cambia, como mucho una vez por segundo. Devuelve cómo parar. */
export function persistQueryCache(
  client: QueryClient,
  store: DeviceStore = getDeviceStore(),
  now: () => number = Date.now,
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    // Solo lo que se cargó bien; nada de cambios a medias (los formularios
    // no se envían sin conexión, D-061).
    const state = dehydrate(client, { shouldDehydrateMutation: () => false });
    void store.write(KEY, { savedAt: now(), state });
  };
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type === 'added' || event.type === 'removed' || event.type === 'updated') {
      timer ??= setTimeout(save, SAVE_DELAY_MS);
    }
  });
  return () => {
    unsubscribe();
    if (timer !== null) {
      clearTimeout(timer);
    }
  };
}
