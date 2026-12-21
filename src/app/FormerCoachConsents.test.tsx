import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

// Un cliente dado de baja puede retirar el permiso de salud que dio a su ex coach (RGPD 7.3).

async function renderAsArchivedClient() {
  const auth = createFakeAuthService({ signedInAs: 'archived@example.test' });
  const tenancy = createFakeTenancySource({ currentEmail: () => auth.currentUser?.email ?? null });
  const view = await renderApp('/', { auth, tenancy });
  return { ...view, tenancy };
}

describe('retirar el permiso de salud de un coach anterior', () => {
  it('hay un botón por cada ex coach, con zona táctil de 44 px', async () => {
    await renderAsArchivedClient();
    const button = await screen.findByRole('button', { name: 'Withdraw health permission' });
    expect(button).toHaveClass('min-h-11');
  });

  it('pide confirmación y explica qué se borra; al confirmar llama a retirar', async () => {
    const { user, tenancy } = await renderAsArchivedClient();

    await user.click(await screen.findByRole('button', { name: 'Withdraw health permission' }));
    expect(screen.getByText(/body weight, measurements and the notes you wrote/)).toBeVisible();
    expect(tenancy.healthConsentCalls.withdrawn).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Yes, withdraw and delete' }));

    expect(
      await screen.findByText(/your health permission with Norte Strength is withdrawn/),
    ).toBeVisible();
    expect(tenancy.healthConsentCalls.withdrawn).toBe(1);
    expect(screen.queryByRole('button', { name: 'Withdraw health permission' })).toBeNull();
  });

  it('cancelar no retira nada', async () => {
    const { user, tenancy } = await renderAsArchivedClient();

    await user.click(await screen.findByRole('button', { name: 'Withdraw health permission' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(tenancy.healthConsentCalls.withdrawn).toBe(0);
    expect(screen.getByRole('button', { name: 'Withdraw health permission' })).toBeVisible();
  });

  it('si no había permiso dado, lo dice en vez de enseñar un error', async () => {
    const { user, tenancy } = await renderAsArchivedClient();
    tenancy.failNextHealthConsentChange('not_granted');

    await user.click(await screen.findByRole('button', { name: 'Withdraw health permission' }));
    await user.click(screen.getByRole('button', { name: 'Yes, withdraw and delete' }));

    expect(await screen.findByText(/nothing to withdraw/)).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('si falla, avisa y deja volver a intentarlo', async () => {
    const { user, tenancy } = await renderAsArchivedClient();
    tenancy.failNextHealthConsentChange('error');

    await user.click(await screen.findByRole('button', { name: 'Withdraw health permission' }));
    await user.click(screen.getByRole('button', { name: 'Yes, withdraw and delete' }));

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Withdraw health permission' })).toBeVisible();
  });
});
