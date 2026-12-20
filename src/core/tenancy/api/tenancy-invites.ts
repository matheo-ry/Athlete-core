import { z } from 'zod';
import { getSupabaseClient } from '../../supabase';
import { failureStatus } from './tenancy-failures';
import { normalizeInviteCode } from '../invite-code';
import { parseInvitePreview, parseJoinResult } from '../invite';
import { parseMemberships } from '../membership';
import type { TenancySource } from '../membership';

// Los espacios del usuario, las invitaciones y crear un negocio.
export function createInviteMethods(): Pick<
  TenancySource,
  | 'listMemberships'
  | 'previewInvite'
  | 'joinWithCode'
  | 'getInviteCode'
  | 'regenerateInviteCode'
  | 'createBusiness'
> {
  return {
    // Los espacios del usuario que tiene la sesión (my_spaces solo devuelve los
    // suyos). De uno dado de baja llega solo el nombre del coach (D-055). El id
    // del usuario solo sirve para la caché: la base de datos lo saca de la sesión.
    async listMemberships() {
      const { data, error } = await getSupabaseClient().rpc('my_spaces');
      if (error !== null) {
        // El registro lo hace la caché de TanStack Query (app/query-client.ts).
        throw new Error(`Could not load memberships: ${error.code}`);
      }
      return parseMemberships(data);
    },

    async previewInvite(code) {
      const { data, error } = await getSupabaseClient().rpc('preview_invite', {
        p_code: normalizeInviteCode(code),
      });
      return error === null ? parseInvitePreview(data) : failureStatus(error, 'preview invite');
    },

    async joinWithCode(code) {
      const { data, error } = await getSupabaseClient().rpc('join_tenant_with_code', {
        p_code: normalizeInviteCode(code),
      });
      return error === null ? parseJoinResult(data) : failureStatus(error, 'join with code');
    },

    // Solo el normal: el de prueba (trial_days) va aparte (PR 5.4). Si por una
    // carrera hubiera dos activos, vale el más nuevo (D-5.7-5).
    async getInviteCode(tenantId) {
      const { data, error } = await getSupabaseClient()
        .from('tenant_invites')
        .select('code')
        .eq('tenant_id', tenantId)
        .eq('is_active', true)
        .is('trial_days', null)
        .eq('is_friend_pass', false)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error !== null) {
        throw new Error(`Could not load invite code: ${error.code}`);
      }
      return data?.code ?? null;
    },

    async regenerateInviteCode(tenantId) {
      const { data, error } = await getSupabaseClient().rpc('regenerate_invite_code', {
        p_tenant: tenantId,
      });
      if (error !== null) {
        throw new Error(`Could not regenerate invite code: ${error.code}`);
      }
      return z.string().parse(data);
    },

    async createBusiness(name, coachTermsVersion) {
      const { data, error } = await getSupabaseClient().rpc('create_tenant', {
        p_name: name,
        p_coach_terms_version: coachTermsVersion,
      });
      if (error === null) {
        return { status: 'created', tenantId: z.string().parse(data) };
      }
      if (
        error.message === 'already_owner' ||
        error.message === 'invalid_name' ||
        error.message === 'terms_required'
      ) {
        return { status: error.message };
      }
      return failureStatus(error, 'create business');
    },
  };
}
