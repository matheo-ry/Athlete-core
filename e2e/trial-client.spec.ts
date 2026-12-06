import { expect, test } from '@playwright/test';

import { signIn } from './helpers';
import { expireTrial, insertWorkout } from './local-sql';
import {
  E2E_PASSWORD,
  createConfirmedUser,
  createTestBusiness,
  rpc,
  signInApi,
} from './supabase-helpers';

// Lo que ve el cliente en prueba y al acabarla (PR 5.8), contra Supabase local.
// Cada test crea su propio negocio (plan free, 3 plazas): así no cambia las
// plazas ni la lista de Iron Lab, que usan los demás tests. La prueba se
// caduca con SQL en la base local (`local-sql.ts`).

test('en prueba ve los días que le quedan; caducada, el cierre; con el código de su coach vuelve a su inicio con su historial', async ({
  page,
}) => {
  const business = await createTestBusiness('E2E Cierre');
  const trialCode = (await rpc(business.coach, 'create_trial_invite', {
    p_tenant_id: business.tenantId,
    p_days: 7,
  })) as string;

  const email = await createConfirmedUser('trial');
  const session = await signInApi(email, E2E_PASSWORD);
  expect(await rpc(session, 'join_tenant_with_code', { p_code: trialCode })).toMatchObject({
    status: 'joined',
  });
  const workoutId = insertWorkout(business.tenantId, session.userId);

  // 1. En prueba: el aviso discreto en su inicio.
  await signIn(page, email, '/login', E2E_PASSWORD);
  await expect(page.getByText('Trial with E2E Cierre · 7 days left')).toBeVisible();

  // 2. Caducada: el resumen, y "Training" no se abre.
  expireTrial(business.tenantId, session.userId);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Your trial with E2E Cierre has ended' }),
  ).toBeVisible();
  await expect(page.getByTestId('trial-days')).toHaveText(/^Days trained\s*1$/);
  // En local el borrado automático está encendido (seed): dice cuántos días quedan (PR 5.5).
  await expect(page.getByText(/You have \d days; after that it will be deleted/)).toBeVisible();
  const training = page.getByRole('link', { name: 'Training' });
  await expect(training).toHaveAttribute('aria-disabled', 'true');
  await training.click({ force: true });
  await expect(page).toHaveURL(/\/client$/);
  await page.goto('/client/history');
  await expect(page.getByTestId('trial-closing')).toBeVisible();

  // 3. Escribe el código normal de su coach: pasa a cliente con todo lo suyo.
  await page.goto('/client');
  await page.getByRole('link', { name: 'I have my coach’s code' }).click();
  await page.getByLabel("Your coach's code").fill(business.code);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Join' }).click();
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(page.getByTestId('trial-closing')).toHaveCount(0);
  await expect(page.getByText(/Trial with/)).toHaveCount(0);
  // Por la barra, no con page.goto: los módulos tienen que volver sin recargar.
  await page.getByRole('link', { name: 'My workouts' }).click();
  await expect(page).toHaveURL(/\/client\/history$/);
  await expect(page.getByTestId(`workout-card-${workoutId}`)).toBeVisible();
});
