import { describe, expect, it } from 'vitest';

import type { PlanPrice } from '@/core/billing';

import { planOffers } from './billing-plans';

function price(
  plan: string,
  billing_interval: 'month' | 'year',
  amount_cents: number,
  currency = 'EUR',
): PlanPrice {
  return {
    plan,
    max_clients: plan === 'starter' ? 10 : null,
    billing_interval,
    currency,
    amount_cents,
    tax_behavior: 'exclusive',
  };
}

describe('planOffers (PR 5.9)', () => {
  it('agrupa mensual y anual por plan, con el ahorro anual en céntimos', () => {
    expect(
      planOffers([
        price('starter', 'month', 1900),
        price('starter', 'year', 19000),
        price('studio', 'month', 7900),
      ]),
    ).toEqual([
      {
        plan: 'starter',
        maxClients: 10,
        monthly: { amountCents: 1900, currency: 'EUR' },
        annual: { amountCents: 19000, currency: 'EUR' },
        annualSaving: { amountCents: 3800, currency: 'EUR' },
        taxExclusive: true,
      },
      {
        plan: 'studio',
        maxClients: null,
        monthly: { amountCents: 7900, currency: 'EUR' },
        annual: null,
        annualSaving: null,
        taxExclusive: true,
      },
    ]);
  });

  it('solo usa la moneda del primer precio', () => {
    expect(
      planOffers([price('pro', 'month', 3900), price('pro', 'month', 4500, 'USD')]),
    ).toHaveLength(1);
  });

  it('sin precios, ninguna oferta', () => {
    expect(planOffers([])).toEqual([]);
  });
});
