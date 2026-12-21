import { describe, expect, it } from 'vitest';

// Quien usa la app no sabe de fases del proyecto ni de decisiones o PR: ningún texto visible
// puede mencionarlas. Se miran todos los archivos de i18n, en los dos idiomas.
const INTERNAL_JARGON = [
  /\b(fases?|phases?)\s*\d/i, // "Fase 4", "Phase 2"
  /\b(próximas?|siguientes?) fases?\b/i,
  /\b(next|upcoming|future) phases?\b/i,
  /\bD-\d/, // decisiones: "D-126"
  /\bPR\s?\d/, // "PR 5.8"
];

const files = import.meta.glob<Record<string, unknown>>('../**/i18n/**/*.json', {
  eager: true,
  import: 'default',
});

function texts(node: unknown, path: string): [string, string][] {
  if (typeof node === 'string') {
    return [[path, node]];
  }
  if (typeof node !== 'object' || node === null) {
    return [];
  }
  return Object.entries(node).flatMap(([key, value]) => texts(value, `${path}.${key}`));
}

const isInternal = (text: string) => INTERNAL_JARGON.some((pattern) => pattern.test(text));

describe('textos visibles sin jerga interna', () => {
  it('ningún texto habla de fases, decisiones ni PR', () => {
    const all = Object.entries(files).flatMap(([file, content]) => texts(content, file));
    // Si el patrón de búsqueda de archivos dejara de encontrarlos, el test no miraría nada.
    expect(all.length).toBeGreaterThan(500);
    expect(all.filter(([, text]) => isInternal(text)).map(([key]) => key)).toEqual([]);
  });

  it('reconoce lo que no debe salir y deja pasar lo normal', () => {
    for (const text of [
      'Fase 4',
      'Phase2',
      'en las próximas fases',
      'in the next phases',
      'D-126',
      'PR 5.8',
    ]) {
      expect(isInternal(text), text).toBe(true);
    }
    for (const text of ['La app está en fase piloto', 'a pilot phase', 'Descanso de 90 s', '5x5']) {
      expect(isInternal(text), text).toBe(false);
    }
  });
});
