import { z } from 'zod';

// Coaches embajadores (PR 6.6, D-fase6-10). Lógica pura: lo que llega de la base de
// datos se valida aquí. El saldo es un descuento en las facturas, nunca efectivo.

const balanceSchema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/u),
  balance_cents: z.number().int(),
});

const entrySchema = z.object({
  at: z.string(),
  reason: z.string(),
  amount_cents: z.number().int(),
  currency: z.string().regex(/^[A-Z]{3}$/u),
});

const overviewSchema = z.object({
  code: z.string().nullable(),
  invited_count: z.number().int().nonnegative(),
  balances: z.array(balanceSchema),
  entries: z.array(entrySchema),
  claimed: z.boolean(),
  claim_blocker: z.string().nullable(),
  can_claim: z.boolean(),
});

export interface ReferralBalance {
  currency: string;
  balanceCents: number;
}

export interface ReferralEntry {
  at: string;
  reason: string;
  amountCents: number;
  currency: string;
}

export interface ReferralOverview {
  /** Su código para invitar; null si el negocio todavía no es de pago. */
  code: string | null;
  /** Cuántos negocios entraron con él; nunca quiénes. */
  invitedCount: number;
  balances: ReferralBalance[];
  entries: ReferralEntry[];
  /** Si este negocio ya aplicó el código de otro coach. */
  claimed: boolean;
  canClaim: boolean;
}

export function parseReferralOverview(value: unknown): ReferralOverview {
  const parsed = overviewSchema.parse(value);
  return {
    code: parsed.code,
    invitedCount: parsed.invited_count,
    balances: parsed.balances.map((b) => ({ currency: b.currency, balanceCents: b.balance_cents })),
    entries: parsed.entries.map((e) => ({
      at: e.at,
      reason: e.reason,
      amountCents: e.amount_cents,
      currency: e.currency,
    })),
    claimed: parsed.claimed,
    canClaim: parsed.can_claim,
  };
}

const claimStatusSchema = z.object({
  status: z.enum([
    'claimed',
    'rate_limited',
    'invalid_code',
    'self_referral',
    'inviter_is_member',
    'already_claimed',
    'not_new_coach',
    'window_expired',
    'already_paid',
  ]),
});

export type ClaimStatus = z.infer<typeof claimStatusSchema>['status'];

export type ClaimReferralResult = { status: ClaimStatus } | { status: 'offline' | 'error' };

export function parseClaimStatus(value: unknown): ClaimStatus {
  return claimStatusSchema.parse(value).status;
}
