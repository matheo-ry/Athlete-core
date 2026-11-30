import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

// Fran Baja es una clienta dada de baja de Norte Strength en los datos falsos.
const NORTE_ID = '22222222-2222-4222-8222-222222222222';

async function openPurgeDialog() {
  const auth = createFakeAuthService({ signedInAs: 'norte-coach@example.test' });
  const tenancy = createFakeTenancySource({ currentEmail: () => auth.currentUser?.email ?? null });
  const view = await renderApp('/coach/clients/user-archived%40example.test', { auth, tenancy });
  await view.user.click(await screen.findByRole('button', { name: 'Delete data forever' }));
  return { ...view, tenancy };
}

async function franIsStillThere(tenancy: Awaited<ReturnType<typeof openPurgeDialog>>['tenancy']) {
  const members = await tenancy.listMembers(NORTE_ID);
  return members.some((member) => member.displayName === 'Fran Baja');
}

describe('el diálogo de borrar datos para siempre (D-fase4-8)', () => {
  it('lista lo que se borra y dice que la cuenta se queda', async () => {
    await openPurgeDialog();

    expect(
      screen.getByRole('alertdialog', { name: "Delete Fran Baja's data forever?" }),
    ).toBeVisible();
    expect(screen.getByText('Their workouts, with their exercises and sets')).toBeVisible();
    expect(screen.getByText('Their weight and measurements')).toBeVisible();
    expect(screen.getByText(/Their ATHLETE CORE account is not deleted/)).toBeVisible();
  });

  it('el botón sigue desactivado hasta escribir la palabra, y Enter tampoco borra', async () => {
    const { user, tenancy } = await openPurgeDialog();
    const button = screen.getByRole('button', { name: 'Delete forever' });
    const field = screen.getByLabelText('Type DELETE to confirm');

    expect(button).toBeDisabled();
    await user.type(field, 'DELET{Enter}');
    expect(button).toBeDisabled();
    expect(await franIsStillThere(tenancy)).toBe(true);

    await user.type(field, 'E');
    expect(button).toBeEnabled();
  });

  it('"Cancelar" cierra el diálogo y no borra nada', async () => {
    const { user, tenancy } = await openPurgeDialog();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete data forever' })).toBeVisible();
    expect(await franIsStillThere(tenancy)).toBe(true);
  });
});
