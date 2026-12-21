import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { SEED_PASSWORD, signIn } from './helpers';
import { runLocalSql } from './local-sql';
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

const VIEWPORTS = [
  { name: 'móvil', size: { width: 375, height: 812 } },
  { name: 'escritorio', size: { width: 1280, height: 800 } },
] as const;

const DIEGO_ID = '20000000-0000-4000-8000-000000000004';

/**
 * Lo que se sabe que falla y no se arregla sin rediseño: regla de axe, un trozo del
 * selector afectado y el porqué. Cada entrada tiene que explicarse; vacía es lo ideal.
 */
const EXCEPTIONS: { rule: string; selector: string; reason: string }[] = [];

/** Las infracciones graves de la pantalla que se está viendo, en una línea cada una. */
async function violationsOf(page: Page, screen: string): Promise<string[]> {
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading').first()).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  return violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .flatMap(({ id, nodes }) =>
      nodes
        .map((node) => ({ id, target: node.target.join(' '), why: node.failureSummary ?? '' }))
        .filter(
          (found) =>
            !EXCEPTIONS.some((e) => e.rule === found.id && found.target.includes(e.selector)),
        )
        .map(
          (found) =>
            `[${screen}] ${found.id} · ${found.target} · ${found.why.replace(/\s+/g, ' ')}`,
        ),
    );
}

async function scan(page: Page, screens: readonly (readonly [string, string])[]) {
  const found: string[] = [];
  for (const [name, path] of screens) {
    await page.goto(path);
    found.push(...(await violationsOf(page, name)));
  }
  return found;
}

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
      await page.setViewportSize(viewport.size);
      // Sin animaciones: a medio fundido, el contraste que mide axe no es el real.
      await page.emulateMedia({ reducedMotion: 'reduce' });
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
      runLocalSql(
        `select private.copy_program(p.tenant_id, p.id, p.name, '${client.userId}', current_date - 7, 'list', p.created_by)
         from public.programs p join public.tenant_invites i on i.tenant_id = p.tenant_id
         where i.code = 'NORTE001' and p.name = 'Fuerza básica' and p.client_id is null`,
      );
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
