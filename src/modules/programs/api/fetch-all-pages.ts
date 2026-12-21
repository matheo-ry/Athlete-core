/** Filas por página: igual que el tope de la API (`max_rows` = 1000 en Supabase y en local). */
export const PAGE_SIZE = 1000;

interface PageResult {
  data: unknown[] | null;
  error: { code?: string } | null;
}

/**
 * Lee TODAS las filas de una consulta por páginas con `.range()`. La API corta cada
 * respuesta en 1000 filas sin avisar; con el 7.3 eso haría que se perdieran los entrenos
 * más viejos (avisos falsos). `page(from, to)` tiene que traer la consulta ya con un
 * orden estable (con desempate por `id`), o las páginas se pisarían entre sí.
 */
export async function fetchAllPages(
  page: (from: number, to: number) => PromiseLike<PageResult>,
  failureMessage: string,
): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error !== null) {
      throw new Error(`${failureMessage}: ${error.code ?? 'unknown'}`);
    }
    const chunk = data ?? [];
    rows.push(...chunk);
    if (chunk.length < PAGE_SIZE) {
      return rows;
    }
  }
}

/** Cuántos ids caben en un `.in()`: con cientos, la URL pasa del largo que admite el servidor (414). */
export const IN_BATCH_SIZE = 100;

/** Parte una lista en lotes de `size`. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    batches.push(items.slice(start, start + size));
  }
  return batches;
}
