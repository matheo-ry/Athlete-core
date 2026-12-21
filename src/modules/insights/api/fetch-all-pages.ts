// Copia de `programs/api/fetch-all-pages.ts`: un módulo no importa archivos internos de otro (ARQUITECTURA §6) y subirlo a `core/` pide aprobación. Si cambia uno, cambia el otro.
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
