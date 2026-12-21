import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { prepare } from './axe-helpers';
import { signIn } from './helpers';
import { check, useLanguage } from './layout-helpers';
import { STRESS, seedStress } from './stress-data';
import {
  E2E_PASSWORD,
  createJoinedClient,
  createTestBusiness,
  signInApi,
} from './supabase-helpers';

// A 375 px y en español (los textos más largos), con los nombres y las notas más largos que
// admite la base (D-375-3): nada se sale ni se corta.

async function setup() {
  const business = await createTestBusiness(STRESS.business);
  const email = await createJoinedClient(business.code);
  const { userId } = await signInApi(email, E2E_PASSWORD);
  const templateId = seedStress(business.tenantId, userId);
  return { business, email, userId, templateId };
}

async function scan(page: Page, found: string[], screens: readonly (readonly [string, string])[]) {
  for (const [name, path] of screens) {
    await page.goto(path);
    found.push(...(await check(page, 'es', name)));
  }
}

/** Abre algo (una pestaña, un diálogo) con su botón y lo comprueba. */
async function open(page: Page, found: string[], screen: string, button: string | RegExp) {
  await page
    .getByRole('button', { name: button, exact: typeof button === 'string' })
    .first()
    .click();
  found.push(...(await check(page, 'es', screen)));
}

test.beforeEach(async ({ page }) => {
  await prepare(page, { width: 375, height: 812 });
});

test('las pantallas del coach con textos muy largos', async ({ page }) => {
  test.slow();
  const { business, userId, templateId } = await setup();
  await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
  await expect(page).toHaveURL(/\/coach$/);
  await useLanguage(page, 'es');
  const found: string[] = [];

  await scan(page, found, [
    ['inicio', '/coach'],
    ['clientes', '/coach/clients'],
    ['rutinas', '/coach/programs'],
    ['editor', `/coach/programs/${templateId}`],
    ['editor: un día', `/coach/programs/${templateId}?day=1`],
    ['ejercicios', '/coach/exercises'],
    ['ajustes', '/coach/settings'],
    ['ficha: resumen', `/coach/clients/${userId}`],
  ]);
  await open(page, found, 'ficha: rutina', 'Rutina');
  await open(page, found, 'ficha: asignar plantilla', 'Asignar una plantilla');
  await page.goto(`/coach/clients/${userId}`);
  await open(page, found, 'ficha: entrenos', 'Entrenos');
  await open(page, found, 'ficha: detalle del entreno', 'Ver detalles');
  await open(page, found, 'ficha: progreso', 'Progreso');
  await open(page, found, 'ficha: dar de baja', 'Dar de baja');
  await page.goto('/coach/programs');
  await open(page, found, 'asignar rutina', /^Asignar: /);

  expect(found).toEqual([]);
});

test('las pantallas del cliente con textos muy largos', async ({ page }) => {
  test.slow();
  const { email } = await setup();
  await signIn(page, email, '/login', E2E_PASSWORD);
  await useLanguage(page, 'es');
  const found: string[] = [];

  await scan(page, found, [
    ['inicio', '/client'],
    ['rutina', '/client/program'],
    ['historial', '/client/history'],
    ['progreso', '/client/progress'],
    ['perfil', '/client/profile'],
  ]);
  await page.goto('/client/history');
  await open(page, found, 'corregir un entreno', 'Corregir');
  await page.goto('/client/progress');
  await open(page, found, 'progreso: logros', 'Logros y motivación');
  await open(page, found, 'vista previa para compartir', /^Vista previa: /);

  await page.goto('/client/workout?day=1');
  found.push(...(await check(page, 'es', 'antes de empezar')));
  await page.getByRole('button', { name: 'Iniciar entreno' }).click();
  const list = page.getByRole('list', { name: 'Ejercicios del entreno' });
  await expect(list).toBeVisible();
  found.push(...(await check(page, 'es', 'entreno en curso')));
  await list.getByRole('link').first().click();
  await expect(page.getByRole('listitem', { name: 'Serie 1' })).toBeVisible();
  found.push(...(await check(page, 'es', 'ejercicio del entreno')));
  await open(page, found, 'cambiar ejercicio', 'Cambiar ejercicio');
  await page.goto('/client/workout');
  await open(page, found, 'descartar entreno', 'Descartar entreno');

  expect(found).toEqual([]);
});

test('el permiso de salud con un nombre de negocio muy largo', async ({ page }) => {
  const business = await createTestBusiness(STRESS.business);
  const email = await createJoinedClient(business.code);
  await signIn(page, email, '/login', E2E_PASSWORD, { showHealthConsentPrompt: true });
  await useLanguage(page, 'es');
  await page.goto('/client');
  await expect(page.getByRole('dialog', { name: 'Tus datos de salud' })).toBeVisible();
  expect(await check(page, 'es', 'permiso de salud')).toEqual([]);
});
