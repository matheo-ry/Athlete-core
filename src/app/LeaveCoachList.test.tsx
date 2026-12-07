import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { logger } from '@/core/lib';
import { getUploadQueue } from '@/core/native';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

function renderAs(email: string, path = '/client/profile') {
  const auth = createFakeAuthService({ signedInAs: email });
  const tenancy = createFakeTenancySource({ currentEmail: () => auth.currentUser?.email ?? null });
  return renderApp(path, { auth, tenancy }).then((view) => ({ ...view, tenancy }));
}

afterEach(async () => {
  await getUploadQueue().clear('user-client@example.test');
});

describe('dejar a un coach (D-fase4-7)', () => {
  it('pide confirmación, explica qué pasa y, al confirmar, lleva a la bienvenida', async () => {
    const { user, router } = await renderAs('client@example.test');

    await user.click(await screen.findByRole('button', { name: 'Leave this coach' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Leave this coach' });
    expect(
      within(dialog).getByText(
        'You will lose access to Iron Lab. To come back, they will have to reactivate you.',
      ),
    ).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Yes, leave Iron Lab' }));

    expect(
      await screen.findByRole('heading', { name: 'You no longer have access to Iron Lab' }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/welcome');
  });

  it('cancelar no deja a nadie', async () => {
    const { user, tenancy } = await renderAs('client@example.test');

    await user.click(await screen.findByRole('button', { name: 'Leave this coach' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    const spaces = await tenancy.listMemberships('user-client@example.test');
    expect(spaces[0]?.status).toBe('active');
  });

  it('con entrenos de ese coach sin subir, lo avisa antes (D-118)', async () => {
    await getUploadQueue().enqueue('user-client@example.test', {
      id: 'workout-1',
      kind: 'workout',
      tenantId: TEST_TENANTS.iron.id,
      tenantName: 'Iron Lab',
      payload: { sets: 3 },
    });
    const { user } = await renderAs('client@example.test');

    await user.click(await screen.findByRole('button', { name: 'Leave this coach' }));

    expect(
      await screen.findByText(
        "You have workouts with this coach that haven't been uploaded. If you leave, they will be lost.",
      ),
    ).toBeVisible();
  });

  it('al dejar al coach, se olvidan sus entrenos sin subir y no los de otro negocio', async () => {
    const queue = getUploadQueue();
    const base = { kind: 'workout', tenantName: 'x', payload: { sets: 3 } };
    await queue.enqueue('user-client@example.test', {
      ...base,
      id: 'w-iron',
      tenantId: TEST_TENANTS.iron.id,
    });
    await queue.enqueue('user-client@example.test', {
      ...base,
      id: 'w-norte',
      tenantId: TEST_TENANTS.norte.id,
    });
    const { user } = await renderAs('client@example.test');

    await user.click(await screen.findByRole('button', { name: 'Leave this coach' }));
    await user.click(screen.getByRole('button', { name: 'Yes, leave Iron Lab' }));
    await screen.findByRole('heading', { name: 'You no longer have access to Iron Lab' });

    const left = await queue.list('user-client@example.test');
    expect(left.map((item) => item.id)).toEqual(['w-norte']);
  });

  it('si falla la limpieza de la cola, igualmente sale del espacio y registra el error', async () => {
    const queue = getUploadQueue();
    const spy = vi.spyOn(queue, 'removeTenant').mockRejectedValue(new Error('storage down'));
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    try {
      const { user, router } = await renderAs('client@example.test');

      await user.click(await screen.findByRole('button', { name: 'Leave this coach' }));
      await user.click(screen.getByRole('button', { name: 'Yes, leave Iron Lab' }));

      await screen.findByRole('heading', { name: 'You no longer have access to Iron Lab' });
      expect(router.state.location.pathname).toBe('/welcome');
      expect(spy).toHaveBeenCalledTimes(1);
      expect(errorSpy).toHaveBeenCalledWith(
        'Could not clear the upload queue after leaving a coach',
        { message: 'storage down' },
      );
    } finally {
      spy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it('el coach no ve "Dejar a este coach" en su propio negocio', async () => {
    await renderAs('coach@example.test', '/coach/settings');

    expect(await screen.findByRole('heading', { name: 'My spaces' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Leave this coach' })).toBeNull();
  });
});
