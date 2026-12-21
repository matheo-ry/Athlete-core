import { expect, test } from '@playwright/test';

import { signIn } from './helpers';
import { insertWorkout } from './local-sql';
import {
  E2E_PASSWORD,
  createJoinedClient,
  createTestBusiness,
  signInApi,
} from './supabase-helpers';

// La pestaña "Resumen" de la ficha del cliente (PR 7.5), contra Supabase local.

const suffix = () => Date.now().toString().slice(-5);

test('la ficha abre en "Resumen" con el último entreno y, sin permiso de salud, el aviso y ningún peso', async ({
  page,
}) => {
  const business = await createTestBusiness(`E2E Resumen ${suffix()}`);
  const client = await signInApi(await createJoinedClient(business.code), E2E_PASSWORD);
  insertWorkout(business.tenantId, client.userId);

  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await expect(page).toHaveURL(/\/coach$/);
  await page.goto(`/coach/clients/${client.userId}`);

  // La primera pestaña y la abierta.
  await expect(page.getByRole('button', { name: 'Summary' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('heading', { name: 'Compliance', level: 2 })).toBeVisible();
  const last = page.getByRole('heading', { name: 'Last workout and frequency', level: 2 });
  await expect(last).toBeVisible();
  // Entrenó hoy.
  await expect(last.locator('xpath=ancestor::section[1]')).toContainText('Today');

  // Sin permiso de salud: el aviso y ningún peso (D-126).
  const weight = page.getByRole('heading', { name: 'Body weight', level: 2 }).locator('xpath=..');
  await expect(weight.getByTestId('summary-consent-notice')).toBeVisible();
  await expect(weight).not.toContainText(/\d\s?(kg|lb)/);

  // Cada sección cabe en el ancho de un móvil.
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole('heading', { name: 'Streak', level: 2 })).toBeVisible();
});
