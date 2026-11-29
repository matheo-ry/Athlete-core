import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { chooseSpace, signIn } from './helpers';
import { E2E_PASSWORD, createJoinedClient, createTestBusiness } from './supabase-helpers';

// "Descargar mis datos" (D-fase4-10) y "Borrar mi cuenta" (D-fase4-9), contra
// Supabase local. Solo se borran cuentas creadas por el propio test: Ana y la
// coach de Iron Lab del seed se usan para lo que no borra nada.

async function openDeleteDialog(page: Page) {
  await page.getByRole('button', { name: 'Delete my account', exact: true }).click();
  return page.getByRole('alertdialog', { name: 'Delete account' });
}

test('Ana descarga un JSON con sus entrenos y sin nada de Bruno', async ({ page }) => {
  await signIn(page, 'ana@example.com');
  await page.goto('/client/profile');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data' }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/^athlete-core-my-data-\d{4}-\d{2}-\d{2}\.json$/);
  const text = await readFile(await download.path(), 'utf8');
  const data = JSON.parse(text) as { schema_version: number; workouts: unknown[] };
  expect(data.schema_version).toBe(1);
  expect(data.workouts.length).toBeGreaterThan(0);
  expect(text).toContain('ana@example.com');
  expect(text.toLowerCase()).not.toContain('bruno');
  await expect(page.getByRole('status')).toHaveText('Your data is ready.');
});

test('el cliente borra su cuenta: con la contraseña mala no pasa nada; con la buena llega a /start y ya no puede entrar', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Borrar cuenta');
  const client = await createJoinedClient(business.code);

  await signIn(page, client, '/login', E2E_PASSWORD);
  await page.goto('/client/profile');
  const dialog = await openDeleteDialog(page);
  await dialog.getByLabel('Your password').fill('not-the-password');
  await dialog.getByRole('button', { name: 'Delete my account for good' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('The password is not correct.');

  // No se ha borrado nada: la sesión sigue y el perfil está.
  await page.reload();
  await expect(page).toHaveURL(/\/client\/profile$/);

  const again = await openDeleteDialog(page);
  await again.getByLabel('Your password').fill(E2E_PASSWORD);
  await again.getByRole('button', { name: 'Delete my account for good' }).click();

  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole('status')).toHaveText('Your account has been deleted.');

  // Volver a entrar con ese email falla: la cuenta ya no existe.
  await page.goto('/login');
  await page.getByLabel('Email').fill(client);
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('alert')).toBeVisible();
});

test('la coach de Iron Lab, con clientes activos, no puede borrar su cuenta', async ({ page }) => {
  await signIn(page, 'coach.iron@example.com');
  await chooseSpace(page, 'Iron Lab');
  await page.goto('/coach/settings');

  const dialog = await openDeleteDialog(page);
  await dialog.getByLabel('Your password').fill('password123');
  await dialog.getByRole('button', { name: 'Delete my account for good' }).click();

  await expect(
    dialog.getByText('First remove your clients: you still have active clients in your business.'),
  ).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Go to Clients' })).toBeVisible();
  // Sigue dentro.
  await page.reload();
  await expect(page).toHaveURL(/\/coach\/settings$/);
});
