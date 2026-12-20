// Conecta los avisos de errores con Sentry (D-fase4-3, D-fase4-12).
//
// - Sin DSN, no hace nada y el paquete de Sentry ni se descarga: se carga con
//   `import()` dinámico, así que vive en su propio trozo del build y no pesa en
//   el paquete principal.
// - Solo errores: sin trazas de rendimiento (`tracesSampleRate: 0`) y sin
//   grabación de sesiones (no se añade ninguna de esas integraciones).
// - Sin datos personales: `dataCollection` lo apaga todo y `beforeSend` quita emails y
//   tokens de todos los textos y borra el usuario (`scrubEvent`).
// - Los errores sin capturar y las promesas rechazadas llegan por las
//   integraciones por defecto de Sentry; lo que pasa por `logger.error`, por
//   `setErrorReporter`.

import type * as SentryModule from '@sentry/react';

import { scrubEvent, setErrorReporter } from './error-reporting';
import { logger } from './logger';

export type SentrySdk = Pick<typeof SentryModule, 'init' | 'captureException'>;

export interface ErrorReportingConfig {
  /** `null` = Sentry apagado. */
  dsn: string | null;
  /** El entorno de la app (`VITE_APP_ENV`): local, staging o production. */
  environment: string;
  /**
   * La versión que está corriendo (`athlete-core@0.1.0+abc1234`). Con ella Sentry
   * agrupa los errores por versión y se ve si un arreglo funcionó. Opcional.
   */
  release?: string | null;
}

// Nada de usuario, cookies, cabeceras, cuerpos de peticiones, parámetros de las
// URL, datos de consultas ni variables locales (D-fase4-12).
const NO_PERSONAL_DATA = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
  stackFrameVariables: false,
} as const satisfies NonNullable<Parameters<SentrySdk['init']>[0]>['dataCollection'];

const loadSentry = (): Promise<SentrySdk> => import('@sentry/react');

/**
 * Arranca Sentry si hay DSN. Devuelve `true` si quedó conectado. Si el paquete
 * no se puede descargar (por ejemplo, sin conexión), la app sigue sin avisos.
 * `load` solo se cambia en los tests.
 */
export async function initErrorReporting(
  config: ErrorReportingConfig,
  load: () => Promise<SentrySdk> = loadSentry,
): Promise<boolean> {
  if (config.dsn === null) {
    return false;
  }

  let sentry: SentrySdk;
  try {
    sentry = await load();
  } catch (error: unknown) {
    logger.warn('Error reporting could not be loaded', {
      message: error instanceof Error ? error.message : 'Unknown error',
    });
    return false;
  }

  sentry.init({
    dsn: config.dsn,
    environment: config.environment,
    ...(config.release ? { release: config.release } : {}),
    // Sentry 11 cambió `sendDefaultPii` por `dataCollection` (D-4.1-5): se apaga
    // todo lo que podría llevar datos personales.
    dataCollection: NO_PERSONAL_DATA,
    tracesSampleRate: 0,
    beforeSend: (event) => scrubEvent(event),
  });

  setErrorReporter((message, context) => {
    sentry.captureException(new Error(message), { extra: context });
  });
  return true;
}
