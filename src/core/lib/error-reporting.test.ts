import { afterEach, describe, expect, it, vi } from 'vitest';

import { reportError, scrubEvent, scrubText, setErrorReporter } from './error-reporting';

// Datos inventados (AGENTS.md §4).
const EMAIL = 'ana.prueba@example.com';

afterEach(() => {
  setErrorReporter(null);
});

describe('reportError', () => {
  it('sin servicio conectado no hace nada', () => {
    expect(() => {
      reportError('x');
    }).not.toThrow();
  });

  it('llama al servicio conectado con el mensaje y el contexto', () => {
    const reporter = vi.fn();
    setErrorReporter(reporter);

    reportError('falló', { workoutId: 'w-1' });

    expect(reporter).toHaveBeenCalledWith('falló', { workoutId: 'w-1' });
  });
});

describe('scrubText', () => {
  it('quita emails y tokens de enlaces', () => {
    expect(scrubText(`de ${EMAIL} en /reset#access_token=abc123&type=recovery`)).toBe(
      'de [email] en /reset#access_token=[redacted]&type=recovery',
    );
  });
});

describe('scrubEvent', () => {
  it('limpia todos los textos, quita el usuario y no toca el original', () => {
    const event = {
      message: `fallo para ${EMAIL}`,
      user: { id: 'u-1' },
      extra: { list: [EMAIL, 3, null] },
    };

    const cleaned = scrubEvent(event);

    expect(cleaned).toEqual({
      message: 'fallo para [email]',
      extra: { list: ['[email]', 3, null] },
    });
    expect(event.message).toContain(EMAIL);
    expect(event.user).toEqual({ id: 'u-1' });
  });

  it('un objeto que aparece dos veces se limpia también la segunda vez', () => {
    const shared = { url: `/x?token=secreto&mail=${EMAIL}` };
    const event = { request: shared, breadcrumbs: [shared] };

    const cleaned = scrubEvent(event);

    expect(JSON.stringify(cleaned)).not.toContain(EMAIL);
    expect(JSON.stringify(cleaned)).not.toContain('secreto');
    expect(cleaned.breadcrumbs[0]).not.toBe(shared);
  });

  it('con referencias cíclicas no se cuelga y no deja pasar el original', () => {
    const node: Record<string, unknown> = { email: EMAIL };
    node.self = node;
    const list: unknown[] = [EMAIL];
    list.push(list);
    const event = { node, list };

    const cleaned = scrubEvent(event);

    expect(cleaned.node.self).toBe(cleaned.node);
    expect(cleaned.node.self).not.toBe(node);
    expect(cleaned.node.email).toBe('[email]');
    expect(cleaned.list[1]).toBe(cleaned.list);
    expect(cleaned.list[0]).toBe('[email]');
  });
});
