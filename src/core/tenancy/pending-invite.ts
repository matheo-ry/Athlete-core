import { useSyncExternalStore } from 'react';
import { z } from 'zod';

import { parseBrand } from '../branding/parse-brand';
import type { Brand } from '../branding/brand-schema';
import { parseInviteCodeParam } from './invite-code';

// El código de un coach que se recuerda en el dispositivo mientras se crea y se
// confirma la cuenta (DECISIONES D-037): 7 días como máximo. Con él se pintan
// las pantallas de cuenta con la marca del coach y, al terminar, el alta se hace
// sola. Solo guarda datos públicos: el código, el nombre y la marca del coach.

export interface PendingInvite {
  code: string;
  name: string;
  branding: Brand;
  /** El email con el que se registró o entró quien guardó el código, si ya se sabe. */
  email?: string;
}

const STORAGE_KEY = 'athlete-core.pendingInvite';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const storedSchema = z.object({
  code: z.string(),
  name: z.string().max(120),
  branding: z.unknown(),
  at: z.number(),
  email: z.string().max(320).optional(),
});

// El código que se recordó en ESTA ejecución de la app (no el que quedó guardado de otra
// vez): solo ese se usa para unirse solo. Uno viejo, de hasta 7 días, sin userId, podría
// unir a otra persona al coach de un código que nadie recuerda haber pedido.
let rememberedThisRun: string | null = null;

const listeners = new Set<() => void>();
let cached: { raw: string | null; value: PendingInvite | null } = { raw: null, value: null };

function readRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function removeStored(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sin almacenamiento no hay nada que quitar.
  }
}

function parse(raw: string | null, now: number): PendingInvite | null {
  if (raw === null) {
    return null;
  }
  try {
    const stored = storedSchema.safeParse(JSON.parse(raw));
    if (!stored.success) {
      return null;
    }
    if (now - stored.data.at > MAX_AGE_MS) {
      // Caducado: fuera del dispositivo, con su email.
      removeStored();
      return null;
    }
    const code = parseInviteCodeParam(stored.data.code);
    if (code === '') {
      return null;
    }
    const { name, email } = stored.data;
    const invite = { code, name, branding: parseBrand(stored.data.branding) };
    return email === undefined ? invite : { ...invite, email };
  } catch {
    return null;
  }
}

/** El código recordado, o `null` si no hay o ha caducado. */
export function readPendingInvite(now: number = Date.now()): PendingInvite | null {
  const raw = readRaw();
  // La misma respuesta mientras no cambie lo guardado: useSyncExternalStore lo exige.
  if (raw !== cached.raw) {
    cached = { raw, value: parse(raw, now) };
  }
  return cached.value;
}

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

/** ¿Se recordó este código en esta ejecución? Solo entonces el alta puede ser automática. */
export function wasRememberedThisRun(code: string): boolean {
  return rememberedThisRun === code;
}

export function rememberPendingInvite(invite: PendingInvite, now: number = Date.now()): void {
  rememberedThisRun = invite.code;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...invite, at: now }));
  } catch {
    // Sin almacenamiento, el código no se recuerda: habrá que volver a escribirlo.
  }
  notify();
}

/**
 * Apunta junto al código quién lo está usando (al registrarse o entrar). Solo si el código
 * se recordó en esta ejecución: uno viejo de otra vez no se le atribuye a nadie. No añade
 * datos nuevos al dispositivo (el email ya está en el registro pendiente) y se borra con el
 * código. Con él, el alta puede ser automática aunque la app se cerrara a mitad.
 */
export function bindPendingInviteEmail(email: string): void {
  const raw = readRaw();
  if (raw === null || rememberedThisRun === null) {
    return;
  }
  try {
    const stored = storedSchema.safeParse(JSON.parse(raw));
    if (!stored.success || parseInviteCodeParam(stored.data.code) !== rememberedThisRun) {
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...stored.data, email }));
  } catch {
    // Sin almacenamiento o dañado: el alta pedirá pulsar "Unirme".
    return;
  }
  notify();
}

/** ¿El código se guardó para este email? (sin distinguir mayúsculas) */
export function isPendingInviteFor(invite: PendingInvite, email: string | undefined): boolean {
  return invite.email !== undefined && invite.email.toLowerCase() === email?.toLowerCase();
}

export function clearPendingInvite(): void {
  rememberedThisRun = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Igual que arriba.
  }
  notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** El código recordado, y la pantalla se actualiza cuando cambia. */
export function usePendingInvite(): PendingInvite | null {
  return useSyncExternalStore(
    subscribe,
    () => readPendingInvite(),
    () => null,
  );
}
