import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { giveNorteProgram } from './axe-helpers';
import { signIn } from './helpers';
import { E2E_PASSWORD, archiveFromNorte, createJoinedClient, signInApi } from './supabase-helpers';

// Teclado (D-a11y-axe-3): con Tab se llega a todos los controles, el foco se ve y, en una
// ventana, no se sale de ella, Escape la cierra y el foco vuelve a quien la abrió.
// El código de la página va como texto: los tipos de e2e no incluyen los del navegador.

/**
 * Marca los controles a los que Tab debe llegar dentro de `scope` y apunta cómo se ven sin
 * foco. Devuelve sus nombres. De un grupo de radios solo se llega a uno.
 */
async function markControls(page: Page, scope: string): Promise<string[]> {
  // Sin transiciones: recién enfocado, un borde que aparece poco a poco aún parece igual.
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
  return page.evaluate(`(() => {
    const look = (el) => {
      const s = getComputedStyle(el);
      return [s.outlineStyle + s.outlineWidth + s.outlineColor, s.boxShadow, s.borderColor,
        s.backgroundColor].join('|');
    };
    window.__look = look;
    // El aspecto «sin foco»: se suelta lo que lo tenga antes de apuntarlo.
    document.activeElement?.blur();
    const radios = new Set();
    const all = [...document.querySelector(${JSON.stringify(scope)}).querySelectorAll(
      'a[href], button, input, select, textarea, [tabindex]')];
    const reachable = all.filter((el) => {
      if (el.disabled || el.tabIndex < 0 || el.closest('[inert]')) return false;
      if (el.getClientRects().length === 0 || getComputedStyle(el).visibility === 'hidden') return false;
      if (el.type === 'radio') {
        if (radios.has(el.name)) return false;
        radios.add(el.name);
      }
      return true;
    });
    reachable.forEach((el, index) => { el.dataset.kb = String(index); el.dataset.kbLook = look(el); });
    return reachable.map((el) =>
      el.tagName + ' ' + (el.getAttribute('aria-label') || el.textContent || el.name || el.type || '').trim().slice(0, 40));
  })()`);
}

/** Pulsa Tab hasta dar la vuelta y devuelve los controles no alcanzados y los sin foco visible. */
async function tabThrough(page: Page, names: string[]) {
  const reached = new Set<number>();
  const invisible = new Set<string>();
  // Holgura: la barra del navegador y los controles de fuera también cuentan pulsaciones.
  for (let press = 0; press < names.length * 2 + 10 && reached.size < names.length; press += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate<{ index: number; visible: boolean } | null>(`(() => {
      const el = document.activeElement;
      if (!el || el.dataset.kb === undefined) return null;
      return { index: Number(el.dataset.kb), visible: window.__look(el) !== el.dataset.kbLook };
    })()`);
    // Solo al llegar: un campo de fecha tiene partes por dentro (día, mes, año y el botón del
    // calendario) que dibujan su foco sin que el campo cambie de aspecto.
    if (focused !== null && !reached.has(focused.index)) {
      reached.add(focused.index);
      if (!focused.visible) {
        invisible.add(names[focused.index] ?? '');
      }
    }
  }
  return {
    unreached: names.filter((_, index) => !reached.has(index)),
    invisible: [...invisible],
  };
}

/** ¿El foco está dentro de la ventana? */
const focusIsInDialog = (page: Page) =>
  page.evaluate(`document.activeElement?.closest('[role="dialog"]') !== null`);

async function expectModalKeyboard(page: Page) {
  await expect(page.getByRole('dialog')).toBeVisible();
  const names = await markControls(page, '[role="dialog"]');
  expect(await tabThrough(page, names)).toEqual({ unreached: [], invisible: [] });
  // Dando más vueltas, ni hacia delante ni hacia atrás se sale de la ventana.
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let press = 0; press <= names.length; press += 1) {
      await page.keyboard.press(key);
      expect(await focusIsInDialog(page)).toBe(true);
    }
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('en el entreno, Tab llega a todos los controles y el foco se ve', async ({ page }) => {
  const email = await createJoinedClient('NORTE001');
  const client = await signInApi(email, E2E_PASSWORD);
  giveNorteProgram(client.userId);
  try {
    await signIn(page, email, '/login', E2E_PASSWORD);
    await page.goto('/client/workout?day=1');
    await page.getByRole('button', { name: 'Start workout' }).click();
    const list = page.getByRole('list', { name: 'Workout exercises' });
    await expect(list).toBeVisible();
    expect(await tabThrough(page, await markControls(page, 'body'))).toEqual({
      unreached: [],
      invisible: [],
    });

    await list.getByRole('link').first().click();
    await expect(page.getByRole('listitem', { name: /^Set 1$/ })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await tabThrough(page, await markControls(page, 'body'))).toEqual({
      unreached: [],
      invisible: [],
    });
  } finally {
    await archiveFromNorte(email);
  }
});

test('«Asignar rutina»: el foco no se sale, Escape cierra y vuelve a su botón', async ({
  page,
}) => {
  await signIn(page, 'coach.norte@example.com');
  await page.goto('/coach/programs');
  const opener = page.getByRole('button', { name: /^Assign: / }).first();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog').getByRole('checkbox').first()).toBeVisible();
  await expectModalKeyboard(page);
  await expect(opener).toBeFocused();
});

test('«Corregir entreno»: el foco no se sale, Escape cierra y vuelve a su botón', async ({
  page,
}) => {
  await signIn(page, 'ana@example.com');
  await page.goto('/client/history');
  const opener = page.getByRole('button', { name: 'Edit', exact: true }).first();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expectModalKeyboard(page);
  await expect(opener).toBeFocused();
});

test('las confirmaciones en línea se cierran con Escape y devuelven el foco', async ({ page }) => {
  await signIn(page, 'ana@example.com');
  await page.goto('/client/profile');
  for (const open of ['Withdraw permission', 'Leave this coach', 'Delete my account'] as const) {
    const opener = page.getByRole('button', { name: open, exact: true }).first();
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});

test('dar de baja y borrar para siempre también', async ({ page }) => {
  await signIn(page, 'coach.norte@example.com');
  for (const [client, open] of [
    ['20000000-0000-4000-8000-000000000004', 'Remove client'],
    ['20000000-0000-4000-8000-000000000006', 'Delete data forever'],
  ] as const) {
    await page.goto(`/coach/clients/${client}`);
    const opener = page.getByRole('button', { name: open, exact: true });
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});
