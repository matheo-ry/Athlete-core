import { expect, test } from '@playwright/test';

import { signIn } from './helpers';
import {
  E2E_PASSWORD,
  archiveFromNorte,
  createJoinedClient,
  createTestBusiness,
  signInApi,
} from './supabase-helpers';

// Dos sitios donde se puede perder trabajo: salir del editor de rutinas sin guardar (PR 2.8b) y
// cerrar sesión con cosas sin subir (D-118).

test('cambios sin guardar: Escape y "Stay" se quedan; "Leave" sale sin guardar', async ({
  page,
}) => {
  const business = await createTestBusiness(`E2E Sin guardar ${Date.now().toString().slice(-5)}`);
  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await expect(page).toHaveURL(/\/coach$/);
  await page.goto('/coach/programs');
  await page.getByRole('button', { name: 'New template' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Borrador');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { name: 'Borrador', level: 1 })).toBeVisible();
  const editorUrl = page.url();
  const days = page.getByRole('list', { name: 'Days of the cycle' }).getByRole('button');

  await days.nth(1).click();
  await page.getByRole('button', { name: 'Training', exact: true }).click();
  await expect(page.getByText('You have unsaved changes.')).toBeVisible();

  // Con el día elegido en la dirección: es donde hay que seguir si no se sale.
  const dayUrl = page.url();
  const exit = page.getByRole('navigation').first().getByRole('link', { name: 'Programs' });
  const warning = page.getByRole('alertdialog', { name: 'Leave without saving?' });

  // Escape lo cierra y el foco vuelve al enlace que se pulsó.
  await exit.click();
  await expect(warning).toBeVisible();
  await expect(warning.getByRole('button', { name: 'Stay' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(warning).toBeHidden();
  await expect(exit).toBeFocused();
  await expect(page).toHaveURL(dayUrl);

  await exit.click();
  await warning.getByRole('button', { name: 'Stay' }).click();
  await expect(warning).toBeHidden();
  await expect(page).toHaveURL(dayUrl);
  await expect(page.getByText('You have unsaved changes.')).toBeVisible();

  await exit.click();
  await warning.getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(/\/coach\/programs$/);

  // No se ha guardado: al volver, el borrador se ofrece aparte y, al descartarlo, no está.
  await page.goto(editorUrl);
  const draft = page.getByRole('region', { name: 'You have unsaved changes' });
  await expect(draft).toBeVisible();
  await draft.getByRole('button', { name: 'Discard' }).click();
  await expect(draft).toBeHidden();
  await expect(days.nth(1)).toContainText('Rest');
  await page.reload();
  await expect(days.nth(1)).toContainText('Rest');
  await expect(draft).toBeHidden();
});

test('cerrar sesión con cosas sin subir: dice cuántas y "Cancel" no borra nada', async ({
  page,
}) => {
  const email = await createJoinedClient('NORTE001');
  const { userId } = await signInApi(email, E2E_PASSWORD);
  try {
    await signIn(page, email, '/login', E2E_PASSWORD);
    // Dos cosas en la cola del "teléfono" (en el navegador, localStorage). En pausa, para que
    // no se intenten subir mientras dura el test.
    const key = `athlete-core.user.${userId}.upload-queue`;
    const queue = JSON.stringify(
      ['e2e-pending-1', 'e2e-pending-2'].map((id) => ({
        id,
        kind: 'workout',
        tenantId: 'e2e-tenant',
        tenantName: 'Norte',
        payload: {},
        revision: 1,
        attempts: 0,
        status: 'pending',
        rejection: null,
        pausedUntil: Date.now() + 60 * 60 * 1000,
      })),
    );
    await page.evaluate(
      `window.localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(queue)})`,
    );
    await page.goto('/client/profile');

    const signOut = page.getByRole('button', { name: 'Sign out', exact: true });
    await signOut.click();
    const warning = page.getByRole('alertdialog', {
      name: "You have 2 changes that haven't been uploaded. If you sign out, they will be lost.",
    });
    await expect(warning).toBeVisible();
    await warning.getByRole('button', { name: 'Cancel' }).click();
    await expect(warning).toBeHidden();
    await expect(signOut).toBeFocused();

    // Sigue dentro y la cola, intacta, también después de recargar.
    await page.reload();
    await expect(page).toHaveURL(/\/client\/profile$/);
    expect(await page.evaluate(`window.localStorage.getItem(${JSON.stringify(key)})`)).toBe(queue);
  } finally {
    await archiveFromNorte(email);
  }
});
