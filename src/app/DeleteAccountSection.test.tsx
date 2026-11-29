import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { getUploadQueue } from '@/core/native';
import { readLastSpace, rememberLastSpace } from '@/core/tenancy';
import { FAKE_PASSWORD, createFakeAuthService } from '@/test/fake-auth-service';
import { renderApp } from '@/test/render-app';

const CLIENT = 'client@example.test';
const CLIENT_ID = `user-${CLIENT}`;

async function openDialog(user: Awaited<ReturnType<typeof renderApp>>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Delete my account' }));
  return screen.findByRole('alertdialog', { name: 'Delete account' });
}

afterEach(async () => {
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

  it('sin contraseña no lo intenta', async () => {
    const auth = createFakeAuthService({ signedInAs: CLIENT });
    const { user } = await renderApp('/client/profile', { auth });

    await openDialog(user);
    await user.click(screen.getByRole('button', { name: 'Delete my account for good' }));

    expect(await screen.findByText('Type your password to confirm.')).toBeVisible();
    expect(auth.deletedAccounts).toEqual([]);
  });
});
