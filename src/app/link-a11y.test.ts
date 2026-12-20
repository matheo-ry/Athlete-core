import { describe, expect, it } from 'vitest';

// Todo enlace de texto subrayado lleva `focus-ring` (el anillo del tema): el
// contorno por defecto del navegador no sigue la marca del coach y puede
// desaparecer sobre su fondo.
const sources = import.meta.glob('/src/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const UNDERLINED_CLASS = /['"`][^'"`]*\bunderline\b[^'"`]*['"`]/g;
// Es un enlace si la clase está en un <Link> o <a>, o en una constante de enlace.
const IS_LINK_CONTEXT = /(<Link\b|<a\b|[lL]inkClass\s*=)[^>]*$/;

describe('enlaces de texto accesibles por teclado', () => {
  it('ningún enlace subrayado se queda sin focus-ring', () => {
    const offenders: string[] = [];
    for (const [path, code] of Object.entries(sources)) {
      if (path.endsWith('.test.tsx') || typeof code !== 'string') {
        continue;
      }
      for (const match of code.matchAll(UNDERLINED_CLASS)) {
        const before = code.slice(Math.max(0, match.index - 300), match.index);
        const isLink = IS_LINK_CONTEXT.test(before);
        if (isLink && !match[0].includes('focus-ring')) {
          offenders.push(`${path}: ${match[0]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
