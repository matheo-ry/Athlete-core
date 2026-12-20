// Único punto de salida de los registros de la app. El resto del código no usa
// `console` (lo prohíbe ESLint). Los errores, además, van al servicio de avisos
// de errores si está conectado (Sentry, D-fase4-3; ver `error-reporting.ts`).
//
// IMPORTANTE: en los registros no se escriben datos personales (emails, nombres,
// medidas). En `context` solo van identificadores y datos técnicos.

import { reportError } from './error-reporting';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogContext = Record<string, unknown>;

// `debug` e `info` solo sirven mientras se desarrolla: en producción serían ruido.
const DEV_ONLY_LEVELS: ReadonlySet<LogLevel> = new Set<LogLevel>(['debug', 'info']);

function write(level: LogLevel, message: string, context?: LogContext): void {
  if (DEV_ONLY_LEVELS.has(level) && !import.meta.env.DEV) {
    return;
  }
  if (context === undefined) {
    console[level](message);
    return;
  }
  console[level](message, context);
}

/**
 * El tipo de un error (`QuotaExceededError`, `TypeError`…) para el contexto de un
 * registro, nunca su texto: el `message` de un error del navegador o de Capacitor
 * puede llevar una ruta con el nombre del cliente o una clave con el id del
 * usuario, y los registros acaban en Sentry (como error o como miga de pan).
 */
export function errorName(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const { name } = error;
    if (typeof name === 'string' && name !== '') {
      return name;
    }
  }
  return 'Unknown';
}

/**
 * El nombre de una regla de la base de datos (`program_conflict`) para el contexto
 * de un registro. Solo se devuelve si el mensaje ES un nombre de regla (minúsculas
 * y guiones bajos); cualquier otro texto de Postgres (`invalid input syntax for
 * type uuid: "…"`) puede llevar el dato que falló, y se descarta.
 */
export function ruleName(message: string | null | undefined): string | undefined {
  return typeof message === 'string' && /^[a-z][a-z0-9_]{0,63}$/.test(message)
    ? message
    : undefined;
}

export const logger = {
  debug: (message: string, context?: LogContext) => write('debug', message, context),
  info: (message: string, context?: LogContext) => write('info', message, context),
  warn: (message: string, context?: LogContext) => write('warn', message, context),
  error: (message: string, context?: LogContext) => {
    write('error', message, context);
    reportError(message, context);
  },
};
