import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type UrlHandler = (event: { url: string }) => void;

const mocks = vi.hoisted(() => ({
  native: false,
  urlHandler: null as UrlHandler | null,
  addListener: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => mocks.native },
}));
vi.mock('@capacitor/app', () => ({
  App: { addListener: mocks.addListener },
}));
vi.mock('../lib', () => ({
  logger: { warn: mocks.warn, error: vi.fn(), info: vi.fn() },
}));

const { appJoinLink, appLinkPath, canOfferAppLink, listenToAppLinks } = await import('./app-links');

const PUBLIC = 'https://app.example.test';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

beforeEach(() => {
  mocks.native = false;
  mocks.urlHandler = null;
  mocks.addListener.mockImplementation((_event: string, handler: UrlHandler) => {
    mocks.urlHandler = handler;
    return Promise.resolve({ remove: vi.fn() });
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('appLinkPath (D-fase4-16)', () => {
  it('athletecore://join?code=IRONLAB1 lleva a /join?code=IRONLAB1', () => {
    expect(appLinkPath('athletecore://join?code=IRONLAB1', null)).toBe('/join?code=IRONLAB1');
  });

  it('pasa el código a mayúsculas y acepta la barra final', () => {
    expect(appLinkPath('athletecore://join/?code=ironlab1', null)).toBe('/join?code=IRONLAB1');
  });

  it('usa la misma regla que /join: acepta guiones y espacios del código', () => {
    expect(appLinkPath('athletecore://join?code=IRON%20LAB', null)).toBe('/join?code=IRONLAB');
    expect(appLinkPath('athletecore://join?code=k7m4-9xq2', null)).toBe('/join?code=K7M49XQ2');
    expect(appLinkPath('athletecore://join?code=ABC', null)).toBeNull();
  });

  it('no depende de cómo parta la URL el WebView: lee el texto del enlace', () => {
    expect(appLinkPath('athletecore://join?code=IRONLAB1#x', null)).toBe('/join?code=IRONLAB1');
    expect(appLinkPath('ATHLETECORE://join?code=IRONLAB1', null)).toBe('/join?code=IRONLAB1');
  });

  it('acepta https con el host de VITE_PUBLIC_APP_URL (para el 4.13)', () => {
    expect(appLinkPath('https://app.example.test/join?code=NORTE001', PUBLIC)).toBe(
      '/join?code=NORTE001',
    );
  });

  it.each([
    'athletecore://coach/clients',
    'athletecore://join',
    'athletecore://join?code=IRONLAB1%3Cscript%3E',
    'athletecore://join?code=AB',
    'athletecore://join/../coach?code=IRONLAB1',
    'athletecore:///join?code=IRONLAB1x9',
    'javascript:alert(1)//athletecore://join?code=IRONLAB1',
    'https://evil.example.test/join?code=IRONLAB1',
    'http://app.example.test/join?code=IRONLAB1',
    'otherapp://join?code=IRONLAB1',
    'not a url',
  ])('ignora %s', (raw) => {
    expect(appLinkPath(raw, PUBLIC)).toBeNull();
  });

  it('sin VITE_PUBLIC_APP_URL no acepta ningún enlace https', () => {
    expect(appLinkPath('https://app.example.test/join?code=IRONLAB1', null)).toBeNull();
  });
});

describe('listenToAppLinks', () => {
  it('en el navegador no escucha nada', () => {
    const navigate = vi.fn();
    listenToAppLinks(navigate)();
    expect(mocks.addListener).not.toHaveBeenCalled();
  });

  it('en la app lleva el enlace permitido a su pantalla', async () => {
    mocks.native = true;
    const navigate = vi.fn();
    const stop = listenToAppLinks(navigate);
    await vi.waitFor(() => expect(mocks.urlHandler).not.toBeNull());

    mocks.urlHandler?.({ url: 'athletecore://join?code=IRONLAB1' });
    expect(navigate).toHaveBeenCalledWith('/join?code=IRONLAB1');
    stop();
  });

  it('un enlace no permitido se ignora y se registra sin la URL', async () => {
    mocks.native = true;
    const navigate = vi.fn();
    listenToAppLinks(navigate);
    await vi.waitFor(() => expect(mocks.urlHandler).not.toBeNull());

    mocks.urlHandler?.({ url: 'athletecore://coach/clients?secret=1' });
    expect(navigate).not.toHaveBeenCalled();
    expect(mocks.warn).toHaveBeenCalledWith('App link ignored', { scheme: 'athletecore' });
  });

  it('el enlace que abrió la app cerrada (evento guardado por Android) navega una sola vez', async () => {
    mocks.native = true;
    // Como Capacitor: el appUrlOpen del arranque se entrega al primer listener.
    mocks.addListener.mockImplementation((_event: string, handler: UrlHandler) => {
      handler({ url: 'athletecore://join?code=NORTE001' });
      return Promise.resolve({ remove: vi.fn() });
    });
    const navigate = vi.fn();
    listenToAppLinks(navigate);
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/join?code=NORTE001'));
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});

describe('canOfferAppLink', () => {
  it('sí con el navegador de Android', () => {
    expect(canOfferAppLink(ANDROID_UA)).toBe(true);
  });

  it('sí con el navegador de iPhone, que ya registra el esquema (D-4.7-ios-1)', () => {
    expect(canOfferAppLink(IPHONE_UA)).toBe(true);
  });

  it('no en el ordenador', () => {
    expect(canOfferAppLink(DESKTOP_UA)).toBe(false);
  });

  it('no dentro de la app instalada', () => {
    mocks.native = true;
    expect(canOfferAppLink(ANDROID_UA)).toBe(false);
  });
});

describe('appJoinLink', () => {
  it('monta el enlace con el esquema de la app', () => {
    expect(appJoinLink('IRONLAB1')).toBe('athletecore://join?code=IRONLAB1');
  });
});
