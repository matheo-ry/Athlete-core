import { describe, expect, it } from 'vitest';

// Un texto con un número necesita singular y plural ("cada 1 día", no "cada 1 días"):
// claves `_one` y `_other`, y el código pasa `count`. Este test recorre todos los textos y
// avisa de cualquiera con una variable numérica conocida y sin esas dos formas.

/** Variables que son cantidades. Al añadir una nueva a un texto, apúntala aquí. */
const NUMERIC_VARIABLES = [
  'count',
  'days',
  'weeks',
  'months',
  'seconds',
  'times',
  'sessions',
  'clients',
  'sets',
  'recentDays',
  'previousDays',
  'target',
  'total',
  'max',
];

/** Claves sin plural a propósito: el número no acompaña a ninguna palabra que cambie. */
const NO_PLURAL_NEEDED = new Set([
  'app.codeStep.resendIn', // "… en 30 s": abreviatura.
  'exercises.list.filtersActive', // "Filtros (2)"
  'insights.summary.compliance.thisWeek', // "2 de 3"
  'insights.summary.last.before', // "(antes, cada 3)"
  'programs.assigned.block', // "Bloque 1 de 3"
  'progress.history.showAll', // "Ver todo (5)"
  'progress.motivation.achievementsCount', // "1 de 18 desbloqueados": el total es fijo.
  'progress.motivation.progressLabel', // "1 / 10"
  'workouts.coachTab.warmupSets', // aquí `sets` es una lista de series.
  'workouts.home.showAll', // "Ver todo (5)"
  'workouts.workout.exerciseOf', // "Ejercicio 1 de 3"
  'workouts.exercise.dayNoteLimit', // "10/500"
  'workouts.finished.exercisesValue', // "2 de 3"
  'workouts.body.weight.range', // "entre 20 y 400 kg": la unidad va aparte.
  'workouts.body.measure.range',
  'workouts.set.ballastTotal', // `total` es un peso ya formateado, con su unidad.
]);

const files = import.meta.glob<Record<string, unknown>>(
  ['../core/i18n/locales/*.json', '../modules/*/i18n/*.json'],
  { eager: true, import: 'default' },
);

function flatten(value: unknown, prefix: string, out: Map<string, string>): Map<string, string> {
  if (typeof value === 'string') {
    out.set(prefix, value);
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix === '' ? key : `${prefix}.${key}`, out);
    }
  }
  return out;
}

/** Las claves con una cantidad que no tienen `_one` y `_other`. */
function missingPlurals(texts: Map<string, string>, namespace: string): string[] {
  const pattern = new RegExp(`\\{\\{(${NUMERIC_VARIABLES.join('|')})\\}\\}`);
  const missing: string[] = [];
  for (const [key, text] of texts) {
    if (!pattern.test(text)) {
      continue;
    }
    const base = key.replace(/_(one|other)$/, '');
    const fullKey = namespace === '' ? base : `${namespace}.${base}`;
    if (NO_PLURAL_NEEDED.has(fullKey) || (texts.has(`${base}_one`) && texts.has(`${base}_other`))) {
      continue;
    }
    missing.push(fullKey);
  }
  return [...new Set(missing)];
}

describe('textos con números: singular y plural', () => {
  it('detecta una clave con cantidad y sin formas plurales', () => {
    const texts = new Map([
      ['a', 'cada {{days}} días'],
      ['b_one', '{{count}} serie'],
      ['b_other', '{{count}} series'],
      ['c_other', '{{count}} series'],
    ]);
    expect(missingPlurals(texts, 'x')).toEqual(['x.a', 'x.c']);
  });

  for (const [path, content] of Object.entries(files)) {
    const module = /modules\/([^/]+)\//.exec(path)?.[1] ?? '';
    // La plantilla de módulo no es parte de la app.
    if (module === '_template') {
      continue;
    }
    it(`${module || 'comunes'} · ${path.split('/').at(-1) ?? ''}`, () => {
      expect(missingPlurals(flatten(content, '', new Map()), module)).toEqual([]);
    });
  }
});

// Con `_one`/`_other`, una llamada sin `count` enseña la clave en crudo.
const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** El texto de la llamada `t('clave', …)`, hasta su paréntesis de cierre. */
function callFrom(source: string, start: number): string {
  let depth = 0;
  for (let index = source.indexOf('(', start); index < source.length; index += 1) {
    depth += source[index] === '(' ? 1 : source[index] === ')' ? -1 : 0;
    if (depth === 0) {
      return source.slice(start, index + 1);
    }
  }
  return source.slice(start);
}

describe('textos en plural: el código pasa `count`', () => {
  const pluralKeys = new Set<string>();
  for (const [path, content] of Object.entries(files)) {
    const module = /modules\/([^/]+)\//.exec(path)?.[1];
    for (const key of flatten(content, module ?? '', new Map()).keys()) {
      if (key.endsWith('_one')) {
        pluralKeys.add(key.slice(0, -'_one'.length));
      }
    }
  }

  it('en todas las llamadas con la clave escrita entera', () => {
    const wrong: string[] = [];
    for (const [path, source] of Object.entries(sources)) {
      for (const match of source.matchAll(/\bt\(\s*'([\w.-]+)'/g)) {
        const key = match[1] ?? '';
        if (pluralKeys.has(key) && !/\bcount\b/.test(callFrom(source, match.index))) {
          wrong.push(`${path}: ${key}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
