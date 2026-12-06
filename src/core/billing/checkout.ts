import { z } from 'zod';

// Cobrar o cambiar de plan (PR 5.15): lo que contesta la Edge Function
// `billing-checkout` y los motivos por los que puede negarse. Lógica pura.

export const CHECKOUT_FAILURES = [
  'not_allowed',
  'checkout_disabled',
  'not_enough_seats',
  'already_on_plan',
  'price_not_found',
  'price_not_linked',
  'currency_not_supported',
  'tenant_suspended',
  'offline',
  'error',
] as const;

export type CheckoutFailure = (typeof CHECKOUT_FAILURES)[number];

export type CheckoutResult =
  | { status: 'checkout'; url: string }
  | { status: 'updated' }
  | { status: 'error'; reason: CheckoutFailure };

const responseSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('checkout'), url: z.string() }),
  z.object({ mode: z.literal('updated') }),
]);

/**
 * Solo se sale hacia una página de pago de Stripe (https y *.stripe.com): una
 * respuesta rara no puede mandar al coach a cualquier otro sitio.
 */
export function isSafeProviderUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      (url.hostname === 'stripe.com' || url.hostname.endsWith('.stripe.com'))
    );
  } catch {
    return false;
  }
}

export function parseCheckoutResponse(data: unknown): CheckoutResult {
  const parsed = responseSchema.safeParse(data);
  if (!parsed.success) {
    return { status: 'error', reason: 'error' };
  }
  if (parsed.data.mode === 'updated') {
    return { status: 'updated' };
  }
  return isSafeProviderUrl(parsed.data.url)
    ? { status: 'checkout', url: parsed.data.url }
    : { status: 'error', reason: 'error' };
}

/** El código de error de la función (`{ error: 'not_enough_seats' }`) como motivo. */
export function parseCheckoutFailure(body: unknown): CheckoutFailure {
  const code =
    typeof body === 'object' && body !== null && 'error' in body
      ? (body as { error?: unknown }).error
      : undefined;
  return (CHECKOUT_FAILURES as readonly unknown[]).includes(code)
    ? (code as CheckoutFailure)
    : 'error';
}
