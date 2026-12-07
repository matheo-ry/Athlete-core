import { beforeAll, describe, expect, it } from 'vitest';

import { i18n } from '@/core/i18n';

import en from './en.json';
import es from './es.json';

// Con un solo elemento no puede salir "1 series" ni "1 entrenos" (regla de oro 7).
// Los textos del módulo se cargan bajo su clave, como hace la app.
beforeAll(() => {
  i18n.addResourceBundle('en', 'translation', { progress: en }, true, true);
  i18n.addResourceBundle('es', 'translation', { progress: es }, true, true);
});

describe('plurales de los textos con cifra (progress)', () => {
  it.each([
    ['en', 'progress.motivation.levelWorkouts', 1, '1 completed workout'],
    ['es', 'progress.motivation.levelWorkouts', 1, '1 entreno completado'],
    ['es', 'progress.motivation.levelWorkouts', 4, '4 entrenos completados'],
  ] as const)('%s · %s con %i', async (language, key, count, expected) => {
    await i18n.changeLanguage(language);

    expect(i18n.t(key, { count })).toBe(expected);
  });
});
