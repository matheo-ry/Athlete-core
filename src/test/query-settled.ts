import type { QueryClient } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react';
import { expect } from 'vitest';

/**
 * Espera a que las consultas que empiezan por `keyPrefix` hayan llegado y no haya ninguna en curso.
 * Sirve para los tests en negativo ("no sale X"): un `waitFor` que solo comprueba que algo
 * NO está se cumple al instante, antes de que la pantalla haya decidido nada, y no prueba
 * nada. Con esto se espera a que el dato que decide haya llegado y después se comprueba.
 */
export async function waitForQueriesSettled(
  queryClient: QueryClient,
  keyPrefix: readonly unknown[],
): Promise<void> {
  await waitFor(() => {
    const found = queryClient.getQueryCache().findAll({ queryKey: keyPrefix });
    // Alguna ya llegó. Las que siguen sin lanzarse (clave con el negocio aún sin saber) no cuentan.
    expect(found.some((query) => query.state.status === 'success')).toBe(true);
    expect(found.some((query) => query.state.fetchStatus === 'fetching')).toBe(false);
  });
}
