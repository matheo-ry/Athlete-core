import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { signIn } from './helpers';
import { addWorkoutExerciseToProgram, insertWorkout } from './local-sql';
import {
  E2E_PASSWORD,
  createConfirmedUser,
  createTestBusiness,
  rpc,
  signInApi,
} from './supabase-helpers';

// Tarjetas de récords para compartir (PR 6.2, D-fase6-6 y D-fase6-7), contra Supabase
// local. Cada test crea su propio negocio y su cliente, con un entreno inventado
// (`insertWorkout` más `addWorkoutExerciseToProgram`, porque el cliente solo lee los ejercicios de sus rutinas: 60 kg × 8; según el idioma del navegador sale en kg o en lb). En la web, "Compartir" descarga el PNG.

test('el cliente descarga la tarjeta de su récord como PNG de 1080×1920', async ({ page }) => {
  const business = await createTestBusiness('E2E Tarjetas');
  const email = await createConfirmedUser('tarjetas');
  const session = await signInApi(email, E2E_PASSWORD);
  expect(await rpc(session, 'join_tenant_with_code', { p_code: business.code })).toMatchObject({
    status: 'joined',
  });
  insertWorkout(business.tenantId, session.userId);
  addWorkoutExerciseToProgram(business.tenantId, session.userId);

  await signIn(page, email, '/login', E2E_PASSWORD);
  await page.goto('/client/progress?tab=achievements');

  await expect(page.getByTestId('share-cards-section')).toBeVisible();
  await page
    .getByRole('button', { name: /Preview: Sentadilla E2E · (60 kg|132\.3 lb) · 8 reps/ })
    .click();
  await expect(page.getByTestId('share-preview-image')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('share-action').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  await expect(page.getByText('Image downloaded')).toBeVisible();

  // Cabecera de un PNG (8 bytes) + trozo IHDR: el ancho y el alto son los bytes 16 a 23.
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(bytes.readUInt32BE(16)).toBe(1080);
  expect(bytes.readUInt32BE(20)).toBe(1920);
});

test('sin entrenos no hay nada que compartir', async ({ page }) => {
  const business = await createTestBusiness('E2E Tarjetas vacio');
  const email = await createConfirmedUser('tarjetas-vacio');
  const session = await signInApi(email, E2E_PASSWORD);
  expect(await rpc(session, 'join_tenant_with_code', { p_code: business.code })).toMatchObject({
    status: 'joined',
  });

  await signIn(page, email, '/login', E2E_PASSWORD);
  await page.goto('/client/progress?tab=achievements');
  await expect(page.getByText('Nothing to share yet')).toBeVisible();
});
