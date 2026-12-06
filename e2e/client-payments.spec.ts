import { expect, test } from '@playwright/test';

import { signIn } from './helpers';
import { enableClientPayments, setBlockUnpaid, setClientPayment } from './local-sql';
import {
  E2E_PASSWORD,
  createJoinedClient,
  createTestBusiness,
  rpc,
  signInApi,
} from './supabase-helpers';

// Cuotas de los clientes (PR 6.9), contra Supabase local. Cada test crea su propio
// negocio: el estado de pago se escribe con SQL, como lo dejaría el proveedor (6.14).

test('con el flag apagado no aparece nada, ni para la coach ni para el cliente', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Cuotas Off');
  const email = await createJoinedClient(business.code);
  const client = await signInApi(email, E2E_PASSWORD);
  // Aunque haya un estado guardado, con el flag apagado la base de datos no lo da.
  setClientPayment(business.tenantId, client.userId, 'unpaid');
  setBlockUnpaid(business.tenantId, true);

  await signIn(page, email, '/login', E2E_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(page.getByTestId('payment-blocked')).toHaveCount(0);
  await expect(page.getByTestId('past-due-notice')).toHaveCount(0);
});

test('past_due avisa, unpaid con bloqueo cierra la puerta y al volver a active entra sin reiniciar', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Cuotas');
  const email = await createJoinedClient(business.code);
  const client = await signInApi(email, E2E_PASSWORD);
  enableClientPayments(business.tenantId);

  setClientPayment(business.tenantId, client.userId, 'past_due');
  await signIn(page, email, '/login', E2E_PASSWORD);
  await expect(page.getByTestId('past-due-notice')).toContainText('Your fee with E2E Cuotas');
  await expect(page.getByRole('link', { name: 'Training' })).toBeVisible();
  // Nada de importes ni enlaces de pago en el aviso.
  await expect(page.getByTestId('past-due-notice').getByRole('link')).toHaveCount(0);

  // Sin pagar y con el bloqueo encendido, la pantalla de cuota pendiente, sin errores.
  setBlockUnpaid(business.tenantId, true);
  setClientPayment(business.tenantId, client.userId, 'unpaid');
  await page.evaluate("window.dispatchEvent(new Event('visibilitychange'))");
  await expect(
    page.getByRole('heading', { name: 'Your access with E2E Cuotas is on hold' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /try again/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'My account and my data' })).toBeVisible();

  // Paga: vuelve a entrar sin cerrar sesión ni recargar.
  setClientPayment(business.tenantId, client.userId, 'active');
  await page.evaluate("window.dispatchEvent(new Event('visibilitychange'))");
  await expect(page.getByTestId('payment-blocked')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Training' })).toBeVisible();
});

test('la coach crea una cuota, se la da a un cliente y enciende el bloqueo', async ({ page }) => {
  const business = await createTestBusiness('E2E Cuotas Coach');
  await createJoinedClient(business.code);
  enableClientPayments(business.tenantId);

  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/settings');
  await page.getByRole('link', { name: /Client fees/ }).click();
  await expect(page.getByRole('heading', { name: 'Client fees' })).toBeVisible();
  await expect(page.getByTestId('client-fees-connect').getByRole('button')).toBeDisabled();

  await page.getByLabel('Fee name').fill('Duo');
  await page.getByLabel(/Monthly amount/).fill('39.50');
  await page.getByRole('button', { name: 'Create fee' }).click();
  await expect(page.getByTestId('fee-list')).toContainText('€39.50 / month');

  const row = page.getByTestId('client-fee-list').getByRole('listitem').first();
  await row.getByRole('combobox').selectOption({ label: 'Duo · €39.50' });
  await expect(row.getByRole('combobox')).toHaveValue(/.+/);

  await page.getByLabel(/Block clients who haven/).click();
  await expect(page.getByLabel(/Block clients who haven/)).toBeChecked();
  await page.reload();
  await expect(page.getByLabel(/Block clients who haven/)).toBeChecked();
});

test('un cliente bloqueado abre su perfil: retira su permiso de salud, exporta sus datos y deja al coach', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Cuotas Cuenta');
  const email = await createJoinedClient(business.code);
  const client = await signInApi(email, E2E_PASSWORD);
  // Da el permiso de salud antes de que lo bloqueen.
  await rpc(client, 'grant_health_consent', {
    p_tenant: business.tenantId,
    p_text_version: '2026-11-draft',
  });
  enableClientPayments(business.tenantId);
  setBlockUnpaid(business.tenantId, true);
  setClientPayment(business.tenantId, client.userId, 'unpaid');

  await signIn(page, email, '/login', E2E_PASSWORD);
  await expect(page.getByTestId('payment-blocked')).toBeVisible();
  await page.getByRole('link', { name: 'My account and my data' }).click();

  // Ve que lo tiene dado y puede retirarlo (RGPD art. 7.3); no puede darlo de nuevo.
  await expect(page.getByTestId('health-consent-status')).toContainText('Permission given on');
  await page.getByRole('button', { name: 'Withdraw permission' }).click();
  await page.getByRole('button', { name: 'Withdraw and delete' }).click();
  await expect(page.getByTestId('health-consent-status')).toContainText('Permission withdrawn on');
  await expect(page.getByRole('button', { name: 'Give permission' })).toHaveCount(0);

  // Exporta sus datos.
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data' }).click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/^athlete-core-my-data-/);

  // Y deja al coach.
  await page.getByRole('button', { name: 'Leave this coach' }).click();
  await page.getByRole('button', { name: 'Yes, leave E2E Cuotas Cuenta' }).click();
  await expect(page).toHaveURL(/\/welcome$/);
});
