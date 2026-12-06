import { z } from 'zod';

import { amountCentsSchema, currencyCodeSchema } from './money';

// Las cuotas mensuales que un coach cobra a sus clientes y cómo va cada cliente
// (PR 6.8 y 6.9, D-fase6-11 y D-fase6-12). Lo que sale de la base de datos es un dato
// de fuera: se valida aquí.

export const CLIENT_PAYMENT_STATUSES = ['none', 'active', 'past_due', 'unpaid'] as const;

export type ClientPaymentStatus = (typeof CLIENT_PAYMENT_STATUSES)[number];

export const clientPaymentStatusSchema = z.enum(CLIENT_PAYMENT_STATUSES);

export const clientFeeSchema = z.object({
  id: z.string(),
  name: z.string(),
  amountCents: amountCentsSchema,
  currency: currencyCodeSchema,
  isActive: z.boolean(),
});

export type ClientFee = z.infer<typeof clientFeeSchema>;

const feeRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  amount_cents: z.number(),
  currency: z.string(),
  is_active: z.boolean(),
});

export function parseClientFees(rows: unknown): ClientFee[] {
  return z
    .array(feeRowSchema)
    .parse(rows)
    .map((row) =>
      clientFeeSchema.parse({
        id: row.id,
        name: row.name,
        amountCents: row.amount_cents,
        currency: row.currency.trim(),
        isActive: row.is_active,
      }),
    );
}

/** La cuota y el estado de pago de un cliente (sin datos del proveedor). */
export interface ClientSubscription {
  clientId: string;
  feeId: string | null;
  status: ClientPaymentStatus;
}

const subscriptionRowSchema = z.object({
  client_id: z.string(),
  fee_id: z.string().nullable(),
  status: clientPaymentStatusSchema,
});

export function parseClientSubscriptions(rows: unknown): ClientSubscription[] {
  return z
    .array(subscriptionRowSchema)
    .parse(rows)
    .map((row) => ({ clientId: row.client_id, feeId: row.fee_id, status: row.status }));
}

/** Cómo salió crear o cambiar algo de las cuotas. */
export type ClientFeeResult = 'ok' | 'not_allowed' | 'disabled' | 'invalid' | 'offline' | 'error';

/** Los errores que devuelve la base de datos, a un resultado que la pantalla sabe contar. */
export function clientFeeFailure(code: string | undefined, message: string): ClientFeeResult {
  if (message.includes('client_payments_disabled') || code === '42501') {
    return 'disabled';
  }
  if (message.includes('not_allowed')) {
    return 'not_allowed';
  }
  if (
    message.includes('client_not_found') ||
    message.includes('fee_not_found') ||
    code === '23514' ||
    code === '22P02'
  ) {
    return 'invalid';
  }
  return 'error';
}

/** ¿Cuenta como "al día"? Sin cuota nadie debe nada. */
export function needsAttention(status: ClientPaymentStatus): boolean {
  return status === 'past_due' || status === 'unpaid';
}

export const feeFormSchema = z.object({
  name: z.string().trim().min(1).max(80),
  amountCents: amountCentsSchema.min(1),
  currency: currencyCodeSchema,
});

export type FeeInput = z.infer<typeof feeFormSchema>;

/** "29" o "29,50" → céntimos, o null si no es un importe válido. */
export function parseAmountToCents(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  return Math.round(Number(normalized) * 100);
}
