import { expect, test } from '@playwright/test';

import { VIEWPORTS, giveNorteProgram, prepare, scan, violationsOf } from './axe-helpers';
import { SEED_PASSWORD, signIn } from './helpers';
import {
  E2E_PASSWORD,
  archiveFromNorte,
  createJoinedClient,
  select,
  signInApi,
} from './supabase-helpers';

// Accesibilidad automática (D-a11y-axe-1): axe con las reglas WCAG 2.0 A y AA en las
// pantallas principales del coach y del cliente, en ancho de móvil y de escritorio, con los
// datos inventados del seed. Solo cuentan las infracciones «serious» y «critical».

const DIEGO_ID = '20000000-0000-4000-8000-000000000004';

// Para que un «sin infracciones» signifique algo: si axe dejara de mirar, esto fallaría.
test('axe detecta un botón sin nombre y un texto sin contraste', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.addScriptTag({
    content: `document.body.insertAdjacentHTML('beforeend',
      '<button type="button"></button><p style="color:#777;background:#888">bajo contraste</p>')`,
  });
  const found = (await violationsOf(page, 'prueba')).join('\n');
  expect(found).toContain('button-name');
  expect(found).toContain('color-contrast');
});

for (const viewport of VIEWPORTS) {
  test.describe(`accesibilidad en ${viewport.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await prepare(page, viewport.size);
    });

    test('las pantallas del coach', async ({ page }) => {
      test.slow();
      const coach = await signInApi('coach.norte@example.com', SEED_PASSWORD);
      const [template] = (await select(
        coach,
        'programs?select=id&client_id=is.null&order=name&limit=1',
      )) as { id: string }[];

      await signIn(page, 'coach.norte@example.com');
      await expect(page).toHaveURL(/\/coach$/);

      const found = await scan(page, [
        ['inicio', '/coach'],
        ['clientes', '/coach/clients'],
        ['ficha: resumen', `/coach/clients/${DIEGO_ID}`],
        ['rutinas', '/coach/programs'],
        ['editor', `/coach/programs/${template?.id ?? ''}`],
        ['ejercicios', '/coach/exercises'],
        ['ajustes', '/coach/settings'],
        ['plan y facturación', '/coach/billing'],
      ]);
      expect(found).toEqual([]);
    });

    test('las pantallas del cliente', async ({ page }) => {
      test.slow();
      await signIn(page, 'ana@example.com');
      await expect(page).toHaveURL(/\/client$/);

      const found = await scan(page, [
        ['inicio', '/client'],
        ['rutina', '/client/program'],
        ['progreso', '/client/progress'],
        ['perfil y ajustes', '/client/profile'],
      ]);
      expect(found).toEqual([]);
    });

    test('el entreno en curso', async ({ page }) => {
      test.slow();
      // Un cliente propio, con una copia de una rutina de Norte: así no se toca a nadie del seed.
      const email = await createJoinedClient('NORTE001');
      const client = await signInApi(email, E2E_PASSWORD);
      giveNorteProgram(client.userId);
      try {
        await signIn(page, email, '/login', E2E_PASSWORD);
        await page.goto('/client/workout?day=1');
        const before = await violationsOf(page, 'antes de empezar');
        await page.getByRole('button', { name: 'Start workout' }).click();
        const list = page.getByRole('list', { name: 'Workout exercises' });
        await expect(list).toBeVisible();
        const started = await violationsOf(page, 'entreno en curso');
        await list.getByRole('link').first().click();
        await expect(page.getByRole('listitem', { name: /^Set 1$/ })).toBeVisible();
        const exercise = await violationsOf(page, 'ejercicio del entreno');
        expect([...before, ...started, ...exercise]).toEqual([]);
      } finally {
        await archiveFromNorte(email);
      }
    });
  });
}
