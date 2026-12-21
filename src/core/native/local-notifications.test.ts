import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getPending: vi.fn<() => Promise<{ notifications: { id: number }[] }>>(),
  cancel: vi.fn<(options: unknown) => Promise<void>>(),
  native: { value: true },
}));
vi.mock('./platform', () => ({ isNativeApp: () => mocks.native.value }));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: { getPending: mocks.getPending, cancel: mocks.cancel },
}));

const { cancelAllLocalNotifications } = await import('./local-notifications');

describe('cancelAllLocalNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.native.value = true;
    mocks.cancel.mockResolvedValue(undefined);
  });

  it('cancela todos los avisos pendientes (recordatorio de 6 h, descanso…)', async () => {
    mocks.getPending.mockResolvedValue({ notifications: [{ id: 7 }, { id: 9 }] });
    await cancelAllLocalNotifications();
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }, { id: 9 }] });
  });

  it('sin avisos pendientes no cancela nada', async () => {
    mocks.getPending.mockResolvedValue({ notifications: [] });
    await cancelAllLocalNotifications();
    expect(mocks.cancel).not.toHaveBeenCalled();
  });

  it('en el navegador no hace nada', async () => {
    mocks.native.value = false;
    await cancelAllLocalNotifications();
    expect(mocks.getPending).not.toHaveBeenCalled();
  });
});
