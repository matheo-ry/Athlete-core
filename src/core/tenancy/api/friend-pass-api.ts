import { z } from 'zod';

import { isNetworkError } from '../../auth/auth-errors';
import { logger } from '../../lib';
import { getSupabaseClient } from '../../supabase';
import {
  friendPassErrorStatus,
  parseFriendPass,
  parseInvitations,
  parseSharingSettings,
} from '../friend-pass';
import type {
  CreateFriendPassResult,
  FriendInvitation,
  FriendPass,
  SaveSharingResult,
  SharingSettings,
} from '../friend-pass';

// Pase para un amigo (get_my_friend_pass y create_friend_pass, PR 6.5) y los
// ajustes de compartir del negocio (tenants.friend_pass_enabled e instagram_handle).

interface RpcError {
  code?: string;
  message?: string;
}

function logError(error: RpcError, what: string): void {
  logger.error(`Could not ${what}`, { code: error.code ?? 'unknown' });
}

export async function fetchMyFriendPass(tenantId: string): Promise<FriendPass> {
  const { data, error } = await getSupabaseClient().rpc('get_my_friend_pass', {
    p_tenant_id: tenantId,
  });
  if (error !== null) {
    throw new Error(`Could not load friend pass: ${error.code}`);
  }
  return parseFriendPass(data);
}

export async function createFriendPass(tenantId: string): Promise<CreateFriendPassResult> {
  const { data, error } = await getSupabaseClient().rpc('create_friend_pass', {
    p_tenant_id: tenantId,
  });
  if (error === null) {
    return { status: 'ok', code: z.string().parse(data) };
  }
  if (isNetworkError(error)) {
    return { status: 'offline' };
  }
  const status = friendPassErrorStatus(error.message);
  if (status === 'error') {
    logError(error, 'create friend pass');
  }
  return { status };
}

/** El interruptor del pase y el @usuario del negocio (los leen sus miembros). */
export async function fetchSharingSettings(tenantId: string): Promise<SharingSettings> {
  const { data, error } = await getSupabaseClient()
    .from('tenants')
    .select('friend_pass_enabled, instagram_handle')
    .eq('id', tenantId)
    .single();
  if (error !== null) {
    throw new Error(`Could not load sharing settings: ${error.code}`);
  }
  return parseSharingSettings(data);
}

async function saveTenantColumn(
  tenantId: string,
  column: { friend_pass_enabled: boolean } | { instagram_handle: string | null },
  what: string,
): Promise<SaveSharingResult> {
  const { data, error } = await getSupabaseClient()
    .from('tenants')
    .update(column)
    .eq('id', tenantId)
    .select('id');
  if (error === null) {
    // Sin permiso, RLS no actualiza ninguna fila y tampoco da error.
    return data.length > 0 ? 'ok' : 'not_allowed';
  }
  if (isNetworkError(error)) {
    return 'offline';
  }
  // El check de la base de datos rechaza un @usuario que no vale.
  if (error.code === '23514') {
    return 'invalid';
  }
  logError(error, what);
  return 'error';
}

export function saveFriendPassEnabled(
  tenantId: string,
  enabled: boolean,
): Promise<SaveSharingResult> {
  return saveTenantColumn(tenantId, { friend_pass_enabled: enabled }, 'save friend pass setting');
}

export function saveInstagramHandle(
  tenantId: string,
  handle: string | null,
): Promise<SaveSharingResult> {
  return saveTenantColumn(tenantId, { instagram_handle: handle }, 'save instagram handle');
}

/** Quién entró con el pase de quién (lo lee el dueño; RLS filtra el resto). */
export async function fetchInvitations(tenantId: string): Promise<FriendInvitation[]> {
  const { data, error } = await getSupabaseClient()
    .from('tenant_members')
    .select('user_id, invited_by')
    .eq('tenant_id', tenantId)
    .not('invited_by', 'is', null);
  if (error !== null) {
    throw new Error(`Could not load invitations: ${error.code}`);
  }
  return parseInvitations(data);
}
