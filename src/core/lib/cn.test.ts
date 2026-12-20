import { describe, expect, it } from 'vitest';

import { cn } from './cn';

describe('cn', () => {
  it('une las clases con un espacio e ignora false, null, undefined y vacías', () => {
    expect(cn('a', false, 'b', null, undefined, '', 'c')).toBe('a b c');
  });

  it('sin clases válidas devuelve una cadena vacía', () => {
    expect(cn()).toBe('');
    expect(cn(false, null)).toBe('');
  });
});
