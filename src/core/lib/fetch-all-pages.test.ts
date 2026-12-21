import { describe, expect, it } from 'vitest';

import { IN_BATCH_SIZE, PAGE_SIZE, chunk, fetchAllPages } from './fetch-all-pages';

function pages(total: number) {
  const calls: Array<[number, number]> = [];
  const page = (from: number, to: number) => {
    calls.push([from, to]);
    const length = Math.max(0, Math.min(to + 1, total) - from);
    return Promise.resolve({
      data: Array.from({ length }, (_, i) => ({ n: from + i })),
      error: null,
    });
  };
  return { page, calls };
}

describe('fetchAllPages', () => {
  it('lee por páginas de 1.000 hasta que una viene corta', async () => {
    const { page, calls } = pages(2300);
    const rows = await fetchAllPages(page, 'Could not load');
    expect(rows).toHaveLength(2300);
    expect(calls).toEqual([
      [0, PAGE_SIZE - 1],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('con menos de una página, una sola petición', async () => {
    const { page, calls } = pages(12);
    expect(await fetchAllPages(page, 'x')).toHaveLength(12);
    expect(calls).toHaveLength(1);
  });

  it('con una página llena exacta pide una más y termina en la vacía', async () => {
    const { page, calls } = pages(PAGE_SIZE);
    expect(await fetchAllPages(page, 'x')).toHaveLength(PAGE_SIZE);
    expect(calls).toHaveLength(2);
  });

  it('si una página falla, falla todo con el mensaje y el código (nunca una lista cortada)', async () => {
    let call = 0;
    const page = () => {
      call += 1;
      return Promise.resolve(
        call === 1
          ? { data: Array.from({ length: PAGE_SIZE }, () => ({})), error: null }
          : { data: null, error: { code: '57014' } },
      );
    };
    await expect(fetchAllPages(page, 'Could not load things')).rejects.toThrow(
      'Could not load things: 57014',
    );
  });

  it('un error sin código se anota como unknown, y data null cuenta como vacía', async () => {
    await expect(
      fetchAllPages(() => Promise.resolve({ data: null, error: {} }), 'Boom'),
    ).rejects.toThrow('Boom: unknown');
    expect(await fetchAllPages(() => Promise.resolve({ data: null, error: null }), 'x')).toEqual(
      [],
    );
  });
});

describe('chunk', () => {
  it('parte una lista en lotes y deja el último más corto', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
    expect(IN_BATCH_SIZE).toBe(100);
  });
});
