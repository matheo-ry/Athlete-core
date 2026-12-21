// Compartir un enlace o un archivo con lo que ofrezca el dispositivo. Hoy usa las
// funciones del navegador / Web Share API; en la app móvil abre el menú nativo de
// compartir/guardar (D-131, D-150).

import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { errorName, logger } from '../lib';
import { isNativeApp } from './platform';

/** Carpeta de la caché donde se escribe lo que se comparte: así se puede vaciar entera. */
const EXPORTS_DIR = 'exports';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';
export type FileShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed';

/** Abre el menú de compartir del dispositivo o, si no hay, copia el enlace. */
export async function shareOrCopyLink(url: string, title: string): Promise<ShareOutcome> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, url });
      return 'shared';
    } catch (error) {
      // Cerrar el menú sin elegir nada no es un error.
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }
  return (await copyText(url)) ? 'copied' : 'failed';
}

/** Copia un texto. `false` si el dispositivo no deja. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    // `warn`: que el navegador no deje copiar es una limitación suya, no un fallo
    // de la app (D-pulido-core-1). Solo el tipo del error (D-pulido-core-2).
    logger.warn('Copy to clipboard failed', { errorName: errorName(error) });
    return false;
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const base64 = dataUrl.split(',')[1] ?? '';
        resolve(base64);
      };
      reader.readAsDataURL(blob);
    });
  }
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

/**
 * En la app nativa (Android / iOS) escribe el archivo en la caché del dispositivo
 * y abre el menú nativo de compartir/guardar con @capacitor/share (D-150).
 * En la web descarga el archivo mediante un enlace temporal <a download>.
 */
export async function shareOrDownloadFile(blob: Blob, fileName: string): Promise<FileShareOutcome> {
  if (isNativeApp()) {
    const path = `${EXPORTS_DIR}/${fileName}`;
    try {
      const base64Data = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });

      await Share.share({
        title: fileName,
        files: [written.uri],
      });
      return 'shared';
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.toLowerCase().includes('cancel') ||
          error.message.toLowerCase().includes('abort') ||
          error.name === 'AbortError')
      ) {
        return 'cancelled';
      }
      logShareError('native', error);
      return 'failed';
    } finally {
      // El archivo lleva datos de salud o el nombre de un cliente: no se queda en la caché.
      await removeExport(path);
    }
  }

  // Descarga en navegador web
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return 'downloaded';
  } catch (error) {
    logShareError('download', error);
    return 'failed';
  }
}

async function removeExport(path: string): Promise<void> {
  try {
    await Filesystem.deleteFile({ path, directory: Directory.Cache });
  } catch (error) {
    // Si no se escribió, no hay nada que borrar: no es un fallo.
    logger.warn('Could not remove the shared file', { errorName: errorName(error) });
  }
}

/**
 * Vacía la carpeta de archivos exportados (al cerrar sesión o borrar la cuenta): por si
 * alguno se quedó porque la app se cerró mientras se compartía.
 */
export async function clearSharedExports(): Promise<void> {
  if (!isNativeApp()) {
    return;
  }
  try {
    await Filesystem.rmdir({ path: EXPORTS_DIR, directory: Directory.Cache, recursive: true });
  } catch (error) {
    // La carpeta no existe si nunca se exportó nada.
    logger.warn('Could not clear the shared files', { errorName: errorName(error) });
  }
}

// Solo el tipo del error, nunca su texto: el de Filesystem/Share lleva la ruta,
// y el nombre del Excel lleva el del cliente (D-pulido-core-2).
function logShareError(via: 'native' | 'download', error: unknown): void {
  logger.error('Share file failed', { via, errorName: errorName(error) });
}
