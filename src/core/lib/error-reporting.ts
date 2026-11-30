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

function scrubValue(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === 'string') {
    return scrubText(value);
  }
  if (typeof value !== 'object' || value === null) {
    return value;
  }
  if (seen.has(value)) {
    return value;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, seen));
  }
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    result[key] = scrubValue(item, seen);
  }
  return result;
}

/**
 * Devuelve una copia del evento sin emails ni tokens en ninguno de sus textos
 * (mensaje, excepciones, extras, migas de pan, URL) y sin usuario: no se envía
 * ni quién es ni de qué negocio (D-fase4-12).
 */
export function scrubEvent<T extends object>(event: T): T {
  const cleaned = scrubValue(event, new WeakSet()) as T & { user?: unknown };
  delete cleaned.user;
  return cleaned;
}
