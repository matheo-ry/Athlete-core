import { beforeEach, describe, expect, it, vi } from 'vitest';

import { logger } from '../lib';

// Un error del móvil puede llevar en su texto una ruta con el nombre del cliente o una
// clave con su id (D-pulido-core-2): el registro lleva solo el tipo del error.
const SECRET = 'file:///data/ana-cliente/user.u-123.json';

const mocks = vi.hoisted(() => ({
  vibrate: vi.fn(),
  checkPermissions: vi.fn(),
  getPending: vi.fn(),
  cancel: vi.fn(),
  schedule: vi.fn(),
  addListener: vi.fn(),
}));
vi.mock('./platform', () => ({ isNativeApp: () => true }));
vi.mock('@capacitor/haptics', () => ({ Haptics: { vibrate: mocks.vibrate } }));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: mocks.checkPermissions,
    schedule: mocks.schedule,
    requestPermissions: vi.fn(),
    cancel: mocks.cancel,
    getPending: mocks.getPending,
  },
}));
vi.mock('@capacitor/app', () => ({ App: { addListener: mocks.addListener } }));

const { vibrate } = await import('./haptics');
const { scheduleLocalNotification, cancelAllLocalNotifications } =
  await import('./local-notifications');
const { onAppResume } = await import('./app-resume');

function loggedText(): string {
  return JSON.stringify(vi.mocked(logger.error).mock.calls);
}

describe('registros de errores nativos: solo el tipo, nunca el texto', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
  });

  it('vibrate', async () => {
    mocks.vibrate.mockRejectedValue(new TypeError(SECRET));
    await vibrate();
    expect(logger.error).toHaveBeenCalledWith('Native call failed', {
      action: 'vibrate',
      errorName: 'TypeError',
    });
    expect(loggedText()).not.toContain('ana-cliente');
  });

  it('cancelAllLocalNotifications', async () => {
    mocks.getPending.mockRejectedValue(new TypeError(SECRET));
    await cancelAllLocalNotifications();
    expect(logger.error).toHaveBeenCalledWith('Native call failed', {
      action: 'cancelAllNotifications',
      errorName: 'TypeError',
    });
    expect(loggedText()).not.toContain('ana-cliente');
  });

  it('scheduleLocalNotification', async () => {
    mocks.checkPermissions.mockResolvedValue({ display: 'granted' });
    mocks.schedule.mockRejectedValue(new RangeError(SECRET));
    await scheduleLocalNotification({ id: 1, title: 't', body: 'b', at: new Date() });
    expect(logger.error).toHaveBeenCalledWith(
      'Native call failed',
      expect.objectContaining({ errorName: 'RangeError' }),
    );
    expect(loggedText()).not.toContain('ana-cliente');
  });

  it('onAppResume', async () => {
    mocks.addListener.mockRejectedValue(new SyntaxError(SECRET));
    onAppResume(vi.fn());
    await vi.waitFor(() => {
      expect(logger.error).toHaveBeenCalled();
    });
    expect(logger.error).toHaveBeenCalledWith('Native call failed', {
      action: 'appStateChange',
      errorName: 'SyntaxError',
    });
    expect(loggedText()).not.toContain('ana-cliente');
  });
});
