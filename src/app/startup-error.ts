import { i18n } from '@/core/i18n';

// Si el arranque falla (antes de que React pinte nada), una pantalla en blanco no dice
// nada. Esto pinta lo mínimo, sin React, y deja reintentar. Si los textos aún no están
// cargados, sale en los dos idiomas.

const FALLBACK_MESSAGE =
  "The app couldn't start. Close it and open it again. / La app no ha podido arrancar. Ciérrala y ábrela de nuevo.";
const FALLBACK_BUTTON = 'Try again / Reintentar';

export function showStartupError(container: HTMLElement | null): void {
  if (container === null) {
    return;
  }
  const ready = i18n.isInitialized;
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = ready ? i18n.t('core.errors.startFailed') : FALLBACK_MESSAGE;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = ready ? i18n.t('core.errors.startReload') : FALLBACK_BUTTON;
  // 44 px de alto como cualquier botón de la app.
  button.style.minHeight = '44px';
  button.addEventListener('click', () => {
    window.location.reload();
  });
  const box = document.createElement('div');
  box.style.cssText = 'display:flex;flex-direction:column;gap:16px;align-items:center;padding:32px';
  box.append(message, button);
  container.replaceChildren(box);
}
