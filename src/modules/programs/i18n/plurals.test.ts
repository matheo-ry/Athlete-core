import { beforeAll, describe, expect, it } from 'vitest';

import { i18n } from '@/core/i18n';

import en from './en.json';
import es from './es.json';

// Con un solo elemento no puede salir "1 series" ni "1 entrenos" (regla de oro 7).
// Los textos del módulo se cargan bajo su clave, como hace la app.
beforeAll(() => {
  i18n.addResourceBundle('en', 'translation', { programs: en }, true, true);
  i18n.addResourceBundle('es', 'translation', { programs: es }, true, true);
});

describe('plurales de los textos con cifra (programs)', () => {
  it.each([
    ['es', 'programs.list.cycle', 1, 'Ciclo de 1 día'],
    ['es', 'programs.list.cycle', 7, 'Ciclo de 7 días'],
    ['en', 'programs.list.cycle', 7, '7-day cycle'],
  ] as const)('%s · %s con %i', async (language, key, count, expected) => {
    await i18n.changeLanguage(language);

    expect(i18n.t(key, { count })).toBe(expected);
  });
});
