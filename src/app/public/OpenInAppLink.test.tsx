import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { renderApp } from '@/test/render-app';

const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

function withUserAgent(userAgent: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('"¿Tienes la app? Ábrela" en /join (D-fase4-16)', () => {
  it('sale en el navegador de un Android, con el esquema de la app', async () => {
    withUserAgent(ANDROID_UA);
    await renderApp('/join?code=NORTE001', { auth: createFakeAuthService({ signedInAs: null }) });

    expect(await screen.findByText("You're going to train with Norte Strength")).toBeVisible();
    expect(screen.getByRole('link', { name: 'Have the app? Open it' })).toHaveAttribute(
      'href',
      'athletecore://join?code=NORTE001',
    );
  });

  it('no sale en el ordenador', async () => {
    withUserAgent(DESKTOP_UA);
    await renderApp('/join?code=NORTE001', { auth: createFakeAuthService({ signedInAs: null }) });

    expect(await screen.findByText("You're going to train with Norte Strength")).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Have the app? Open it' })).toBeNull();
  });

  it('no sale sin código', async () => {
    withUserAgent(ANDROID_UA);
    await renderApp('/join', { auth: createFakeAuthService({ signedInAs: null }) });

    expect(await screen.findByLabelText("Your coach's code")).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Have the app? Open it' })).toBeNull();
  });
});
