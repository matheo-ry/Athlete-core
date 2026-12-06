import { getSupabaseClient } from '../../supabase';
import { clientFeeFailure, parseClientFees, parseClientSubscriptions } from '../client-fees-schema';
import type {
  ClientFee,
  ClientFeeResult,
  ClientSubscription,
  FeeInput,
} from '../client-fees-schema';

// Acceso a las cuotas de los clientes (PR 6.9). Solo lo llaman los hooks de
// `useClientFees` (AGENTS.md §4). La seguridad la dan el RLS y las funciones.

export async function fetchClientFees(tenantId: string): Promise<ClientFee[]> {
  const { data, error } = await getSupabaseClient()
    .from('client_fees')
    .select('id, name, amount_cents, currency, is_active')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: true });
  if (error !== null) {
    throw new Error(`Could not load client fees: ${error.code}`);
  }
  return parseClientFees(data);
}

export async function fetchClientSubscriptions(tenantId: string): Promise<ClientSubscription[]> {
  const { data, error } = await getSupabaseClient()
    .from('client_subscriptions')
    .select('client_id, fee_id, status')
    .eq('tenant_id', tenantId);
  if (error !== null) {
    throw new Error(`Could not load client subscriptions: ${error.code}`);
  }
  return parseClientSubscriptions(data);
}

export async function createClientFee(tenantId: string, input: FeeInput): Promise<ClientFeeResult> {
  const { error } = await getSupabaseClient().from('client_fees').insert({
    tenant_id: tenantId,
    name: input.name,
    amount_cents: input.amountCents,
    currency: input.currency,
  });
  return error === null ? 'ok' : clientFeeFailure(error.code, error.message);
}

export async function setClientFeeActive(
  tenantId: string,
  feeId: string,
  isActive: boolean,
): Promise<ClientFeeResult> {
  const { data, error } = await getSupabaseClient()
    .from('client_fees')
    .update({ is_active: isActive })
    .eq('tenant_id', tenantId)
    .eq('id', feeId)
    .select('id');
  if (error !== null) {
    return clientFeeFailure(error.code, error.message);
  }
  return data.length === 0 ? 'not_allowed' : 'ok';
}

export async function assignClientFee(
  tenantId: string,
  clientId: string,
  feeId: string | null,
): Promise<ClientFeeResult> {
  const { error } = await getSupabaseClient().rpc('assign_client_fee', {
    p_tenant_id: tenantId,
    p_client_id: clientId,
    // La función acepta null para quitar la cuota; los tipos generados no lo recogen.
    p_fee_id: feeId as string,
  });
  return error === null ? 'ok' : clientFeeFailure(error.code, error.message);
}

/** El interruptor "bloquear al que no paga" del negocio (columna propia, D-fase6-18). */
export async function fetchBlockUnpaid(tenantId: string): Promise<boolean> {
  const { data, error } = await getSupabaseClient()
    .from('tenants')
    .select('client_payments_block_unpaid')
    .eq('id', tenantId)
    .single();
  if (error !== null) {
    throw new Error(`Could not load the block setting: ${error.code}`);
  }
  return data.client_payments_block_unpaid;
}

export async function saveBlockUnpaid(tenantId: string, value: boolean): Promise<ClientFeeResult> {
  const { data, error } = await getSupabaseClient()
    .from('tenants')
    .update({ client_payments_block_unpaid: value })
    .eq('id', tenantId)
    .select('id');
  if (error !== null) {
    return clientFeeFailure(error.code, error.message);
  }
  return data.length === 0 ? 'not_allowed' : 'ok';
}
