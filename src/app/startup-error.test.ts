import { describe, expect, it } from 'vitest';

import { showStartupError } from './startup-error';

describe('showStartupError', () => {
  it('pinta un aviso con botón para reintentar, en vez de dejar la pantalla en blanco', () => {
    const root = document.createElement('div');
    showStartupError(root);

    expect(root.querySelector('[role="alert"]')?.textContent).toMatch(/start|arrancar/);
    const button = root.querySelector('button');
    expect(button).not.toBeNull();
    expect(button?.style.minHeight).toBe('44px');
  });

  it('sin contenedor no hace nada', () => {
    expect(() => {
      showStartupError(null);
    }).not.toThrow();
  });
});
