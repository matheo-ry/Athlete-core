import { Directory } from '@capacitor/filesystem';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { logger } from '../lib';
import * as platform from './platform';
import { clearSharedExports, copyText, shareOrDownloadFile } from './share';

const writeFileMock = vi.fn<(...args: unknown[]) => Promise<{ uri: string }>>();
const deleteFileMock = vi.fn<(...args: unknown[]) => Promise<void>>();
const rmdirMock = vi.fn<(...args: unknown[]) => Promise<void>>();
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Filesystem: {
    writeFile: (...args: unknown[]) => writeFileMock(...args),
    deleteFile: (...args: unknown[]) => deleteFileMock(...args),
    rmdir: (...args: unknown[]) => rmdirMock(...args),
  },
}));

const shareMock = vi.fn<(...args: unknown[]) => Promise<unknown>>();
vi.mock('@capacitor/share', () => ({
  Share: {
    share: (...args: unknown[]) => shareMock(...args),
  },
}));

describe('shareOrDownloadFile (D-131, D-150)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    writeFileMock.mockReset();
    deleteFileMock.mockReset();
    deleteFileMock.mockResolvedValue(undefined);
    rmdirMock.mockReset();
    rmdirMock.mockResolvedValue(undefined);
    shareMock.mockReset();
  });

  describe('en app nativa (Android / iOS)', () => {
    beforeEach(() => {
      vi.spyOn(platform, 'isNativeApp').mockReturnValue(true);
    });

    it('escribe en Directory.Cache y abre el menú de compartir con el archivo', async () => {
      writeFileMock.mockResolvedValue({
        uri: 'file:///data/user/0/app/cache/entrenos.xlsx',
      });
      shareMock.mockResolvedValue({});

      const blob = new Blob(['dummy excel content'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const outcome = await shareOrDownloadFile(blob, 'entrenos.xlsx');

      expect(outcome).toBe('shared');
      expect(writeFileMock).toHaveBeenCalledWith(
        expect.objectContaining({
          path: 'exports/entrenos.xlsx',
          directory: Directory.Cache,
        }),
      );
      expect(shareMock).toHaveBeenCalledWith({
        title: 'entrenos.xlsx',
        files: ['file:///data/user/0/app/cache/entrenos.xlsx'],
      });
    });

    it('borra el archivo de la caché después de compartir, también si se cancela o falla', async () => {
      writeFileMock.mockResolvedValue({ uri: 'file:///cache/exports/entrenos.xlsx' });
      const blob = new Blob(['test']);

      shareMock.mockResolvedValueOnce({});
      await shareOrDownloadFile(blob, 'entrenos.xlsx');
      shareMock.mockRejectedValueOnce(new Error('Share canceled'));
      await shareOrDownloadFile(blob, 'entrenos.xlsx');
      shareMock.mockRejectedValueOnce(new Error('boom'));
      vi.spyOn(logger, 'error').mockImplementation(() => undefined);
      await shareOrDownloadFile(blob, 'entrenos.xlsx');

      expect(deleteFileMock).toHaveBeenCalledTimes(3);
      expect(deleteFileMock).toHaveBeenCalledWith({
        path: 'exports/entrenos.xlsx',
        directory: Directory.Cache,
      });
    });

    it('clearSharedExports vacía la carpeta de exportados', async () => {
      await clearSharedExports();
      expect(rmdirMock).toHaveBeenCalledWith({
        path: 'exports',
        directory: Directory.Cache,
        recursive: true,
      });
    });

    it('detecta cancelación del usuario al compartir sin considerarlo fallo (Share canceled y Share cancelled)', async () => {
      writeFileMock.mockResolvedValue({
        uri: 'file:///cache/entrenos.xlsx',
      });
      shareMock.mockRejectedValueOnce(new Error('Share canceled'));

      const blob = new Blob(['test']);
      const outcome1 = await shareOrDownloadFile(blob, 'entrenos.xlsx');
      expect(outcome1).toBe('cancelled');

      shareMock.mockRejectedValueOnce(new Error('Share cancelled'));
      const outcome2 = await shareOrDownloadFile(blob, 'entrenos.xlsx');
      expect(outcome2).toBe('cancelled');
    });

    it('devuelve failed si falla la escritura del archivo', async () => {
      // El texto del error de Capacitor lleva la ruta, con el nombre del cliente.
      writeFileMock.mockRejectedValue(
        new Error('Unable to write /data/cache/entrenos-ana-prueba.xlsx: disk full'),
      );

      const blob = new Blob(['test']);
      const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
      const outcome = await shareOrDownloadFile(blob, 'entrenos.xlsx');

      expect(outcome).toBe('failed');
      expect(error).toHaveBeenCalledWith('Share file failed', {
        via: 'native',
        errorName: 'Error',
      });
      expect(JSON.stringify(error.mock.calls)).not.toContain('ana-prueba');
    });

    it('cancelar no se registra como error', async () => {
      writeFileMock.mockResolvedValue({ uri: 'file:///cache/entrenos.xlsx' });
      shareMock.mockRejectedValueOnce(new Error('Share canceled'));
      const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);

      await shareOrDownloadFile(new Blob(['test']), 'entrenos.xlsx');

      expect(error).not.toHaveBeenCalled();
    });
  });

  describe('en web (escritorio y navegador)', () => {
    beforeEach(() => {
      vi.spyOn(platform, 'isNativeApp').mockReturnValue(false);
    });

    it('clearSharedExports no hace nada en el navegador', async () => {
      await clearSharedExports();
      expect(rmdirMock).not.toHaveBeenCalled();
    });

    it('descarga el archivo mediante elemento <a download>', async () => {
      const createObjectURL = vi.fn().mockReturnValue('blob:test');
      const revokeObjectURL = vi.fn();
      globalThis.URL.createObjectURL = createObjectURL;
      globalThis.URL.revokeObjectURL = revokeObjectURL;

      const clickMock = vi.fn();
      vi.spyOn(document, 'createElement').mockReturnValue({
        set href(_val: string) {},
        set download(_val: string) {},
        click: clickMock,
      } as unknown as HTMLAnchorElement);
      vi.spyOn(document.body, 'appendChild').mockImplementation(() => null as unknown as Node);
      vi.spyOn(document.body, 'removeChild').mockImplementation(() => null as unknown as Node);

      const blob = new Blob(['excel data']);
      const outcome = await shareOrDownloadFile(blob, 'entrenos.xlsx');

      expect(outcome).toBe('downloaded');
      expect(createObjectURL).toHaveBeenCalledWith(blob);
      expect(clickMock).toHaveBeenCalled();
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test');
    });

    it('devuelve failed si falla la creación del enlace o la descarga', async () => {
      globalThis.URL.createObjectURL = vi.fn().mockImplementation(() => {
        throw new TypeError('ObjectURL failed for entrenos-ana-prueba.xlsx');
      });

      const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
      const blob = new Blob(['test']);
      const outcome = await shareOrDownloadFile(blob, 'entrenos.xlsx');

      expect(outcome).toBe('failed');
      expect(error).toHaveBeenCalledWith('Share file failed', {
        via: 'download',
        errorName: 'TypeError',
      });
      expect(JSON.stringify(error.mock.calls)).not.toContain('ana-prueba');
    });
  });
});

describe('copyText', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('si el navegador no deja copiar, devuelve false y lo registra sin el texto', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (text: string) =>
          Promise.reject(new DOMException(`Cannot copy ${text}`, 'NotAllowedError')),
      },
    });

    expect(await copyText('https://example.test/join/SECRETO')).toBe(false);
    expect(warn).toHaveBeenCalledWith('Copy to clipboard failed', { errorName: 'NotAllowedError' });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('SECRETO');
  });
});
