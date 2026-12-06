import { expect, test } from '@playwright/test';

import { chooseSpace, signIn, signOut } from './helpers';
import { runLocalSql, setTenantStatus } from './local-sql';
import { E2E_PASSWORD, createJoinedClient, createTestBusiness } from './supabase-helpers';

// "Plan y facturación" y el estado del negocio (PR 5.9), contra Supabase local.
// Solo el primer test usa Iron Lab, y solo para leer. Los que cambian el estado
// del negocio crean el suyo: así no dejan a Iron Lab suspendido para los demás
// tests, que van en paralelo. El estado se cambia con SQL en la base local.

test('como coach.iron en la web: mi plan, mis plazas y los precios del catálogo', async ({
  page,
}) => {
  await signIn(page, 'coach.iron@example.com');
  await chooseSpace(page, 'Iron Lab');
  await page.goto('/coach/settings');
  await page.getByRole('link', { name: /Plan and billing/ }).click();

  const summary = page.getByTestId('billing-summary');
  await expect(summary.getByText('Free')).toBeVisible();
  await expect(summary.getByText('3 of 3 spots used')).toBeVisible();
  // Precios inventados del seed (P5-D2), en céntimos y formateados por idioma.
  await expect(page.getByTestId('plan-starter').getByText('€19 / month')).toBeVisible();
  await expect(
    page.getByTestId('plan-starter').getByText('€190 / year · you save €38'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change plan' })).toBeDisabled();
});

test('suspendido: el cliente ve la cuenta en pausa y la coach llega a "Plan y facturación"', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Pausa');
  const client = await createJoinedClient(business.code);
  // Una marca propia (rojo), para comprobar que la pantalla de pausa no la usa.
  runLocalSql(
    `update public.tenants set branding = jsonb_set(branding, '{colors,primary}', '"#DC2626"')
     where id = '${business.tenantId}'`,
  );
  setTenantStatus(business.tenantId, 'suspended');

  await signIn(page, client, '/login', E2E_PASSWORD);
  await expect(
    page.getByRole('heading', { name: 'E2E Pausa has their account paused' }),
  ).toBeVisible();
  await expect(page.getByLabel("Your coach's code")).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('style', /--brand-primary: #2563eb;/);
  await signOut(page);

  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/clients');
  await expect(page).toHaveURL(/\/coach\/billing$/);
  await expect(page.getByTestId('tenant-status-notice')).toContainText('Your account is paused');
});

test('pago pendiente: el cliente no ve ningún aviso; la coach, sí', async ({ page }) => {
  const business = await createTestBusiness('E2E Pendiente');
  const client = await createJoinedClient(business.code);
  setTenantStatus(business.tenantId, 'past_due');

  await signIn(page, client, '/login', E2E_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(page.getByTestId('tenant-paused')).toHaveCount(0);
  await expect(page.getByText(/payment/i)).toHaveCount(0);
  await signOut(page);

  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await expect(page.getByTestId('past-due-banner')).toBeVisible();
});
