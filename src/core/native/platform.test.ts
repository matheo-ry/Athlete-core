import { beforeEach, describe, expect, it, vi } from 'vitest';

type Platform = 'web' | 'android' | 'ios';

const state = vi.hoisted(
  (): { native: boolean; platform: Platform; allowWebWorkouts: boolean } => ({
    native: false,
    platform: 'web',
    allowWebWorkouts: false,
  }),
);

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => state.native,
    getPlatform: () => state.platform,
  },
}));

/** Simula estar en una plataforma: Capacitor dice "nativa" en Android e iOS. */
function runOn(platform: Platform): void {
  state.platform = platform;
  state.native = platform !== 'web';
}
vi.mock('../config', () => ({
  env: {
    get allowWebWorkouts() {
      return state.allowWebWorkouts;
    },
  },
}));

const { canLogWorkouts, isNativeApp } = await import('./platform');

describe('isNativeApp', () => {
  it('dice si estamos dentro de la app instalada', () => {
    state.native = true;
    expect(isNativeApp()).toBe(true);
    state.native = false;
    expect(isNativeApp()).toBe(false);
  });

  it.each(['android', 'ios'] as const)('en la app de %s es la app instalada', (platform) => {
    runOn(platform);
    expect(isNativeApp()).toBe(true);
  });

  it('en el navegador no es la app instalada', () => {
    runOn('web');
    expect(isNativeApp()).toBe(false);
  });
});

describe('canLogWorkouts', () => {
  beforeEach(() => {
    runOn('web');
    state.allowWebWorkouts = false;
  });

  it('en la app instalada siempre se puede registrar un entreno', () => {
    state.native = true;
    expect(canLogWorkouts()).toBe(true);
  });

  it.each(['android', 'ios'] as const)(
    'en la app de %s se puede registrar un entreno',
    (platform) => {
      runOn(platform);
      expect(canLogWorkouts()).toBe(true);
    },
  );

  it('en el navegador no se puede (la web publicada)', () => {
    expect(canLogWorkouts()).toBe(false);
  });

  it('en el navegador se puede si core/config lo permite (desarrollo y tests)', () => {
    state.allowWebWorkouts = true;
    expect(canLogWorkouts()).toBe(true);
  });
});
