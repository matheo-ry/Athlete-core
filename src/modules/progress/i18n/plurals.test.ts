import { beforeAll, describe, expect, it } from 'vitest';

import { i18n } from '@/core/i18n';

import clientProgressSource from '../api/useClientProgress.ts?raw';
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

// Los textos del historial llegan al modelo ya traducidos: una errata en la clave, o
// borrarla de los dos idiomas, dejaría la app enseñando la clave cruda con la suite verde.
describe('textos del historial de progreso (claves reales)', () => {
  it.each([
    ['en', 'progress.history.sideRight', 'R: '],
    ['en', 'progress.history.sideLeft', 'L: '],
    ['en', 'progress.history.noRoutine', 'No routine'],
    ['es', 'progress.history.sideRight', 'D: '],
    ['es', 'progress.history.sideLeft', 'I: '],
    ['es', 'progress.history.noRoutine', 'Sin rutina'],
  ] as const)('%s · %s', async (language, key, expected) => {
    await i18n.changeLanguage(language);

    expect(i18n.t(key)).toBe(expected);
  });

  it('useClientProgress pide justo esas claves', () => {
    for (const key of [
      'progress.history.sideRight',
      'progress.history.sideLeft',
      'progress.history.noRoutine',
      'progress.history.dayLabel',
    ]) {
      expect(clientProgressSource).toContain(`'${key}'`);
    }
  });
});
