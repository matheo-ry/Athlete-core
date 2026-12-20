import { isNetworkError } from '../../auth/auth-errors';
import { logger } from '../../lib';
import { getSupabaseClient } from '../../supabase';
import { parseClaimStatus, parseReferralOverview } from '../referrals';
import type { ClaimReferralResult, ReferralOverview } from '../referrals';

// Coaches embajadores (get_referral_overview y claim_referral, PR 6.6). Solo el dueño.

/** `null`: embajadores está apagado para este negocio (`referrals_disabled`), no es un fallo. */
export async function fetchReferralOverview(tenantId: string): Promise<ReferralOverview | null> {
  const { data, error } = await getSupabaseClient().rpc('get_referral_overview', {
    p_tenant_id: tenantId,
  });
  if (error !== null && error.message.includes('referrals_disabled')) {
    return null;
  }
  if (error !== null) {
    throw new Error(`Could not load referral overview: ${error.message}`);
  }
  return parseReferralOverview(data);
}

export async function claimReferral(tenantId: string, code: string): Promise<ClaimReferralResult> {
  const { data, error } = await getSupabaseClient().rpc('claim_referral', {
    p_tenant_id: tenantId,
    p_code: code,
  });
  if (error === null) {
    return { status: parseClaimStatus(data) };
  }
  if (isNetworkError(error)) {
    return { status: 'offline' };
  }
  logger.error('Could not claim referral', { code: error.code ?? 'unknown' });
  return { status: 'error' };
}
