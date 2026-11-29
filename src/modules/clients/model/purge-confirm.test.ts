import { describe, expect, it } from 'vitest';

import { isPurgeConfirmed } from './purge-confirm';

describe('isPurgeConfirmed (D-fase4-8)', () => {
  it('vale con la palabra exacta', () => {
    expect(isPurgeConfirmed('BORRAR', 'BORRAR')).toBe(true);
  });

  it('no tiene en cuenta mayúsculas ni espacios de los lados', () => {
    expect(isPurgeConfirmed('  borrar ', 'BORRAR')).toBe(true);
    expect(isPurgeConfirmed('Delete', 'DELETE')).toBe(true);
  });

  it('no vale vacía, a medias ni con otra palabra', () => {
    expect(isPurgeConfirmed('', 'BORRAR')).toBe(false);
    expect(isPurgeConfirmed('BORRA', 'BORRAR')).toBe(false);
    expect(isPurgeConfirmed('DELETE', 'BORRAR')).toBe(false);
    expect(isPurgeConfirmed('BO RRAR', 'BORRAR')).toBe(false);
  });

  it('sin palabra esperada nunca confirma', () => {
    expect(isPurgeConfirmed('', '')).toBe(false);
  });
});
