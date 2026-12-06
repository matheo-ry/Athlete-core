import { isNetworkError } from '../../auth/auth-errors';
import { logger } from '../../lib';
import { getSupabaseClient } from '../../supabase';
import { parseInvoices, parsePortalFailure, parsePortalResponse } from '../portal';
import type { Invoice, PortalResult } from '../portal';

type FunctionResponse = { data: unknown; error: { name: string; context?: unknown } | null };

// El tipo de `invoke` llega como `any` desde el cliente: se fija aquí.
async function invoke(name: string, tenantId: string): Promise<FunctionResponse> {
  return await getSupabaseClient().functions.invoke(name, { body: { tenantId } });
}

async function failureBody(error: { context?: unknown }): Promise<unknown> {
  return error.context instanceof Response ? await error.context.json().catch(() => null) : null;
}

/** "Gestionar mi suscripción": la dirección del portal del proveedor (solo el dueño). */
export async function openBillingPortal(tenantId: string): Promise<PortalResult> {
  const { data, error } = await invoke('billing-portal', tenantId);
  if (error === null) {
    return parsePortalResponse(data);
  }
  if (error.name === 'FunctionsFetchError' || isNetworkError({ name: error.name })) {
    return { status: 'error', reason: 'offline' };
  }
  const reason = parsePortalFailure(await failureBody(error));
  if (reason === 'error') {
    logger.error('Billing: portal failed', { name: error.name });
  }
  return { status: 'error', reason };
}

/** Las últimas facturas del negocio (solo el dueño). Un fallo se propaga. */
export async function fetchInvoices(tenantId: string): Promise<Invoice[]> {
  const { data, error } = await invoke('billing-invoices', tenantId);
  if (error !== null) {
    throw new Error(`Could not load invoices: ${error.name}`);
  }
  return parseInvoices(data);
}
