import { describe, expect, it } from 'vitest';

// La marca la pone cada coach: ningún componente puede fijar un color de la
// paleta de Tailwind (text-amber-500, bg-red-600…). Solo variables de tema.
const sources = import.meta.glob('/src/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const FIXED_PALETTE =
  /\b(?:text|bg|border|ring|fill|stroke)-(?:red|amber|yellow|orange|green|emerald|blue|sky|slate|gray|zinc|neutral|stone|rose|lime|teal|cyan|indigo|violet|purple|pink|fuchsia)-\d{2,3}\b/;

describe('colores de tema', () => {
  it('ningún componente fija un color de la paleta de Tailwind', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => !path.endsWith('.test.tsx'))
      .filter(([, code]) => FIXED_PALETTE.test(code))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});
