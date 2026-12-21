import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withdrawHealthConsent } from './health-consent-api';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('../../supabase', () => ({ getSupabaseClient: () => ({ rpc }) }));

describe('withdrawHealthConsent', () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it('sin error, ok', async () => {
    rpc.mockResolvedValue({ error: null });
    expect(await withdrawHealthConsent('t1')).toBe('ok');
    expect(rpc).toHaveBeenCalledWith('withdraw_health_consent', { p_tenant: 't1' });
  });

  it('consent_not_granted no es un fallo: "no había nada que retirar"', async () => {
    rpc.mockResolvedValue({ error: { code: 'P0001', message: 'consent_not_granted' } });
    expect(await withdrawHealthConsent('t1')).toBe('not_granted');
  });

  it('otro error de la base de datos, error', async () => {
    rpc.mockResolvedValue({ error: { code: 'P0001', message: 'not_allowed' } });
    expect(await withdrawHealthConsent('t1')).toBe('error');
  });
});
