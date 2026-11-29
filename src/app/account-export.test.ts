import { describe, expect, it } from 'vitest';

import { exportBlob, exportFileName } from './account-export';

describe('exportFileName (D-fase4-10)', () => {
  it('pone la fecha del día con ceros a la izquierda', () => {
    expect(exportFileName('athlete-core-mis-datos', new Date(2026, 0, 5, 23, 30))).toBe(
      'athlete-core-mis-datos-2026-01-05.json',
    );
  });
});

describe('exportBlob', () => {
  it('es JSON que se vuelve a leer igual', async () => {
    const data = { schema_version: 1, workouts: [{ id: 'w-1' }] };
    const blob = exportBlob(data);
    expect(blob.type).toBe('application/json');
    expect(JSON.parse(await blob.text())).toEqual(data);
  });
});
