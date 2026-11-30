import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import type { ClientProfileTab } from '@/core/modules';
import type { TenantMember } from '@/core/tenancy';

import { ClientProfileTabs } from './ClientProfileTabs';

// Dos pestañas inventadas, con textos de core que siempre están cargados: el
// test mira solo qué pestaña se elige y la URL.
function fakeTab(key: string, labelKey: string): ClientProfileTab {
  return {
    key,
    labelKey,
    lazy: () => Promise.resolve({ Component: () => <p>{`content-${key}`}</p> }),
  };
}

const TABS = [fakeTab('program', 'core.language.en'), fakeTab('workouts', 'core.language.es')];

const CLIENT: TenantMember = {
  userId: 'user-1',
  role: 'client',
  status: 'active',
  joinedAt: '2026-11-01T10:00:00Z',
  displayName: 'Cliente Inventado',
  trialEndsAt: null,
};

function renderTabs(initialPath: string) {
  const router = createMemoryRouter(
    [{ path: '/coach/clients/:id', element: <ClientProfileTabs tabs={TABS} client={CLIENT} /> }],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />);
  return { router, user: userEvent.setup() };
}

describe('pestañas de la ficha del cliente: la elegida va en ?tab=', () => {
  it('abre la pestaña que dice la URL', async () => {
    renderTabs('/coach/clients/user-1?tab=workouts');

    expect(screen.getByRole('button', { name: 'Español' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('content-workouts')).toBeVisible();
  });

  it('al elegir otra, la guarda en la URL y conserva los demás parámetros', async () => {
    const { router, user } = renderTabs('/coach/clients/user-1?workout=w-1');

    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Español' }));

    const params = new URLSearchParams(router.state.location.search);
    expect(params.get('tab')).toBe('workouts');
    expect(params.get('workout')).toBe('w-1');
    expect(await screen.findByText('content-workouts')).toBeVisible();
  });

  it('una pestaña que no existe cae en la primera', () => {
    renderTabs('/coach/clients/user-1?tab=nope');

    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  });
});
