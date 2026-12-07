import { expect, test } from '@playwright/test';

import { signIn, signOut } from './helpers';
import { enableFeature, makeTenantPaying, setDisplayName } from './local-sql';
import {
  E2E_PASSWORD,
  createConfirmedUser,
  createJoinedClient,
  createTestBusiness,
  rpc,
  signInApi,
} from './supabase-helpers';

// Pase para un amigo, @usuario y embajadores (PR 6.7), contra Supabase local. Cada test
// crea sus propios negocios y enciende los flags con SQL (`enableFeature`): nacen
// apagados y el seed no los toca. El borrado de pruebas está encendido en local (seed),
// que el pase necesita (D-fase6-8).

test('un cliente crea un pase, una cuenta nueva entra y el coach ve quién la invitó', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Pase');
  enableFeature(business.tenantId, 'friend_pass');
  const clientEmail = await createJoinedClient(business.code);
  const client = await signInApi(clientEmail, E2E_PASSWORD);
  setDisplayName(client.userId, 'Ana Pase');

  // La coach enciende el pase en Ajustes.
  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/settings');
  const toggle = page.getByRole('checkbox', { name: 'Let clients invite a friend' });
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(page.getByText('Nobody has joined with an invite yet.')).toBeVisible();
  await signOut(page);

  // La clienta crea su pase.
  await signIn(page, clientEmail, '/login', E2E_PASSWORD);
  await page.getByRole('button', { name: 'Create invite' }).click();
  const shown = await page.getByTestId('friend-pass-code').innerText();
  const code = shown.replace(/\s/g, '');
  expect(code).toMatch(/^[A-Z0-9]{6,10}$/);
  await signOut(page);

  // Una cuenta nueva entra con el pase.
  const friendEmail = await createConfirmedUser('amigo');
  const friend = await signInApi(friendEmail, E2E_PASSWORD);
  expect(await rpc(friend, 'join_tenant_with_code', { p_code: code })).toMatchObject({
    status: 'joined',
  });
  setDisplayName(friend.userId, 'Luis Amigo');

  // La coach ve quién invitó a quién.
  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/settings');
  await expect(page.getByTestId('invitations-list')).toContainText(
    'Luis Amigo joined with the invite from Ana Pase',
  );
});

test('un negocio comparte su código, otro lo aplica y el primero ve 1 invitado', async ({
  page,
}) => {
  const inviter = await createTestBusiness('E2E Embajadora');
  const invited = await createTestBusiness('E2E Invitada');
  for (const business of [inviter, invited]) {
    enableFeature(business.tenantId, 'coach_referrals');
  }
  makeTenantPaying(inviter.tenantId);

  await signIn(page, inviter.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/billing');
  await expect(page.getByTestId('referral-invited')).toHaveText(
    '0 businesses joined with your code',
  );
  const code = (await page.getByTestId('referral-code').innerText()).replace(/\s/g, '');
  await signOut(page);

  await signIn(page, invited.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/billing');
  await page.getByRole('textbox', { name: 'Code' }).fill(code);
  await page.getByRole('button', { name: 'Apply code' }).click();
  // Al aplicarse, el campo se cambia por el aviso de que ya entró con un código.
  await expect(page.getByText('You joined with another coach’s code.')).toBeVisible();
  await expect(page.getByTestId('referral-claim')).toHaveCount(0);
  await signOut(page);

  await signIn(page, inviter.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/billing');
  await expect(page.getByTestId('referral-invited')).toHaveText('1 business joined with your code');
});

test('con los flags apagados no aparece nada del pase ni de embajadores', async ({ page }) => {
  const business = await createTestBusiness('E2E Sin flags');
  const clientEmail = await createJoinedClient(business.code);

  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/settings');
  await expect(page.getByTestId('sharing-section')).toBeVisible();
  await expect(page.getByTestId('friend-pass-settings')).toHaveCount(0);
  await page.goto('/coach/billing');
  await expect(page.getByTestId('billing-summary')).toBeVisible();
  await expect(page.getByTestId('referral-section')).toHaveCount(0);
  await signOut(page);

  await signIn(page, clientEmail, '/login', E2E_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(page.getByTestId('friend-pass-card')).toHaveCount(0);
});

test('con la app nativa simulada, embajadores no enseña importes', async ({ page }) => {
  const business = await createTestBusiness('E2E Nativa');
  enableFeature(business.tenantId, 'coach_referrals');
  makeTenantPaying(business.tenantId);
  // Capacitor decide la plataforma por este puente (como en el móvil).
  await page.addInitScript(() => {
    Object.assign(globalThis, { androidBridge: { postMessage: () => undefined } });
  });

  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/billing');
  await expect(page.getByTestId('referral-code')).toBeVisible();
  await expect(page.getByTestId('referral-section')).not.toContainText('%');
  await expect(page.getByTestId('referral-section')).not.toContainText(/web/i);
  await expect(page.getByTestId('referral-credit')).toHaveCount(0);
  await expect(page.getByTestId('referral-section')).not.toContainText('€');
});

test('un @usuario que no vale se rechaza con su mensaje; uno válido se guarda', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Usuario');
  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await page.goto('/coach/settings');

  const field = page.getByRole('textbox', { name: 'Instagram username' });
  await field.fill('iron lab!');
  await page.getByRole('button', { name: 'Save username' }).click();
  await expect(
    page.getByText('Use only letters, numbers, dots and underscores (up to 30 characters).'),
  ).toBeVisible();

  await field.fill('@iron.lab');
  await page.getByRole('button', { name: 'Save username' }).click();
  await expect(page.getByText('Username saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Instagram username' })).toHaveValue('iron.lab');
});
