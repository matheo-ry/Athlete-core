import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { VIEWPORTS, giveNorteProgram, prepare, scan, violationsOf } from './axe-helpers';
import { signIn } from './helpers';
import {
  E2E_PASSWORD,
  archiveFromNorte,
  createConfirmedUser,
  createJoinedClient,
  createTestBusiness,
  signInApi,
  uniqueEmail,
} from './supabase-helpers';

// Axe en las pantallas públicas y en los diálogos principales (D-a11y-axe-1). Los diálogos se
// abren y se cancelan: nada se cambia en los datos del seed.

const DIEGO_ID = '20000000-0000-4000-8000-000000000004';
const FRAN_ID = '20000000-0000-4000-8000-000000000006';

async function openAndScan(page: Page, screen: string, opener: string, found: string[]) {
  await page.getByRole('button', { name: opener, exact: true }).first().click();
  found.push(...(await violationsOf(page, screen)));
}

for (const viewport of VIEWPORTS) {
  test.describe(`accesibilidad de lo público y los diálogos en ${viewport.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await prepare(page, viewport.size);
    });

    test('las pantallas públicas', async ({ page }) => {
      test.slow();
      const found = await scan(page, [
        ['primera pantalla', '/start'],
        ['entrar', '/login'],
        ['entrar con código', '/login/code'],
        ['registro', '/signup'],
        ['recuperar contraseña', '/reset-password'],
        ['unirse', '/join?code=NORTE001'],
        ['términos', '/legal/terms'],
        ['privacidad', '/legal/privacy'],
        ['condiciones del coach', '/legal/coach-terms'],
        ['borrar cuenta', '/legal/delete-account'],
        ['no existe', '/no-such-page'],
      ]);

      // /verify solo existe en mitad de un registro.
      await page.goto('/signup');
      await page.getByLabel('Name').fill('E2E Nuevo');
      await page.getByLabel('Email').fill(uniqueEmail('a11y'));
      await page.getByLabel('Password', { exact: true }).fill('my-signup-password');
      await page.getByRole('checkbox').check();
      await page.getByRole('button', { name: 'Create account' }).click();
      await expect(page).toHaveURL(/\/verify$/);
      found.push(...(await violationsOf(page, 'verificar el email')));
      expect(found).toEqual([]);
    });

    test('bienvenida, crear negocio y elegir espacio', async ({ page, browser }) => {
      test.slow();
      await signIn(page, await createConfirmedUser('a11y'), '/login', E2E_PASSWORD);
      await expect(page).toHaveURL(/\/welcome$/);
      const found = await violationsOf(page, 'bienvenida');
      await page.goto('/create-business');
      found.push(...(await violationsOf(page, 'crear negocio')));

      const other = await browser.newContext({ locale: 'en-US', viewport: viewport.size });
      const second = await other.newPage();
      await prepare(second, viewport.size);
      await signIn(second, 'coach.iron@example.com');
      await expect(second).toHaveURL(/\/select$/);
      found.push(...(await violationsOf(second, 'elegir espacio')));
      await other.close();
      expect(found).toEqual([]);
    });

    test('los diálogos del coach', async ({ page }) => {
      test.slow();
      await signIn(page, 'coach.norte@example.com');
      await expect(page).toHaveURL(/\/coach$/);
      const found: string[] = [];

      await page.goto(`/coach/clients/${DIEGO_ID}`);
      await openAndScan(page, 'dar de baja', 'Remove client', found);

      await page.goto(`/coach/clients/${FRAN_ID}`);
      await openAndScan(page, 'borrar para siempre', 'Delete data forever', found);

      await page.goto('/coach/programs');
      await page
        .getByRole('button', { name: /^Assign: / })
        .first()
        .click();
      await expect(page.getByRole('dialog').getByRole('checkbox').first()).toBeVisible();
      found.push(...(await violationsOf(page, 'asignar rutina')));
      expect(found).toEqual([]);
    });

    test('los diálogos del cliente', async ({ page }) => {
      test.slow();
      await signIn(page, 'ana@example.com');
      await expect(page).toHaveURL(/\/client$/);
      const found: string[] = [];

      await page.goto('/client/profile');
      await openAndScan(page, 'retirar permiso de salud', 'Withdraw permission', found);
      await page.goto('/client/profile');
      await openAndScan(page, 'dejar al coach', 'Leave this coach', found);
      await page.goto('/client/profile');
      await openAndScan(page, 'borrar la cuenta', 'Delete my account', found);
      expect(found).toEqual([]);
    });

    test('el aviso de salud y cambiar de ejercicio', async ({ page }) => {
      test.slow();
      const business = await createTestBusiness(`E2E A11y ${Date.now().toString().slice(-5)}`);
      const newcomer = await createJoinedClient(business.code);
      await signIn(page, newcomer, '/login', E2E_PASSWORD, { showHealthConsentPrompt: true });
      await expect(page.getByRole('dialog', { name: 'Your health data' })).toBeVisible();
      const found = await violationsOf(page, 'consentimiento de salud');

      const email = await createJoinedClient('NORTE001');
      const client = await signInApi(email, E2E_PASSWORD);
      giveNorteProgram(client.userId);
      try {
        await page.context().clearCookies();
        await page.evaluate(() => localStorage.clear());
        await signIn(page, email, '/login', E2E_PASSWORD);
        await page.goto('/client/workout?day=1');
        await page.getByRole('button', { name: 'Start workout' }).click();
        await page
          .getByRole('list', { name: 'Workout exercises' })
          .getByRole('link')
          .first()
          .click();
        await openAndScan(page, 'cambiar de ejercicio', 'Change exercise', found);
        expect(found).toEqual([]);
      } finally {
        await archiveFromNorte(email);
      }
    });

    test('corregir un entreno anterior', async ({ page }) => {
      test.slow();
      await signIn(page, 'ana@example.com');
      await expect(page).toHaveURL(/\/client$/);
      await page.goto('/client/history');
      await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await violationsOf(page, 'corregir entreno')).toEqual([]);
    });
  });
}
