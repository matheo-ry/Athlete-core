import {
  cancelAllLocalNotifications,
  clearSharedExports,
  getDeviceStore,
  getUploadQueue,
} from '@/core/native';
import type { DeviceStore, UploadQueue } from '@/core/native';
import { clearLastSpace } from '@/core/tenancy';

import { clearPersistedQueryCache } from './query-persistence';

// Tras borrar la cuenta no queda nada suyo en el teléfono (D-fase4-9): ni los
// entrenos que esperaban subir, ni la caché de consultas guardada, ni el último
// espacio. Lo que ya no existe en la base de datos tampoco debe verse aquí.

export interface AccountDeviceStores {
  uploadQueue: UploadQueue;
  deviceStore: DeviceStore;
  clearLastSpace: () => void;
}

function defaultStores(): AccountDeviceStores {
  return { uploadQueue: getUploadQueue(), deviceStore: getDeviceStore(), clearLastSpace };
}

/** Vacía los tres almacenes del dispositivo de un usuario cuya cuenta se ha borrado. */
export async function forgetDeletedAccount(
  userId: string,
  stores: AccountDeviceStores = defaultStores(),
): Promise<void> {
  await stores.uploadQueue.clear(userId);
  await stores.deviceStore.removeUser(userId);
  await clearPersistedQueryCache(stores.deviceStore);
  // Avisos programados y archivos exportados (con datos de salud) también son suyos.
  await cancelAllLocalNotifications();
  await clearSharedExports();
  stores.clearLastSpace();
}
