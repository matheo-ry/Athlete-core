import { getSupabaseClient } from '../../supabase';
import { memberActionFailure, leaveCoachFailure, purgeClientFailure } from './tenancy-failures';
import { parseMemberList, parsePlanLimit } from '../members';
import type { TenancySource } from '../membership';

// Cuántas filas da PostgREST por respuesta como máximo.
export const MEMBERS_PAGE_SIZE = 1000;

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
    // `list_tenant_members` une los miembros con sus nombres en el servidor y los da en un
    // orden estable; PostgREST corta cada respuesta en 1000 filas, así que se lee por
    // páginas hasta que una venga corta (D-aud2-7). Manda el RLS: el coach ve su negocio.
    async listMembers(tenantId) {
      const client = getSupabaseClient();
      const rows: unknown[] = [];
      for (let from = 0; ; from += MEMBERS_PAGE_SIZE) {
        const { data, error } = await client
          .rpc('list_tenant_members', { p_tenant: tenantId })
          .range(from, from + MEMBERS_PAGE_SIZE - 1);
        if (error !== null) {
          throw new Error(`Could not load members: ${error.code}`);
        }
        rows.push(...data);
        if (data.length < MEMBERS_PAGE_SIZE) {
          return parseMemberList(rows);
        }
      }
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
