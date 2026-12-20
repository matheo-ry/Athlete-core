// Puente entre el logger y el servicio de avisos de errores (Sentry, D-fase4-3).
// El logger no sabe nada de Sentry: solo llama a `reportError`. Quien conecta el
// servicio (`initErrorReporting`, en `sentry.ts`) registra aquí su función. Sin
// servicio conectado, `reportError` no hace nada.

import type { LogContext } from './logger';

export type ErrorReporter = (message: string, context?: LogContext) => void;

let reporter: ErrorReporter | null = null;

export function setErrorReporter(next: ErrorReporter | null): void {
  reporter = next;
}

export function reportError(message: string, context?: LogContext): void {
  reporter?.(message, context);
}

// --- Limpieza de datos personales (D-fase4-12) -----------------------------
// Aunque en los registros no se escriben datos personales (AGENTS.md §4), un
// email puede colarse en el texto de un error de Supabase o en una URL de las
// migas de pan. Antes de enviar nada, se limpian todos los textos del evento.

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Los enlaces de recuperar contraseña y de invitación llevan tokens de sesión.
const TOKEN_PATTERN = /((?:access_token|refresh_token|token_hash|token)=)[^&#\s"']+/gi;

export function scrubText(text: string): string {
  return text.replace(EMAIL_PATTERN, '[email]').replace(TOKEN_PATTERN, '$1[redacted]');
}

// `copies` guarda la copia limpia de cada objeto ya visto. Un objeto que aparece
// dos veces (compartido o en un ciclo) recibe la misma copia limpia: devolver el
// original dejaría pasar sus emails y tokens sin limpiar.
function scrubValue(value: unknown, copies: WeakMap<object, unknown>): unknown {
  if (typeof value === 'string') {
    return scrubText(value);
  }
  if (typeof value !== 'object' || value === null) {
    return value;
  }
  const known = copies.get(value);
  if (known !== undefined) {
    return known;
  }
  if (Array.isArray(value)) {
    const items: unknown[] = [];
    copies.set(value, items);
    for (const item of value as unknown[]) {
      items.push(scrubValue(item, copies));
    }
    return items;
  }
  const result: Record<string, unknown> = {};
  copies.set(value, result);
  for (const [key, item] of Object.entries(value)) {
    result[key] = scrubValue(item, copies);
  }
  return result;
}

/**
 * Devuelve una copia del evento sin emails ni tokens en ninguno de sus textos
 * (mensaje, excepciones, extras, migas de pan, URL) y sin usuario: no se envía
 * ni quién es ni de qué negocio (D-fase4-12).
 */
export function scrubEvent<T extends object>(event: T): T {
  const cleaned = scrubValue(event, new WeakMap()) as T & { user?: unknown };
  delete cleaned.user;
  return cleaned;
}
