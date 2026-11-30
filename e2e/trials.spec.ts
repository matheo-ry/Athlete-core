import { expect, test } from '@playwright/test';

import { signIn } from './helpers';
import {
  E2E_PASSWORD,
  createConfirmedUser,
  createTestBusiness,
  rpc,
  signInApi,
} from './supabase-helpers';

// Pruebas gratuitas, pantallas del coach (PR 5.7), contra Supabase local. Cada
// test crea su propio negocio: así una prueba no cambia la lista ni las plazas
// de Iron Lab, que usan los demás tests.

test('la coach crea un código de prueba de 7 días; quien entra con él sale "En prueba" y no gasta plaza', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Prueba');

  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/clients');
  await expect(page.getByText('0 of 3 spots')).toBeVisible();

  // 7 días es la opción de partida.
  await expect(page.getByRole('button', { name: '7 days' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Create trial code' }).click();
  await expect(page.getByText('7-day trial')).toBeVisible();
  const trialCode = (await page.getByTestId('trial-code').innerText()).replace(/\s/g, '');
  expect(trialCode).toMatch(/^[A-Z0-9]{8}$/);
  // El código normal sigue ahí, aparte.
  await expect(page.getByTestId('invite-code')).toBeVisible();

  // Una cuenta nueva entra con el código de prueba.
  const email = await createConfirmedUser('trial');
  const session = await signInApi(email, E2E_PASSWORD);
  expect(await rpc(session, 'join_tenant_with_code', { p_code: trialCode })).toMatchObject({
    status: 'joined',
  });

  await page.reload();
  const row = page.getByRole('listitem').filter({ hasText: 'E2E Test' });
  await expect(row.getByText('On trial · 7 days left')).toBeVisible();
  await expect(page.getByText('0 of 3 spots')).toBeVisible();
});

test('"Cómo contactarme": "hola" no se guarda; un enlace de WhatsApp, sí', async ({ page }) => {
  const business = await createTestBusiness('E2E Contacto');

  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/settings');
  const field = page.getByRole('textbox', { name: 'Link, phone or email' });

  await field.fill('hola');
  await page.getByRole('button', { name: 'Save contact' }).click();
  await expect(
    page.getByText('Write a link that starts with https://, tel: or mailto:.'),
  ).toBeVisible();
  await page.reload();
  await expect(field).toHaveValue('');

  await field.fill('https://wa.me/34600000000');
  await page.getByRole('button', { name: 'Save contact' }).click();
  await expect(page.getByText('Contact saved.')).toBeVisible();
  await page.reload();
  await expect(field).toHaveValue('https://wa.me/34600000000');
});
