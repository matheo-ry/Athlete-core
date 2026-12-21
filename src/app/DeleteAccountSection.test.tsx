import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { logger } from '@/core/lib';
import { getUploadQueue } from '@/core/native';
import { readLastSpace, rememberLastSpace } from '@/core/tenancy';
import type { Membership } from '@/core/tenancy';
import { FAKE_PASSWORD, createFakeAuthService } from '@/test/fake-auth-service';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

const CLIENT = 'client@example.test';
const CLIENT_ID = `user-${CLIENT}`;

async function openDialog(user: Awaited<ReturnType<typeof renderApp>>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Delete my account' }));
  return screen.findByRole('alertdialog', { name: 'Delete account' });
}

const SOLO = 'solo-coach@example.test';
const LOGO = `${TEST_TENANTS.norte.id}/logo.png`;

/** Una coach dueña de un negocio con logo y sin clientes activos: sí puede borrar. */
function soloCoach(options: { withSubscription?: boolean } = {}) {
  const auth = createFakeAuthService({
    accounts: [{ email: SOLO, password: FAKE_PASSWORD }],
    signedInAs: SOLO,
    ownersWithActiveSubscription: options.withSubscription === true ? [SOLO] : [],
  });
  const space: Membership = {
    tenantId: TEST_TENANTS.norte.id,
    role: 'owner',
    status: 'active',
    joinedAt: '2026-11-01T10:00:00Z',
    tenantName: TEST_TENANTS.norte.name,
    tenant: {
      ...TEST_TENANTS.norte,
      branding: { ...TEST_TENANTS.norte.branding, logoPath: LOGO },
    },
  };
  const tenancy = createFakeTenancySource({
    memberships: { [SOLO]: [space] },
    currentEmail: () => auth.currentUser?.email ?? null,
  });
  return { auth, tenancy };
}

afterEach(async () => {
  vi.restoreAllMocks();
  await getUploadQueue().clear(CLIENT_ID);
});

describe('borrar mi cuenta (D-fase4-9)', () => {
  it('con la contraseña equivocada no borra nada', async () => {
    const auth = createFakeAuthService({ signedInAs: CLIENT });
    const { user } = await renderApp('/client/profile', { auth });

    await openDialog(user);
    await user.type(screen.getByLabelText('Your password'), 'not-the-password');
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(await screen.findByText('The password is not correct.')).toBeVisible();
    expect(auth.deletedAccounts).toEqual([]);
    expect(auth.currentUser?.email).toBe(CLIENT);
  });

  it('con la contraseña buena borra, vacía el dispositivo y lleva a /start', async () => {
    const auth = createFakeAuthService({ signedInAs: CLIENT });
    await getUploadQueue().enqueue(CLIENT_ID, {
      id: 'workout-1',
      kind: 'workout',
      tenantId: 'tenant-1',
      tenantName: 'Iron Lab',
      payload: { sets: 3 },
    });
    rememberLastSpace(CLIENT_ID, 'tenant-1');
    const { user, router } = await renderApp('/client/profile', { auth });

    await openDialog(user);
    await user.type(screen.getByLabelText('Your password'), FAKE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(await screen.findByText('Your account has been deleted.')).toBeVisible();
    expect(router.state.location.pathname).toBe('/start');
    expect(auth.deletedAccounts).toEqual([CLIENT]);
    expect(auth.currentUser).toBeNull();
    await waitFor(async () => {
      expect(await getUploadQueue().list(CLIENT_ID)).toEqual([]);
    });
    expect(readLastSpace(CLIENT_ID)).toBeNull();
  });

  it('el dueño con clientes activos no puede: mensaje y enlace a Clientes', async () => {
    const auth = createFakeAuthService({
      signedInAs: 'coach@example.test',
      ownersWithActiveClients: ['coach@example.test'],
    });
    const { user } = await renderApp('/coach/settings', { auth });

    const dialog = await openDialog(user);
    expect(dialog).toHaveTextContent('Your business, with its programs');
    await user.type(screen.getByLabelText('Your password'), FAKE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(
      await screen.findByText(
        'First remove your clients: you still have active clients in your business.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Go to Clients' })).toHaveAttribute(
      'href',
      '/coach/clients',
    );
    expect(auth.deletedAccounts).toEqual([]);
  });

  it('el dueño con una suscripción viva no puede: mensaje y enlace a Plan y facturación', async () => {
    const { auth, tenancy } = soloCoach({ withSubscription: true });
    const { user } = await renderApp('/coach/settings', { auth, tenancy });

    await openDialog(user);
    await user.type(screen.getByLabelText('Your password'), FAKE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(
      // Antes de preguntar a la base de datos se espera a leer la suscripción (hasta 1,5 s).
      await screen.findByText(
        'Cancel your subscription in Plan and billing before deleting your account, or you would keep being charged.',
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Go to Plan and billing' })).toHaveAttribute(
      'href',
      '/coach/billing',
    );
    expect(auth.deletedAccounts).toEqual([]);
  }, 15_000);

  it('sin contraseña no lo intenta', async () => {
    const auth = createFakeAuthService({ signedInAs: CLIENT });
    const { user } = await renderApp('/client/profile', { auth });

    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(await screen.findByText('Type your password to confirm.')).toBeVisible();
    expect(auth.deletedAccounts).toEqual([]);
  });

  it('la dueña sin clientes activos: quita el logo antes de borrar', async () => {
    const { auth, tenancy } = soloCoach();
    const { user } = await renderApp('/coach/settings', { auth, tenancy });

    await openDialog(user);
    await user.type(screen.getByLabelText('Your password'), FAKE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(await screen.findByText('Your account has been deleted.')).toBeVisible();
    expect(tenancy.deletedLogoFiles).toEqual([LOGO]);
    expect(auth.deletedAccounts).toEqual([SOLO]);
  });

  it('si no se puede quitar el logo, lo registra y borra igual', async () => {
    const { auth, tenancy } = soloCoach();
    vi.spyOn(tenancy, 'removeLogo').mockResolvedValue('error');
    const logError = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const { user } = await renderApp('/coach/settings', { auth, tenancy });

    await openDialog(user);
    await user.type(screen.getByLabelText('Your password'), FAKE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(await screen.findByText('Your account has been deleted.')).toBeVisible();
    expect(logError).toHaveBeenCalledWith('Account: could not remove the logo before deleting', {
      result: 'error',
    });
    expect(tenancy.deletedLogoFiles).toEqual([]);
    expect(auth.deletedAccounts).toEqual([SOLO]);
  });

  it('un fallo inesperado se registra y se enseña, sin borrar nada', async () => {
    const { auth, tenancy } = soloCoach();
    vi.spyOn(tenancy, 'listMembers').mockRejectedValue(new Error('Could not load members'));
    const logError = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const { user } = await renderApp('/coach/settings', { auth, tenancy });

    await openDialog(user);
    await user.type(screen.getByLabelText('Your password'), FAKE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeVisible();
    expect(logError).toHaveBeenCalledWith('Account: delete failed', {
      errorName: 'Error',
    });
    expect(auth.deletedAccounts).toEqual([]);
  });

  it('al abrir, el foco va a la contraseña; al cancelar, vuelve al botón', async () => {
    const { user } = await renderApp('/client/profile', {
      auth: createFakeAuthService({ signedInAs: CLIENT }),
    });

    await openDialog(user);
    expect(screen.getByLabelText('Your password')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Delete my account' })).toHaveFocus();
  });
});
