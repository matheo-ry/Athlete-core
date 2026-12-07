import { z } from 'zod';

import { isNetworkError } from '../../auth/auth-errors';
import { logger } from '../../lib';
import { getSupabaseClient } from '../../supabase';
import { parseContactLink, parseTrialInvite } from '../trial-and-contact';
import type {
  CreateTrialInviteResult,
  SaveContactLinkResult,
  TrialInvite,
} from '../trial-and-contact';

// El código de prueba (create_trial_invite, PR 5.4) y "Cómo contactarme"
// (tenants.contact_link). Aparte de supabase-tenancy-source.ts para no
// pasar de ~250 líneas por archivo.

interface RpcError {
  code?: string;
  message?: string;
}

/**
 * El código de prueba activo del negocio, o null. Lo ve su coach (owner o staff).
 * Si por una carrera hubiera dos activos, vale el más nuevo: con `maybeSingle()`
 * a secas, dos filas dejarían la tarjeta en error para siempre (D-5.7-5).
 */
export async function fetchTrialInvite(tenantId: string): Promise<TrialInvite | null> {
  const { data, error } = await getSupabaseClient()
    .from('tenant_invites')
    .select('code, trial_days')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .not('trial_days', 'is', null)
    // Los pases de los clientes (PR 6.5) no son el código de prueba del coach.
    .eq('is_friend_pass', false)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error !== null) {
    throw new Error(`Could not load trial invite: ${error.code}`);
  }
  return parseTrialInvite(data);
}

/** Crea el código de prueba; el anterior deja de valer. Solo el dueño. */
export async function createTrialInvite(
  tenantId: string,
  days: number,
): Promise<CreateTrialInviteResult> {
  const { data, error } = await getSupabaseClient().rpc('create_trial_invite', {
    p_tenant_id: tenantId,
    p_days: days,
  });
  if (error === null) {
    return { status: 'ok', invite: { code: z.string().parse(data), days } };
  }
  if (isNetworkError(error)) {
    return { status: 'offline' };
  }
  if (error.message === 'not_allowed') {
    return { status: 'not_allowed' };
  }
  logError(error, 'create trial invite');
  return { status: 'error' };
}

/** El "Cómo contactarme" del negocio (lo leen sus miembros). */
export async function fetchContactLink(tenantId: string): Promise<string | null> {
  const { data, error } = await getSupabaseClient()
    .from('tenants')
    .select('contact_link')
    .eq('id', tenantId)
    .single();
  if (error !== null) {
    throw new Error(`Could not load contact link: ${error.code}`);
  }
  return parseContactLink(data);
}

/**
 * Guarda el contacto (null lo quita). Solo el dueño: la política de tenants
 * no deja cambiar nada a los demás, y entonces no cambia ninguna fila.
 */
export async function saveContactLink(
  tenantId: string,
  link: string | null,
): Promise<SaveContactLinkResult> {
  const { data, error } = await getSupabaseClient()
    .from('tenants')
    .update({ contact_link: link })
    .eq('id', tenantId)
    .select('id');
  if (error === null) {
    return data.length === 1 ? 'ok' : 'not_allowed';
  }
  if (isNetworkError(error)) {
    return 'offline';
  }
  // 23514: el check de la base de datos (no debería llegar: la app valida antes).
  if (error.code === '23514') {
    return 'invalid';
  }
  logError(error, 'save contact link');
  return 'error';
}

function logError(error: RpcError, action: string) {
  // Sin datos personales: solo el código técnico.
  logger.error(`Tenancy: ${action} failed`, { code: error.code });
}
