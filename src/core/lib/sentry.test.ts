import { afterEach, describe, expect, it, vi } from 'vitest';

import { scrubEvent, scrubText, setErrorReporter } from './error-reporting';
import { logger } from './logger';
import { initErrorReporting } from './sentry';
import type { SentrySdk } from './sentry';

// DSN de mentira: con el SDK falso de abajo nunca se envía nada.
const TEST_DSN = 'https://public@o0.ingest.de.sentry.io/0';

function fakeSentry() {
  const sdk = {
    init: vi.fn<SentrySdk['init']>(),
    captureException: vi.fn<SentrySdk['captureException']>(() => 'event-id'),
  };
  return { sdk, load: vi.fn(() => Promise.resolve<SentrySdk>(sdk)) };
}

afterEach(() => {
  setErrorReporter(null);
  vi.restoreAllMocks();
});

describe('initErrorReporting', () => {
  it('sin DSN no carga Sentry ni lo arranca', async () => {
    const { sdk, load } = fakeSentry();

    await expect(initErrorReporting({ dsn: null, environment: 'local' }, load)).resolves.toBe(
      false,
    );

    expect(load).not.toHaveBeenCalled();
    expect(sdk.init).not.toHaveBeenCalled();
  });

  it('con versión, la pasa a Sentry como release', async () => {
    const { sdk, load } = fakeSentry();
    await initErrorReporting(
      { dsn: TEST_DSN, environment: 'staging', release: 'athlete-core@0.1.0+abc1234' },
      load,
    );
    expect(sdk.init).toHaveBeenCalledWith(
      expect.objectContaining({ release: 'athlete-core@0.1.0+abc1234' }),
    );
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['una cadena vacía', ''],
  ])('sin versión (%s), no manda release', async (_label, release) => {
    const { sdk, load } = fakeSentry();
    await initErrorReporting({ dsn: TEST_DSN, environment: 'staging', release }, load);
    expect(sdk.init.mock.calls[0]?.[0]).not.toHaveProperty('release');
  });

  it('con DSN arranca Sentry solo para errores y sin datos personales', async () => {
    const { sdk, load } = fakeSentry();

    await expect(initErrorReporting({ dsn: TEST_DSN, environment: 'staging' }, load)).resolves.toBe(
      true,
    );

    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: TEST_DSN,
        environment: 'staging',
        tracesSampleRate: 0,
        dataCollection: expect.objectContaining({
          userInfo: false,
          cookies: false,
          httpHeaders: false,
          httpBodies: [],
          urlQueryParams: false,
        }) as unknown,
      }),
    );
    const options = sdk.init.mock.calls[0]?.[0];
    expect(options).not.toHaveProperty('integrations');
    expect(options).not.toHaveProperty('replaysSessionSampleRate');
  });

  it('si Sentry no se puede descargar, la app sigue sin avisos', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const load = vi.fn(() => Promise.reject(new Error('offline')));

    await expect(initErrorReporting({ dsn: TEST_DSN, environment: 'local' }, load)).resolves.toBe(
      false,
    );
  });

  it('logger.error envía el error a Sentry una vez, con su contexto', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { sdk, load } = fakeSentry();
    await initErrorReporting({ dsn: TEST_DSN, environment: 'local' }, load);
    const workoutId = '00000000-0000-4000-8000-000000000001';

    logger.error('x', { workoutId });

    expect(sdk.captureException).toHaveBeenCalledTimes(1);
    const [error, hint] = sdk.captureException.mock.calls[0] ?? [];
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe('x');
    expect(hint).toEqual({ extra: { workoutId } });
  });

  it('los demás niveles del logger no envían nada a Sentry', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { sdk, load } = fakeSentry();
    await initErrorReporting({ dsn: TEST_DSN, environment: 'local' }, load);

    logger.warn('just a warning');

    expect(sdk.captureException).not.toHaveBeenCalled();
  });

  it('beforeSend limpia el evento antes de enviarlo', async () => {
    const { sdk, load } = fakeSentry();
    await initErrorReporting({ dsn: TEST_DSN, environment: 'local' }, load);
    const beforeSend = sdk.init.mock.calls[0]?.[0]?.beforeSend;

    const event = { type: undefined, message: 'fallo de ana@example.com' };
    const result = beforeSend?.(event, {});

    expect(result).toEqual({ type: undefined, message: 'fallo de [email]' });
  });
});

describe('scrubText', () => {
  it('cambia los emails por [email]', () => {
    expect(scrubText('fallo de ana@example.com')).toBe('fallo de [email]');
    expect(scrubText('A.B+x@sub.example.co y otro@example.org')).toBe('[email] y [email]');
  });

  it('tapa los tokens de las URL', () => {
    expect(
      scrubText('https://app.example.com/reset#access_token=abc.def&refresh_token=xyz&type=x'),
    ).toBe('https://app.example.com/reset#access_token=[redacted]&refresh_token=[redacted]&type=x');
  });

  it('deja igual lo que no tiene datos personales', () => {
    expect(scrubText('Workout failed to sync')).toBe('Workout failed to sync');
  });
});

describe('scrubEvent', () => {
  it('limpia mensajes, excepciones, extras y migas de pan, y quita el usuario', () => {
    const event = {
      message: 'fallo de ana@example.com',
      exception: { values: [{ type: 'Error', value: 'user ana@example.com not found' }] },
      extra: { detail: 'sent to ana@example.com', count: 2 },
      breadcrumbs: [{ data: { url: '/rest/v1/profiles?email=eq.ana@example.com' } }],
      user: { email: 'ana@example.com', id: 'u1' },
    };

    expect(scrubEvent(event)).toEqual({
      message: 'fallo de [email]',
      exception: { values: [{ type: 'Error', value: 'user [email] not found' }] },
      extra: { detail: 'sent to [email]', count: 2 },
      breadcrumbs: [{ data: { url: '/rest/v1/profiles?email=[email]' } }],
    });
  });

  it('no cambia el evento original', () => {
    const event = { message: 'fallo de ana@example.com' };

    scrubEvent(event);

    expect(event.message).toBe('fallo de ana@example.com');
  });
});
