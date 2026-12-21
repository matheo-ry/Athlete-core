import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { logger } from '@/core/lib';

import { cancelAllLocalNotifications, clearSharedExports, getUploadQueue } from '@/core/native';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { renderApp } from '@/test/render-app';

vi.mock('@/core/native', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  cancelAllLocalNotifications: vi.fn(() => Promise.resolve()),
  clearSharedExports: vi.fn(() => Promise.resolve()),
}));

const EMAIL = 'client@example.test';
// El identificador que da el servicio falso.
const USER_ID = `user-${EMAIL}`;

async function addPendingWorkout() {
  await getUploadQueue().enqueue(USER_ID, {
    id: 'workout-1',
    kind: 'workout',
    tenantId: 'tenant-1',
    tenantName: 'Iron Lab',
    payload: { sets: 3 },
  });
}

afterEach(async () => {
  await getUploadQueue().clear(USER_ID);
});

describe('cerrar sesión con entrenos sin subir (D-118)', () => {
  it('pregunta antes y, si se cancela, no cierra ni pierde nada', async () => {
    await addPendingWorkout();
    const { user } = await renderApp('/client/profile', {
      auth: createFakeAuthService({ signedInAs: EMAIL }),
    });

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    const dialog = await screen.findByRole('alertdialog', {
      name: "You have workouts that haven't been uploaded. If you sign out, they will be lost.",
    });
    expect(dialog).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await getUploadQueue().list(USER_ID)).toHaveLength(1);
  });

  it('"Cerrar sesión igualmente" cierra y vacía la cola', async () => {
    await addPendingWorkout();
    const { user } = await renderApp('/client/profile', {
      auth: createFakeAuthService({ signedInAs: EMAIL }),
    });

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    await user.click(await screen.findByRole('button', { name: 'Sign out anyway' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    await waitFor(async () => {
      expect(await getUploadQueue().list(USER_ID)).toEqual([]);
    });
  });

  it('al cerrar sesión cancela los avisos programados y vacía los archivos exportados', async () => {
    const { user } = await renderApp('/client/profile', {
      auth: createFakeAuthService({ signedInAs: EMAIL }),
    });

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    await waitFor(() => {
      expect(cancelAllLocalNotifications).toHaveBeenCalled();
      expect(clearSharedExports).toHaveBeenCalled();
    });
  });

  it('sin nada pendiente cierra sin preguntar', async () => {
    const { user } = await renderApp('/client/profile', {
      auth: createFakeAuthService({ signedInAs: EMAIL }),
    });

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('si el registro también falla, el aviso al usuario sale igualmente', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => {
      throw new Error('logger roto');
    });
    const auth = createFakeAuthService({ signedInAs: EMAIL });
    auth.signOut = () => Promise.reject(new Error('boom'));
    const { user } = await renderApp('/client/profile', { auth });

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('alert')).toBeVisible();
  });

  it('si cerrar sesión falla, avisa y deja constancia en el registro', async () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const auth = createFakeAuthService({ signedInAs: EMAIL });
    auth.signOut = () => Promise.reject(new Error('boom'));
    const { user } = await renderApp('/client/profile', { auth });

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(error).toHaveBeenCalledWith('Could not sign out', { errorName: 'Error' });
    error.mockRestore();
  });
});
