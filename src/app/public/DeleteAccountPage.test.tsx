import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { renderApp } from '@/test/render-app';

import { DeleteAccountPage } from './DeleteAccountPage';

function renderPage(supportEmail: string | null) {
  const router = createMemoryRouter([
    { path: '/', element: <DeleteAccountPage supportEmail={supportEmail} /> },
  ]);
  render(<RouterProvider router={router} />);
}

describe('página pública "Borrar tu cuenta" (D-fase4-18)', () => {
  it('se abre sin sesión y explica los pasos', async () => {
    const { router } = await renderApp('/legal/delete-account', {
      auth: createFakeAuthService({ signedInAs: null }),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Delete your account' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/legal/delete-account');
    expect(screen.getByText(/Delete my account/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read the privacy policy' })).toHaveAttribute(
      'href',
      '/legal/privacy',
    );
  });

  it('sin email de soporte no sale la línea de contacto', () => {
    renderPage(null);

    expect(screen.getByRole('heading', { name: 'Delete your account' })).toBeInTheDocument();
    expect(screen.queryByText(/write to us at/)).not.toBeInTheDocument();
  });

  it('con email de soporte sale la línea de contacto', () => {
    renderPage('help@example.com');

    expect(screen.getByText(/write to us at help@example\.com/)).toBeInTheDocument();
  });
});

describe('política de privacidad', () => {
  it('enlaza con "Borrar tu cuenta" y dice que es un borrador pendiente de revisión legal', async () => {
    const { user, router } = await renderApp('/legal/privacy', {
      auth: createFakeAuthService({ signedInAs: null }),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Privacy policy' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Draft pending legal review/)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'How to delete your account' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Delete your account' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/legal/delete-account');
  });
});
