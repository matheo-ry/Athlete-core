import { expect, test } from '@playwright/test';

// PR 4.8 (D-fase4-18): Google Play pide un enlace web para borrar la cuenta, y
// la política de privacidad lleva a él sin necesidad de sesión.
test('desde la política de privacidad se llega a "Borrar tu cuenta"', async ({ page }) => {
  await page.goto('/legal/privacy');
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
  await expect(page.getByText(/Draft pending legal review/)).toBeVisible();

  await page.getByRole('link', { name: 'How to delete your account' }).click();

  await expect(page).toHaveURL(/\/legal\/delete-account$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Delete your account' })).toBeVisible();
});
