import { annualSavingCents } from '@/core/billing';
import type { Money, PlanPrice } from '@/core/billing';

// "Plan y facturación" (PR 5.9): los precios activos agrupados por plan, con el
// ahorro del anual en céntimos (D-fase5-4). Lógica pura.

export interface PlanOffer {
  plan: string;
  maxClients: number | null;
  monthly: Money | null;
  annual: Money | null;
  /** Lo que se ahorra al año con el anual; null si falta alguna de las dos tarifas. */
  annualSaving: Money | null;
  /** Los precios no llevan impuestos: se suman al pagar. */
  taxExclusive: boolean;
  /** El id de cada precio (lo que se manda a billing-checkout, PR 5.15). */
  priceIds: { month: string | null; year: string | null };
}

const toMoney = (price: PlanPrice): Money => ({
  amountCents: price.amount_cents,
  currency: price.currency,
});

/**
 * Un plan por fila, en el orden en que llegan (el de `plans.sort_order`). Solo
 * se usa una moneda: la del primer precio (hoy solo hay EUR, P5-D4).
 */
export function planOffers(prices: readonly PlanPrice[]): PlanOffer[] {
  const currency = prices[0]?.currency;
  const offers = new Map<string, PlanOffer>();
  for (const price of prices) {
    if (price.currency !== currency) {
      continue;
    }
    const offer = offers.get(price.plan) ?? {
      plan: price.plan,
      maxClients: price.max_clients,
      monthly: null,
      annual: null,
      annualSaving: null,
      taxExclusive: price.tax_behavior === 'exclusive',
      priceIds: { month: null, year: null },
    };
    if (price.billing_interval === 'month') {
      offer.monthly = toMoney(price);
      offer.priceIds.month = price.id;
    } else {
      offer.annual = toMoney(price);
      offer.priceIds.year = price.id;
    }
    offers.set(price.plan, offer);
  }
  return [...offers.values()].map((offer) => ({
    ...offer,
    annualSaving:
      offer.monthly !== null && offer.annual !== null
        ? annualSavingCents(offer.monthly, offer.annual)
        : null,
  }));
}
