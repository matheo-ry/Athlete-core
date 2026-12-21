import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Textos que se sabe que no caben y no se arreglan: un trozo del texto y el porqué. Cada
 * entrada tiene que explicarse; vacía es lo ideal.
 */
const EXCEPTIONS: { text: string; reason: string }[] = [];

/** Se ejecuta en el navegador (en texto: e2e/ se compila sin los tipos del DOM). */
const FIND_CUT_TEXT = `(() => {
  const found = [];
  const root = document.documentElement;
  if (root.scrollWidth > window.innerWidth) {
    found.push('la página se desplaza en horizontal (' + root.scrollWidth + ' px)');
  }
  // Dentro de algo que se desliza a propósito (overflow-x-auto), salirse no es cortarse. No vale
  // mirar el estilo calculado: un diálogo con scroll vertical también da "auto" en horizontal.
  const slides = '.overflow-x-auto, .overflow-x-scroll';
  const inScroller = (element) => element.parentElement.closest(slides) !== null;
  for (const element of document.body.querySelectorAll('*')) {
    const ownText = [...element.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== '',
    );
    const control = element.matches('button, a, label, [role="tab"]');
    if ((!ownText && !control) || element.matches('option, textarea, script, style')) continue;
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    // Lo oculto y lo que solo leen los lectores de pantalla (1 px) no cuenta.
    if (style.visibility === 'hidden' || box.width <= 1 || box.height <= 1) continue;
    const wider = element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1;
    // Un corte con elipsis (o por líneas) vale si el texto entero está en un \`title\`.
    const clamped = style.webkitLineClamp !== 'none';
    if (style.textOverflow === 'ellipsis' || clamped) {
      const cut = wider || (clamped && element.scrollHeight > element.clientHeight + 1);
      if (!cut || element.closest('[title]') !== null) continue;
    }
    const spills = wider && !element.matches(slides);
    const cutByLines = clamped && element.scrollHeight > element.clientHeight + 1;
    const outside = (box.right > window.innerWidth + 1 || box.left < -1) && !inScroller(element);
    if (spills || cutByLines || outside) {
      const text = element.textContent.trim().replace(/\\s+/g, ' ').slice(0, 80);
      const sizes = element.scrollWidth + '/' + element.clientWidth + ' px';
      found.push('<' + element.tagName.toLowerCase() + ' class="' + element.getAttribute('class') + '"> "' + text + '" ' + sizes);
    }
  }
  return found;
})()`;

/** Lo que se sale de la pantalla o se corta en lo que se está viendo, una línea por fallo. */
export async function cutTextOf(page: Page, screen: string): Promise<string[]> {
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading').or(page.getByRole('alertdialog')).first()).toBeVisible();
  const problems = await page.evaluate<string[]>(FIND_CUT_TEXT);
  return problems
    .filter((problem) => !EXCEPTIONS.some((exception) => problem.includes(exception.text)))
    .map((problem) => `[${screen}] ${problem}`);
}

/**
 * A partir de la siguiente carga, la app sale en ese idioma. Con sesión manda el idioma del
 * perfil (D-058): se cambia en la respuesta, sin tocar la base, que comparten otros tests.
 */
export async function useLanguage(page: Page, language: 'en' | 'es'): Promise<void> {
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
export async function check(page: Page, language: 'en' | 'es', screen: string): Promise<string[]> {
  const found = await cutTextOf(page, screen);
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  return found;
}
