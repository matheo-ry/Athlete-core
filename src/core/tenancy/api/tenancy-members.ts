import { getSupabaseClient } from '../../supabase';
import { memberActionFailure, leaveCoachFailure, purgeClientFailure } from './tenancy-failures';
import { parseMembers, parsePlanLimit } from '../members';
import type { TenancySource } from '../membership';

// Los miembros del negocio: listar, límite del plan, dar de baja, dejar al coach y reactivar.
export function createMemberMethods(): Pick<
  TenancySource,
  | 'listMembers'
  | 'getPlanLimit'
  | 'archiveClient'
  | 'leaveCoach'
  | 'purgeClient'
  | 'reactivateClient'
> {
  return {
    // Las consultas de un coach. El RLS solo deja ver los miembros, los perfiles
    // y el código de los negocios donde es owner o staff.
    async listMembers(tenantId) {
      const client = getSupabaseClient();
      const members = await client
        .from('tenant_members')
        .select('user_id, role, status, created_at, trial_ends_at')
        .eq('tenant_id', tenantId);
      if (members.error !== null) {
        throw new Error(`Could not load members: ${members.error.code}`);
      }
      const profiles = await client
        .from('profiles')
        .select('user_id, display_name')
        .in(
          'user_id',
          members.data.map((row) => row.user_id),
        );
      if (profiles.error !== null) {
        throw new Error(`Could not load member profiles: ${profiles.error.code}`);
      }
      return parseMembers(members.data, profiles.data);
    },

    async getPlanLimit(tenantId) {
      const { data, error } = await getSupabaseClient()
        .from('tenants')
        .select('plan, plans(max_clients)')
        .eq('id', tenantId)
        .single();
      if (error !== null) {
        throw new Error(`Could not load plan: ${error.code}`);
      }
      return parsePlanLimit(data);
    },

    async archiveClient(tenantId, userId) {
      const { error } = await getSupabaseClient().rpc('archive_client', {
        p_tenant: tenantId,
        p_user: userId,
      });
      return error === null ? 'ok' : memberActionFailure(error, 'archive client');
    },

    async leaveCoach(tenantId) {
      const { error } = await getSupabaseClient().rpc('leave_coach', { p_tenant_id: tenantId });
      return error === null ? 'ok' : leaveCoachFailure(error);
    },

    async purgeClient(tenantId, userId) {
      const { error } = await getSupabaseClient().rpc('purge_client_data', {
        p_tenant_id: tenantId,
        p_user_id: userId,
      });
      return error === null ? 'ok' : purgeClientFailure(error);
    },

    async reactivateClient(tenantId, userId) {
      const { error } = await getSupabaseClient().rpc('reactivate_client', {
        p_tenant: tenantId,
        p_user: userId,
      });
      return error === null ? 'ok' : memberActionFailure(error, 'reactivate client');
    },
  };
}
