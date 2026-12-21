import { expect, test } from '@playwright/test';

import { prepare, scan, violationsOf } from './axe-helpers';
import { signIn } from './helpers';
import { runLocalSql } from './local-sql';
import { seedStress } from './stress-data';
import {
  E2E_PASSWORD,
  createJoinedClient,
  createTestBusiness,
  signInApi,
} from './supabase-helpers';

// La marca del coach nunca rompe el contraste (D-marca-1): axe en las pantallas principales
// con colores extremos, en claro y en oscuro, a 375 px.

const BRANDS = [
  { name: 'amarillo claro', primary: '#ffff00', accent: '#ff0000' },
  { name: 'casi blanco', primary: '#f5f5f5', accent: '#ff0000' },
  { name: 'casi negro', primary: '#111111', accent: '#ff0000' },
  { name: 'rojo puro', primary: '#ff0000', accent: '#ffff00' },
] as const;

// axe no mide el contraste sobre degradados ni cristal (lo deja en «incompleto» y no falla):
// se quitan, y quedan los colores planos que hay debajo.
const NO_GRADIENTS = `document.addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.textContent = '*, *::before, *::after { background-image: none !important; backdrop-filter: none !important; }';
  document.head.append(style);
});`;

/** Con el negocio recién creado no hay más datos: rutina, entrenos y récords de ejemplo. */
async function setup(branding: string) {
  const business = await createTestBusiness(`E2E Marca ${Date.now().toString().slice(-6)}`);
  const email = await createJoinedClient(business.code);
  const { userId } = await signInApi(email, E2E_PASSWORD);
  const templateId = seedStress(business.tenantId, userId);
  runLocalSql(
    `update public.tenants set branding = branding || '${branding}'::jsonb
     where id = '${business.tenantId}'`,
  );
  return { business, email, userId, templateId };
}

for (const brand of BRANDS) {
  for (const mode of ['light', 'dark'] as const) {
    test(`marca ${brand.name} en ${mode}: sin fallos de contraste`, async ({ page, context }) => {
      test.slow();
      const { business, email, userId, templateId } = await setup(
        JSON.stringify({ colors: { primary: brand.primary, accent: brand.accent }, mode }),
      );
      await prepare(page, { width: 375, height: 812 });
      await page.addInitScript(NO_GRADIENTS);
      await signIn(page, email, '/login', E2E_PASSWORD);
      const found = await scan(page, [
        ['inicio', '/client'],
        ['rutina', '/client/program'],
        ['historial', '/client/history'],
        ['progreso', '/client/progress'],
        ['perfil', '/client/profile'],
        ['antes de empezar', '/client/workout?day=1'],
      ]);
      // Que de verdad se esté mirando la marca pedida.
      expect(
        await page.evaluate("document.documentElement.style.getPropertyValue('--brand-primary')"),
      ).toBe(brand.primary);
      await page.goto('/client/progress');
      await page.getByRole('button', { name: 'Achievements & motivation' }).click();
      found.push(...(await violationsOf(page, 'logros')));
      await page.goto('/client/workout?day=1');
      await page.getByRole('button', { name: 'Start workout' }).click();
      const list = page.getByRole('list', { name: 'Workout exercises' });
      await expect(list).toBeVisible();
      found.push(...(await violationsOf(page, 'entreno en curso')));
      await list.getByRole('link').first().click();
      await expect(page.getByRole('listitem', { name: /^Set 1$/ })).toBeVisible();
      found.push(...(await violationsOf(page, 'ejercicio del entreno')));

      await context.clearCookies();
      await page.evaluate('window.localStorage.clear()');
      await signIn(page, business.coachEmail, '/login', E2E_PASSWORD);
      found.push(
        ...(await scan(page, [
          ['coach: inicio', '/coach'],
          ['coach: clientes', '/coach/clients'],
          ['coach: ficha', `/coach/clients/${userId}`],
          ['coach: rutinas', '/coach/programs'],
          ['coach: editor', `/coach/programs/${templateId}?day=1`],
          ['coach: ejercicios', '/coach/exercises'],
          ['coach: ajustes', '/coach/settings'],
        ])),
      );
      expect(found).toEqual([]);
    });
  }
}
