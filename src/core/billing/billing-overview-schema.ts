import { z } from 'zod';

import { amountCentsSchema, currencyCodeSchema } from './money';

// Lo que devuelve `get_billing_overview(p_tenant_id)` (PR 5.1, D-5.1-4) como jsonb.
// Llega de Supabase, así que se valida siempre antes de usarla (D-5.3-2).

export const BILLING_INTERVALS = ['month', 'year'] as const;

export const SUBSCRIPTION_STATUSES = ['none', 'active', 'past_due', 'canceled'] as const;

export const TAX_BEHAVIORS = ['exclusive', 'inclusive'] as const;

export const billingIntervalSchema = z.enum(BILLING_INTERVALS);

const maxClientsSchema = z.number().int().nonnegative().nullable();

export const planPriceSchema = z.object({
  /** El id del precio: lo que se manda a billing-checkout (PR 5.15). */
  id: z.uuid(),
  plan: z.string().min(1),
  /** Plazas del plan; null = sin límite. */
  max_clients: maxClientsSchema,
  billing_interval: billingIntervalSchema,
  currency: currencyCodeSchema,
  amount_cents: amountCentsSchema.positive(),
  tax_behavior: z.enum(TAX_BEHAVIORS),
});

export const billingOverviewSchema = z.object({
  plan: z.string().min(1),
  status: z.enum(SUBSCRIPTION_STATUSES),
  billing_interval: billingIntervalSchema.nullable(),
  currency: currencyCodeSchema.nullable(),
  current_period_end: z.iso.datetime({ offset: true }).nullable(),
  cancel_at_period_end: z.boolean(),
  seats: z.object({
    used: z.number().int().nonnegative(),
    /** null = sin límite. */
    max: maxClientsSchema,
  }),
  prices: z.array(planPriceSchema),
});

export type BillingInterval = z.infer<typeof billingIntervalSchema>;

export type SubscriptionStatus = BillingOverview['status'];

export type PlanPrice = z.infer<typeof planPriceSchema>;

export type BillingOverview = z.infer<typeof billingOverviewSchema>;

/** Valida la respuesta de `get_billing_overview`; lanza un ZodError si no encaja. */
export function parseBillingOverview(raw: unknown): BillingOverview {
  return billingOverviewSchema.parse(raw);
}
