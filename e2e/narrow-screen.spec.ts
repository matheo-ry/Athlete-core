import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { giveNorteProgram, prepare } from './axe-helpers';
import { SEED_PASSWORD, signIn } from './helpers';
import { cutTextOf } from './layout-helpers';
import {
  E2E_PASSWORD,
  archiveFromNorte,
  createJoinedClient,
  select,
  signInApi,
} from './supabase-helpers';

// En el móvil más estrecho (375 px), en los dos idiomas, nada se sale de la pantalla ni se
// corta (D-375-1). Son las mismas pantallas que las de accesibilidad.

const DIEGO_ID = '20000000-0000-4000-8000-000000000004';
const MOBILE = { width: 375, height: 812 };

/**
 * A partir de la siguiente carga, la app sale en ese idioma. Con sesión manda el idioma del
 * perfil (D-058): se cambia en la respuesta, sin tocar la base, que comparten otros tests.
 */
async function useLanguage(page: Page, language: 'en' | 'es'): Promise<void> {
  await page.addInitScript(`window.localStorage.setItem('athlete-core.language', '${language}')`);
  await page.route('**/rest/v1/profiles?*', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.fallback();
      return;
    }
    const response = await route.fetch();
    const body = (await response.text()).replace(/"locale":"(en|es)"/g, `"locale":"${language}"`);
    await route.fulfill({ response, body });
  });
}

/** Comprueba lo que se ve, después de asegurar que de verdad está en el idioma pedido. */
async function check(page: Page, language: 'en' | 'es', screen: string): Promise<string[]> {
  const found = await cutTextOf(page, screen);
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  return found;
}

async function scan(
  page: Page,
  language: 'en' | 'es',
  screens: readonly (readonly [string, string])[],
) {
  const found: string[] = [];
  for (const [name, path] of screens) {
    await page.goto(path);
    found.push(...(await check(page, language, name)));
  }
  return found;
}

// Para que un «sin cortes» signifique algo: si la comprobación dejara de mirar, esto fallaría.
test('detecta lo que se sale y lo que se corta', async ({ page }) => {
  await prepare(page, MOBILE);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.addScriptTag({
    content: `document.body.insertAdjacentHTML(
      'beforeend',
      '<button type="button" style="width:40px;white-space:nowrap">Guardar los cambios</button><p style="width:40px;overflow:hidden;white-space:nowrap">Texto cortado sin puntos</p><p style="width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Elipsis sin título</p><p title="x" style="width:40px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Elipsis con título</p><div style="width:500px">Demasiado ancho</div>')`,
  });
  const found = (await cutTextOf(page, 'prueba')).join('\n');
  expect(found).toContain('Guardar los cambios');
  expect(found).toContain('Texto cortado sin puntos');
  expect(found).toContain('se desplaza en horizontal');
  expect(found).toContain('Elipsis sin título');
  expect(found).not.toContain('Elipsis con título');
});

for (const language of ['en', 'es'] as const) {
  test.describe(`a 375 px en ${language}`, () => {
    test.beforeEach(async ({ page }) => {
      await prepare(page, MOBILE);
    });

    test('las pantallas públicas', async ({ page }) => {
      test.slow();
      await useLanguage(page, language);
      const found = await scan(page, language, [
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
      expect(found).toEqual([]);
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

      await useLanguage(page, language);
      const found = await scan(page, language, [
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

      await useLanguage(page, language);
      const found = await scan(page, language, [
        ['inicio', '/client'],
        ['rutina', '/client/program'],
        ['progreso', '/client/progress'],
        ['perfil y ajustes', '/client/profile'],
      ]);
      await page.goto('/client/progress');
      await page
        .getByRole('button', { name: /^(Achievements & motivation|Logros y motivación)$/ })
        .click();
      found.push(...(await check(page, language, 'progreso: logros')));
      expect(found).toEqual([]);
    });

    test('el entreno en curso', async ({ page }) => {
      test.slow();
      const email = await createJoinedClient('NORTE001');
      const client = await signInApi(email, E2E_PASSWORD);
      giveNorteProgram(client.userId);
      try {
        await signIn(page, email, '/login', E2E_PASSWORD);
        await useLanguage(page, language);
        await page.goto('/client/workout?day=1');
        const before = await check(page, language, 'antes de empezar');
        await page
          .getByRole('button', { name: /^(Start workout|Empezar entreno|Iniciar entreno)$/ })
          .click();
        const list = page.getByRole('list', {
          name: /^(Workout exercises|Ejercicios del entreno)$/,
        });
        await expect(list).toBeVisible();
        const started = await check(page, language, 'entreno en curso');
        await list.getByRole('link').first().click();
        await expect(page.getByRole('listitem', { name: /^(Set|Serie) 1$/ })).toBeVisible();
        const exercise = await check(page, language, 'ejercicio del entreno');
        expect([...before, ...started, ...exercise]).toEqual([]);
      } finally {
        await archiveFromNorte(email);
      }
    });
  });
}
