import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { signIn, signOut } from './helpers';
import {
  E2E_PASSWORD,
  createJoinedClient,
  createTestBusiness,
  rpc,
  signInApi,
} from './supabase-helpers';

// Dejar a un coach (D-fase4-7) y borrar para siempre a un cliente dado de baja
// (D-fase4-8), contra Supabase local. Cada test crea su propio negocio: no toca
// a los clientes del seed, que usan los demás tests.

function signInAs(page: Page, email: string) {
  return signIn(page, email, '/login', E2E_PASSWORD);
}

test('el cliente deja a su coach: llega a la bienvenida, sale en "Dados de baja" y no vuelve solo con el código', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Dejar');
  const client = await createJoinedClient(business.code);

  await signInAs(page, client);
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await page.goto('/client/profile');
  await page.getByRole('button', { name: 'Leave this coach' }).click();
  await expect(
    page.getByText(
      'You will lose access to E2E Dejar. To come back, they will have to reactivate you.',
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Yes, leave E2E Dejar' }).click();

  await expect(page).toHaveURL(/\/welcome$/);
  await expect(
    page.getByRole('heading', { name: 'You no longer have access to E2E Dejar' }),
  ).toBeVisible();

  // Con el código del coach que ha dejado: el mensaje neutro (D-fase4-7).
  await page.getByLabel("Your coach's code").fill(business.code);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Join' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    "You're not active with this coach. Ask them to reactivate you.",
  );
  await signOut(page);

  // La coach lo ve en "Dados de baja", y la plaza queda libre.
  await signInAs(page, business.coachEmail);
  await page.goto('/coach/clients');
  await expect(page.getByText('0 of 3 spots')).toBeVisible();
  await page.getByRole('button', { name: 'Removed' }).click();
  await expect(page.getByRole('list').getByText('E2E Test')).toBeVisible();
});

test('la coach borra para siempre a un cliente dado de baja escribiendo DELETE', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Borrar');
  const client = await createJoinedClient(business.code);
  const clientSession = await signInApi(client, E2E_PASSWORD);
  await rpc(business.coach, 'archive_client', {
    p_tenant: business.tenantId,
    p_user: clientSession.userId,
  });

  await signInAs(page, business.coachEmail);
  await page.goto('/coach/clients');
  await page.getByRole('button', { name: 'Removed' }).click();
  await page.getByRole('link', { name: /E2E Test/ }).click();
  await page.getByRole('button', { name: 'Delete data forever' }).click();

  // Sin la palabra, el botón sigue desactivado.
  const confirm = page.getByRole('button', { name: 'Delete forever' });
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Type DELETE to confirm').fill('DELET');
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Type DELETE to confirm').fill('DELETE');
  await confirm.click();

  // Vuelve a la lista y ya no sale en ninguna pestaña.
  await expect(page).toHaveURL(/\/coach\/clients$/);
  await page.getByRole('button', { name: 'Removed' }).click();
  await expect(page.getByText('No removed clients')).toBeVisible();
  await expect(page.getByText('E2E Test')).toHaveCount(0);

  // La cuenta del cliente sigue: puede volver con el código como cliente nuevo.
  expect(
    await rpc(clientSession, 'join_tenant_with_code', { p_code: business.code }),
  ).toMatchObject({ status: 'joined' });
  await page.reload();
  await expect(page.getByText('1 of 3 spots')).toBeVisible();
});
