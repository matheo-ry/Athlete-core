import { describe, expect, it } from 'vitest';

import { billingOverviewSchema, parseBillingOverview } from './billing-overview-schema';

// Datos inventados: precios del seed, no los reales (P5-D2).
const validOverview = {
  plan: 'pro',
  status: 'active',
  billing_interval: 'month',
  currency: 'EUR',
  current_period_end: '2026-12-31T10:00:00.123456+00:00',
  cancel_at_period_end: false,
  seats: { used: 4, max: 30 },
  prices: [
    {
      id: '22222222-2222-4222-8222-222222222222',
      plan: 'pro',
      max_clients: 30,
      billing_interval: 'month',
      currency: 'EUR',
      amount_cents: 2900,
      tax_behavior: 'inclusive',
    },
  ],
};

describe('billingOverviewSchema', () => {
  it('acepta la respuesta de get_billing_overview', () => {
    expect(parseBillingOverview(validOverview)).toEqual(validOverview);
  });

  it('acepta un negocio sin suscripción ni límite', () => {
    const free = {
      ...validOverview,
      plan: 'studio',
      status: 'none',
      billing_interval: null,
      currency: null,
      current_period_end: null,
      seats: { used: 12, max: null },
      prices: [],
    };
    expect(billingOverviewSchema.safeParse(free).success).toBe(true);
  });

  it('rechaza importes con decimales, a cero o con la moneda en minúsculas', () => {
    const withPrice = (price: Record<string, unknown>) => ({
      ...validOverview,
      prices: [{ ...validOverview.prices[0], ...price }],
    });
    expect(billingOverviewSchema.safeParse(withPrice({ amount_cents: 29.5 })).success).toBe(false);
    expect(billingOverviewSchema.safeParse(withPrice({ amount_cents: 0 })).success).toBe(false);
    expect(billingOverviewSchema.safeParse(withPrice({ currency: 'eur' })).success).toBe(false);
  });

  it('rechaza un estado o una fecha desconocidos', () => {
    expect(billingOverviewSchema.safeParse({ ...validOverview, status: 'trialing' }).success).toBe(
      false,
    );
    expect(
      billingOverviewSchema.safeParse({ ...validOverview, current_period_end: 'mañana' }).success,
    ).toBe(false);
  });

  it('parseBillingOverview lanza si la forma no encaja', () => {
    expect(() => parseBillingOverview({})).toThrow();
  });
});
