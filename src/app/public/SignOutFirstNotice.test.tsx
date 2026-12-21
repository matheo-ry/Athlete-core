import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { rememberPendingSignup } from '@/core/auth';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { renderApp } from '@/test/render-app';

const EMAIL = 'client@example.test';

// /verify y /reset-password no van detrás de RequireGuest: con la sesión de otra persona
// abierta, confirmar un código cambiaría la sesión sin cerrarla.
describe('con sesión abierta, /verify y /reset-password piden cerrar sesión antes', () => {
  for (const path of ['/verify', '/reset-password']) {
    it(`${path}: avisa y, al cerrar sesión, deja seguir`, async () => {
      const { user } = await renderApp(path, {
        auth: createFakeAuthService({ signedInAs: EMAIL }),
      });

      expect(
        await screen.findByRole('heading', { name: "You're already signed in" }),
      ).toBeVisible();
      expect(screen.getByText(new RegExp(EMAIL))).toBeVisible();
      expect(screen.queryByLabelText('Email')).toBeNull();

      await user.click(screen.getByRole('button', { name: 'Sign out' }));

      // Sin sesión, el formulario normal.
      expect(await screen.findByLabelText('Email')).toBeVisible();
      expect(screen.queryByRole('heading', { name: "You're already signed in" })).toBeNull();
    });
  }

  it('/verify recargado con la sesión del propio registro pendiente sigue, sin pedir cerrar sesión', async () => {
    rememberPendingSignup({ email: EMAIL, password: null, profile: null });
    await renderApp('/verify', { auth: createFakeAuthService({ signedInAs: EMAIL }) });

    expect(await screen.findByRole('heading', { name: 'Choose your password' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: "You're already signed in" })).toBeNull();
  });

  it('/verify con la sesión de OTRA cuenta distinta del registro pendiente pide cerrar sesión', async () => {
    rememberPendingSignup({ email: 'nobody-yet@example.test', password: null, profile: null });
    await renderApp('/verify', { auth: createFakeAuthService({ signedInAs: EMAIL }) });

    expect(await screen.findByRole('heading', { name: "You're already signed in" })).toBeVisible();
  });
});
