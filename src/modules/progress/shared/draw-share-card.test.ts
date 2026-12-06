import { afterEach, describe, expect, it, vi } from 'vitest';

import { layoutShareCard } from '../model/share-card-layout';
import { drawShareCard, loadLogoImage } from './draw-share-card';

const COLORS = { primary: '#112233', onPrimary: '#ffffff', accent: '#ff7a1a' };

function fakeContext() {
  const calls: string[] = [];
  const ctx = {
    fillStyle: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    fillRect: vi.fn((...args: number[]) => calls.push(`rect ${args.join(',')}`)),
    drawImage: vi.fn((_image: unknown, ...args: number[]) => calls.push(`image ${args.join(',')}`)),
    fillText: vi.fn((text: string, x: number, y: number, max: number) =>
      calls.push(`text ${text} ${String(x)},${String(y)} max ${String(max)} ${ctx.fillStyle}`),
    ),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, raw: ctx };
}

const CONTENT = {
  headline: 'Personal record',
  title: 'Bench press',
  value: '100 kg',
  detail: '5 reps',
  date: 'Nov 2, 2026',
};

describe('drawShareCard', () => {
  it('pinta el fondo entero y cada texto con su color y su ancho máximo', () => {
    const layout = layoutShareCard(CONTENT, { name: 'Iron Lab', handle: null, hasLogo: false });
    const { ctx, calls } = fakeContext();
    drawShareCard(ctx, layout, COLORS, null);

    expect(calls[0]).toBe('rect 0,0,1080,1920');
    expect(calls.some((c) => c.startsWith('text 100 kg 540,1340 max 900 #ffffff'))).toBe(true);
    expect(calls.some((c) => c.startsWith('text IL '))).toBe(true);
  });

  it('con logo lo dibuja en su sitio y sin él no llama a drawImage', () => {
    const withLogo = layoutShareCard(CONTENT, { name: 'Iron Lab', handle: null, hasLogo: true });
    const first = fakeContext();
    drawShareCard(first.ctx, withLogo, COLORS, {} as CanvasImageSource);
    expect(first.raw.drawImage).toHaveBeenCalledTimes(1);

    const second = fakeContext();
    drawShareCard(second.ctx, withLogo, COLORS, null);
    expect(second.raw.drawImage).not.toHaveBeenCalled();
  });
});

describe('loadLogoImage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('si el logo no carga, devuelve null (la tarjeta usa las iniciales)', async () => {
    class BrokenImage {
      crossOrigin = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', BrokenImage);
    await expect(loadLogoImage('https://example.test/logo.png')).resolves.toBeNull();
  });

  it('pide el logo con crossOrigin para poder exportar el canvas', async () => {
    let crossOrigin = '';
    class GoodImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set crossOrigin(value: string) {
        crossOrigin = value;
      }
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', GoodImage);
    await expect(loadLogoImage('https://example.test/logo.png')).resolves.toBeInstanceOf(GoodImage);
    expect(crossOrigin).toBe('anonymous');
  });
});
