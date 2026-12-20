import { afterEach, describe, expect, it, vi } from 'vitest';

import { setErrorReporter } from './error-reporting';
import { errorName, logger, ruleName } from './logger';

afterEach(() => {
  setErrorReporter(null);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('logger', () => {
  it('escribe en la consola del mismo nivel, con o sin contexto', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    logger.warn('aviso');
    logger.warn('aviso', { id: 'x' });

    expect(warn).toHaveBeenNthCalledWith(1, 'aviso');
    expect(warn).toHaveBeenNthCalledWith(2, 'aviso', { id: 'x' });
  });

  it('solo los errores van al servicio de avisos', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const reporter = vi.fn();
    setErrorReporter(reporter);

    logger.warn('aviso');
    logger.error('fallo', { id: 'x' });

    expect(reporter).toHaveBeenCalledTimes(1);
    expect(reporter).toHaveBeenCalledWith('fallo', { id: 'x' });
  });

  it('fuera de desarrollo no escribe debug ni info', () => {
    vi.stubEnv('DEV', false);
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    logger.debug('d');
    logger.info('i');
    logger.warn('w');

    expect(debug).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('w');
  });

  it('en desarrollo sí escribe debug e info', () => {
    vi.stubEnv('DEV', true);
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);

    logger.info('i');

    expect(info).toHaveBeenCalledWith('i');
  });
});

describe('errorName', () => {
  it('da el tipo del error y nunca su texto', () => {
    expect(errorName(new TypeError('ruta /cache/ana.xlsx'))).toBe('TypeError');
    expect(errorName(new DOMException('clave user.u-1.x', 'QuotaExceededError'))).toBe(
      'QuotaExceededError',
    );
  });

  it('con algo que no es un error, "Unknown"', () => {
    expect(errorName('texto con ana@example.com')).toBe('Unknown');
    expect(errorName(null)).toBe('Unknown');
    expect(errorName({ name: '' })).toBe('Unknown');
  });
});

describe('ruleName', () => {
  it('deja pasar el nombre de una regla y descarta cualquier otro texto', () => {
    expect(ruleName('program_conflict')).toBe('program_conflict');
    expect(ruleName('invalid input syntax for type uuid: "ana@example.test"')).toBeUndefined();
    expect(ruleName('Duplicate key user.u-1')).toBeUndefined();
    expect(ruleName('')).toBeUndefined();
    expect(ruleName(null)).toBeUndefined();
    expect(ruleName(undefined)).toBeUndefined();
  });
});
