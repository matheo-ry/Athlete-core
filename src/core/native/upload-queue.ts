import { z } from 'zod';

import { errorName, logger } from '../lib';
import { getDeviceStore, userKey } from './device-store';
import type { DeviceStore } from './device-store';

// La cola de lo pendiente de subir (DECISIONES D-118). Lo que el cliente apunta
// se guarda aquí al instante, en el almacén del teléfono, y se sube cuando hay
// conexión: en orden, de uno en uno, y reintentando si falla.
//
// - **No duplica:** cada cosa lleva el identificador que creó el móvil. Volver a
//   encolarla sustituye a la versión anterior en su mismo sitio de la cola, y la
//   base de datos acepta subir dos veces lo mismo (D-138).
// - **No pierde cambios:** si algo cambia mientras se sube, la versión subida no
//   borra la nueva de la cola: se sube también.
// - **En pausa:** si el acceso del negocio está en pausa (impago, negocio suspendido, prueba
//   terminada) el servidor responde 'paused'. No es un rechazo: lo apuntado se conserva
//   y se vuelve a intentar mucho más tarde (6 h), sin tope de intentos.
// - **Rechazos:** si la base de datos lo rechaza (el coach dio de baja al
//   cliente, o no cumple sus reglas), reintentar no sirve. Se queda en la cola
//   como rechazado para avisar al cliente hasta que lo lea.
//
// Cada usuario tiene su cola: si la sesión caduca, lo suyo espera a que vuelva
// a entrar con la misma cuenta (D-118). Qué se sube y cómo lo decide el módulo
// que lo encola, con su `UploadSender`.

/** Espera antes de volver a intentar lo que está en pausa por el acceso. */
export const PAUSED_RETRY_MS = 6 * 60 * 60 * 1000;

/** Pasados tantos intentos fallidos, lo que atasca deja paso al resto de la cola. */
export const MAX_BLOCKING_ATTEMPTS = 5;

export const UPLOAD_REJECTIONS = ['no_access', 'invalid'] as const;
export type UploadRejection = (typeof UPLOAD_REJECTIONS)[number];

const uploadItemSchema = z.object({
  /** El identificador que creó el móvil (por ejemplo, el del entreno). */
  id: z.string().min(1),
  /** Qué es: decide quién lo sube ('workout'…). */
  kind: z.string().min(1),
  tenantId: z.string().min(1),
  /** El nombre del negocio, para el aviso "ya no tienes acceso a …". */
  tenantName: z.string(),
  payload: z.json(),
  /** Sube con cada cambio: así se sabe si lo subido sigue siendo lo último. */
  revision: z.number().int().min(1),
  attempts: z.number().int().min(0),
  status: z.enum(['pending', 'rejected']),
  rejection: z.enum(UPLOAD_REJECTIONS).nullable(),
  /** En pausa por el acceso del negocio: hasta cuándo (ms) no se vuelve a intentar. */
  pausedUntil: z.number().nullable().optional(),
});

export type UploadItem = z.infer<typeof uploadItemSchema>;

// Se valida elemento a elemento: uno dañado no tira la cola entera.
const rawQueueSchema = z.array(z.unknown());

interface QueueRead {
  items: UploadItem[];
  damaged: unknown[];
  /** El almacén falló al leer: no se debe escribir encima. */
  unreadable: boolean;
}
const QUARANTINE_NAME = 'upload-queue.damaged';

export interface UploadInput {
  id: string;
  kind: string;
  tenantId: string;
  tenantName: string;
  payload: UploadItem['payload'];
}

/**
 * Lo que responde quien sube: hecho, reintentar más tarde, en pausa por el acceso del
 * negocio (se conserva y se reintenta en horas) o rechazado para siempre.
 */
export type UploadResult = 'done' | 'retry' | 'paused' | UploadRejection;
export type UploadSender = (item: UploadItem) => Promise<UploadResult>;

export interface UploadRun {
  uploaded: number;
  rejected: number;
  /** Algo falló y se reintentará: cuántos intentos lleva lo primero de la cola. */
  failedAttempts: number | null;
  /** Algo quedó en pausa por el acceso: no se vuelve a mirar hasta dentro de `PAUSED_RETRY_MS`. */
  paused?: true;
}

export interface UploadQueue {
  enqueue(userId: string, input: UploadInput): Promise<void>;
  list(userId: string): Promise<UploadItem[]>;
  /** Sube lo pendiente en orden. Si ya se está subiendo, espera y vuelve a mirar. */
  process(userId: string, senders: Readonly<Record<string, UploadSender>>): Promise<UploadRun>;
  /** El cliente ya leyó el aviso: se olvidan los rechazados. */
  dismissRejected(userId: string): Promise<void>;
  /** Al dejar a un coach: se olvida todo lo de ese negocio (pendiente o rechazado), no lo de los demás. */
  removeTenant(userId: string, tenantId: string): Promise<void>;
  /** Al cerrar sesión a propósito (D-118): lo que quedaba se pierde. */
  clear(userId: string): Promise<void>;
  /** Avisa de cualquier cambio en la cola, para las pantallas. */
  subscribe(listener: () => void): () => void;
}

/** Espera antes del siguiente intento: 5 s, 10 s, 20 s… hasta 5 minutos. */
export function retryDelayMs(attempts: number): number {
  return Math.min(5_000 * 2 ** Math.max(attempts - 1, 0), 300_000);
}

export function createUploadQueue(store: DeviceStore, now: () => number = Date.now): UploadQueue {
  const listeners = new Set<() => void>();
  // Las escrituras van de una en una: así dos cambios seguidos no se pisan.
  let lock: Promise<unknown> = Promise.resolve();
  const running = new Map<string, Promise<UploadRun>>();

  const keyOf = (userId: string) => userKey(userId, 'upload-queue');
  const damagedKeyOf = (userId: string) => userKey(userId, QUARANTINE_NAME);

  /** La cola válida y, aparte, lo que no pasa el esquema (se aparta, no se pierde). */
  async function readSplit(userId: string): Promise<QueueRead> {
    const stored = await store.readRaw(keyOf(userId));
    if (stored.status === 'missing') {
      return { items: [], damaged: [], unreadable: false };
    }
    if (stored.status === 'unreadable') {
      // Puede que la cola esté intacta: no se toca ni se reescribe.
      logger.error('Upload queue: could not be read', { errorName: 'ReadFailed' });
      return { items: [], damaged: [], unreadable: true };
    }
    const parsedList = rawQueueSchema.safeParse(stored.status === 'ok' ? stored.value : undefined);
    if (!parsedList.success) {
      // No es una lista (o no es JSON): se aparta entero, sin perderlo.
      logger.error('Upload queue: damaged value set aside', {
        errorName: stored.status === 'corrupt' ? 'CorruptJson' : errorName(parsedList.error),
      });
      return {
        items: [],
        damaged: [stored.status === 'corrupt' ? stored.raw : stored.value],
        unreadable: false,
      };
    }
    const items: UploadItem[] = [];
    const damaged: unknown[] = [];
    for (const entry of parsedList.data) {
      const parsed = uploadItemSchema.safeParse(entry);
      if (parsed.success) {
        items.push(parsed.data);
      } else {
        damaged.push(entry);
        // Sin el contenido: lleva datos del entreno.
        logger.error('Upload queue: damaged item set aside', {
          errorName: errorName(parsed.error),
        });
      }
    }
    return { items, damaged, unreadable: false };
  }
  const read = async (userId: string) => (await readSplit(userId)).items;

  function update(userId: string, change: (items: UploadItem[]) => UploadItem[]): Promise<void> {
    const next = lock.then(async () => {
      const { items: current, damaged, unreadable } = await readSplit(userId);
      if (unreadable) {
        // Escribir ahora, sobre una lectura fallida, pisaría la cola con un solo elemento.
        throw new Error('upload_queue_unreadable');
      }
      if (damaged.length > 0) {
        // Lo dañado se guarda aparte antes de reescribir la cola: así no se pierde. Si no se puede
        // guardar aparte, no se toca la cola (se quedaría sin esto ni aquello).
        const earlier = (await store.read(damagedKeyOf(userId), rawQueueSchema)) ?? [];
        if (!(await store.write(damagedKeyOf(userId), [...earlier, ...damaged]))) {
          throw new Error('upload_queue_damaged_not_saved');
        }
      }
      const items = change(current);
      await (items.length === 0 ? store.remove(keyOf(userId)) : store.write(keyOf(userId), items));
      listeners.forEach((listener) => listener());
    });
    lock = next.catch(() => undefined);
    return next;
  }

  /** Lo dañado de un negocio que se deja también se olvida; lo que no se sabe de quién es se queda. */
  function removeTenantDamaged(userId: string, tenantId: string): Promise<void> {
    const next = lock.then(async () => {
      const earlier = (await store.read(damagedKeyOf(userId), rawQueueSchema)) ?? [];
      const kept = earlier.filter((entry) => !isOfTenant(entry, tenantId));
      if (kept.length === earlier.length) {
        return;
      }
      if (kept.length === 0) {
        await store.remove(damagedKeyOf(userId));
      } else if (!(await store.write(damagedKeyOf(userId), kept))) {
        throw new Error('upload_queue_damaged_not_saved');
      }
    });
    lock = next.catch(() => undefined);
    return next;
  }

  async function runOnce(
    userId: string,
    senders: Readonly<Record<string, UploadSender>>,
  ): Promise<UploadRun> {
    const run: UploadRun = { uploaded: 0, rejected: 0, failedAttempts: null };
    const tried = new Set<string>();
    for (;;) {
      await lock;
      const item = (await read(userId)).find(
        (candidate) =>
          candidate.status === 'pending' &&
          (candidate.pausedUntil == null || candidate.pausedUntil <= now()) &&
          senders[candidate.kind] !== undefined &&
          !tried.has(`${candidate.kind}:${candidate.id}:${String(candidate.revision)}`),
      );
      const send = item === undefined ? undefined : senders[item.kind];
      if (item === undefined || send === undefined) {
        return run;
      }
      tried.add(`${item.kind}:${item.id}:${String(item.revision)}`);
      const result = await sendSafely(send, item);
      const same = (other: UploadItem) =>
        other.kind === item.kind && other.id === item.id && other.revision === item.revision;
      if (result === 'paused') {
        // El acceso está en pausa: se conserva, sin gastar intentos, y no frena lo demás.
        await update(userId, (items) =>
          items.map((other) =>
            same(other) ? { ...other, pausedUntil: now() + PAUSED_RETRY_MS } : other,
          ),
        );
        run.paused = true;
        continue;
      }
      if (result === 'retry') {
        const attempts = item.attempts + 1;
        // En orden: lo de detrás espera a que esto suba. Salvo que ya lleve tantos intentos
        // que lo más probable es que esté mal clasificado: pasa al final y deja paso.
        const blocking = attempts >= MAX_BLOCKING_ATTEMPTS;
        await update(userId, (items) => {
          const failed = items.map((other) =>
            same(other) ? { ...other, attempts, pausedUntil: null } : other,
          );
          const moved = failed.find(same);
          return blocking && moved !== undefined
            ? [...failed.filter((other) => !same(other)), moved]
            : failed;
        });
        run.failedAttempts = attempts;
        if (!blocking) {
          return run;
        }
        continue;
      }
      if (result === 'done') {
        run.uploaded += 1;
        await update(userId, (items) => items.filter((other) => !same(other)));
      } else {
        run.rejected += 1;
        await update(userId, (items) =>
          items.map((other) =>
            same(other)
              ? { ...other, status: 'rejected', rejection: result, pausedUntil: null }
              : other,
          ),
        );
      }
    }
  }

  return {
    enqueue: (userId, input) =>
      update(userId, (items) => {
        const index = items.findIndex((item) => item.kind === input.kind && item.id === input.id);
        const previous = index === -1 ? undefined : items[index];
        const item: UploadItem = {
          ...input,
          revision: (previous?.revision ?? 0) + 1,
          attempts: 0,
          status: 'pending',
          rejection: null,
          pausedUntil: null,
        };
        return previous === undefined
          ? [...items, item]
          : items.map((other, position) => (position === index ? item : other));
      }),
    list: async (userId) => {
      await lock;
      return read(userId);
    },
    process: (userId, senders) => {
      // Una sola subida a la vez por usuario: si llega otra petición, va detrás.
      const previous = running.get(userId) ?? Promise.resolve();
      const next = previous.catch(() => undefined).then(() => runOnce(userId, senders));
      running.set(userId, next);
      const forget = () => {
        if (running.get(userId) === next) {
          running.delete(userId);
        }
      };
      next.then(forget, forget);
      return next;
    },
    dismissRejected: (userId) =>
      update(userId, (items) => items.filter((item) => item.status !== 'rejected')),
    removeTenant: async (userId, tenantId) => {
      await update(userId, (items) => items.filter((item) => item.tenantId !== tenantId));
      await removeTenantDamaged(userId, tenantId);
    },
    clear: (userId) => update(userId, () => []),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function isOfTenant(entry: unknown, tenantId: string): boolean {
  return (
    typeof entry === 'object' &&
    entry !== null &&
    'tenantId' in entry &&
    entry.tenantId === tenantId
  );
}

async function sendSafely(send: UploadSender, item: UploadItem): Promise<UploadResult> {
  try {
    return await send(item);
  } catch (error) {
    // Sin el contenido: lleva los datos del entreno.
    logger.error('Upload failed', {
      kind: item.kind,
      errorName: errorName(error),
    });
    return 'retry';
  }
}

let queue: UploadQueue | null = null;

/** La cola de este dispositivo. */
export function getUploadQueue(): UploadQueue {
  queue ??= createUploadQueue(getDeviceStore());
  return queue;
}
