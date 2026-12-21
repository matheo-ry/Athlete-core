import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import { runLocalSql } from './local-sql';

// Accesibilidad automática (D-a11y-axe-1): axe con las reglas WCAG 2.0 A y AA. Solo cuentan
// las infracciones «serious» y «critical».

export const VIEWPORTS = [
  { name: 'móvil', size: { width: 375, height: 812 } },
  { name: 'escritorio', size: { width: 1280, height: 800 } },
] as const;

/**
 * Lo que se sabe que falla y no se arregla sin rediseño: regla de axe, un trozo del
 * selector afectado y el porqué. Cada entrada tiene que explicarse; vacía es lo ideal.
 */
const EXCEPTIONS: { rule: string; selector: string; reason: string }[] = [];

/** Móvil o escritorio y sin animaciones: a medio fundido, axe no mide el contraste real. */
export async function prepare(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
}

/** Las infracciones graves de lo que se está viendo, en una línea cada una. */
export async function violationsOf(page: Page, screen: string): Promise<string[]> {
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading').or(page.getByRole('alertdialog')).first()).toBeVisible();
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

export async function scan(page: Page, screens: readonly (readonly [string, string])[]) {
  const found: string[] = [];
  for (const [name, path] of screens) {
    await page.goto(path);
    found.push(...(await violationsOf(page, name)));
  }
  return found;
}

/** Una copia de «Fuerza básica» (la de Norte, del seed) para ese cliente, desde hace una semana. */
export function giveNorteProgram(userId: string): void {
  if (!/^[0-9a-f-]{36}$/.test(userId)) {
    throw new Error(`Not a uuid: ${userId}`);
  }
  runLocalSql(
    `select private.copy_program(p.tenant_id, p.id, p.name, '${userId}', current_date - 7, 'list', p.created_by)
     from public.programs p join public.tenant_invites i on i.tenant_id = p.tenant_id
     where i.code = 'NORTE001' and p.name = 'Fuerza básica' and p.client_id is null`,
  );
}
