import { isNetworkError } from '../../auth/auth-errors';
import { logger } from '../../lib';
import { getSupabaseClient } from '../../supabase';
import { parseCheckoutFailure, parseCheckoutResponse } from '../checkout';
import type { CheckoutResult } from '../checkout';

/**
 * Cobrar o cambiar de plan con la Edge Function `billing-checkout` (PR 5.15).
 * Va con la sesión del dueño: la base de datos comprueba dueño, flag, precio y
 * plazas antes de hablar con el proveedor. Nunca lleva ninguna clave.
 */
export async function startCheckout(tenantId: string, priceId: string): Promise<CheckoutResult> {
  // El tipo de `invoke` llega como `any` desde el cliente: se fija aquí.
  const { data, error } = (await getSupabaseClient().functions.invoke('billing-checkout', {
    body: { tenantId, priceId },
  })) as { data: unknown; error: { name: string; context?: unknown } | null };
  if (error === null) {
    return parseCheckoutResponse(data);
  }
  if (error.name === 'FunctionsFetchError' || isNetworkError({ name: error.name })) {
    return { status: 'error', reason: 'offline' };
  }
  // Una respuesta de error de la función trae `{ error: código }` en su cuerpo.
  const body: unknown =
    error.context instanceof Response ? await error.context.json().catch(() => null) : null;
  const reason = parseCheckoutFailure(body);
  if (reason === 'error') {
    logger.error('Billing: checkout failed', { name: error.name });
  }
  return { status: 'error', reason };
}
