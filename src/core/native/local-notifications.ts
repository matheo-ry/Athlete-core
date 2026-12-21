import { LocalNotifications } from '@capacitor/local-notifications';

import { errorName, logger } from '../lib';
import { isNativeApp } from './platform';

// Avisos que programa el propio móvil, sin servidor y sin cobertura (D-135).
// En el navegador no hacen nada.

export interface LocalNotificationInput {
  /** Programar otra con el mismo número sustituye a la anterior. */
  id: number;
  title: string;
  body: string;
  at: Date;
}

function logNativeError(action: string, error: unknown): void {
  logger.error('Native call failed', {
    action,
    errorName: errorName(error),
  });
}

/** Android 13 o más pide permiso: se pregunta la primera vez que hace falta. */
async function canNotify(): Promise<boolean> {
  const current = await LocalNotifications.checkPermissions();
  if (current.display === 'granted') {
    return true;
  }
  if (current.display === 'denied') {
    return false;
  }
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

/** Programa el aviso. Sin permiso no pasa nada: el entreno sigue igual. */
export async function scheduleLocalNotification(input: LocalNotificationInput): Promise<void> {
  if (!isNativeApp()) {
    return;
  }
  try {
    if (await canNotify()) {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: input.id,
            title: input.title,
            body: input.body,
            // Aunque el móvil esté en reposo.
            schedule: { at: input.at, allowWhileIdle: true },
          },
        ],
      });
    }
  } catch (error) {
    logNativeError('scheduleNotification', error);
  }
}

/**
 * Cancela todos los avisos pendientes (al cerrar sesión o borrar la cuenta): el recordatorio
 * de 6 h o el descanso de otra persona no deben sonar en un móvil que ya no es suyo.
 */
export async function cancelAllLocalNotifications(): Promise<void> {
  if (!isNativeApp()) {
    return;
  }
  try {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length > 0) {
      await LocalNotifications.cancel({ notifications });
    }
  } catch (error) {
    logNativeError('cancelAllNotifications', error);
  }
}

export async function cancelLocalNotification(id: number): Promise<void> {
  if (!isNativeApp()) {
    return;
  }
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
  } catch (error) {
    logNativeError('cancelNotification', error);
  }
}
