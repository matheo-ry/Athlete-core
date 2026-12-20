import { describe, expect, it } from 'vitest';

import { parseClaimStatus, parseReferralOverview } from './referrals';

// Datos inventados.
const OVERVIEW = {
  code: 'K7M49XQ2',
  invited_count: 2,
  balances: [{ currency: 'EUR', balance_cents: 580 }],
  entries: [
    { at: '2026-12-08T10:00:00Z', reason: 'referral_payment', amount_cents: 580, currency: 'EUR' },
  ],
  claimed: false,
  claim_blocker: null,
  can_claim: true,
};

describe('parseReferralOverview', () => {
  it('lee el código, cuántos entraron, el saldo por moneda y los apuntes', () => {
    expect(parseReferralOverview(OVERVIEW)).toEqual({
      code: 'K7M49XQ2',
      invitedCount: 2,
      balances: [{ currency: 'EUR', balanceCents: 580 }],
      entries: [
        {
          at: '2026-12-08T10:00:00Z',
          reason: 'referral_payment',
          amountCents: 580,
          currency: 'EUR',
        },
      ],
      claimed: false,
      canClaim: true,
    });
  });

  it('sin código (negocio gratuito) y sin saldo', () => {
    const parsed = parseReferralOverview({ ...OVERVIEW, code: null, balances: [], entries: [] });
    expect(parsed.code).toBeNull();
    expect(parsed.balances).toEqual([]);
  });

  it('no deja pasar una moneda que no es ISO ni un recuento negativo', () => {
    expect(() =>
      parseReferralOverview({ ...OVERVIEW, balances: [{ currency: 'euro', balance_cents: 1 }] }),
    ).toThrow();
    expect(() => parseReferralOverview({ ...OVERVIEW, invited_count: -1 })).toThrow();
  });

  it('no lleva nada de quién ha entrado: solo un número', () => {
    expect(Object.keys(parseReferralOverview(OVERVIEW)).sort()).toEqual([
      'balances',
      'canClaim',
      'claimed',
      'code',
      'entries',
      'invitedCount',
    ]);
  });
});

describe('parseClaimStatus', () => {
  it('acepta los estados de claim_referral y rechaza otros', () => {
    expect(parseClaimStatus({ status: 'claimed' })).toBe('claimed');
    expect(parseClaimStatus({ status: 'window_expired' })).toBe('window_expired');
    expect(() => parseClaimStatus({ status: 'otro' })).toThrow();
  });
});
