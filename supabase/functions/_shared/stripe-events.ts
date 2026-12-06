// De un aviso de Stripe a lo que se le pide a la base de datos (PR 5.15).
// Solo se atienden los avisos de suscripción: llevan el objeto entero, y Stripe
// manda `customer.subscription.updated` en cada cambio de pago, de plan o de
// cancelación. El resto (checkout, facturas…) se contesta 200 y se ignora.
// Puro: lo prueba Vitest. Ninguna clave ni librería.

export const HANDLED_EVENT_TYPES = [
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
] as const;

/** Lo que recibe `public.billing_apply_event` (migración 34). */
export interface BillingEventArgs {
  eventId: string;
  eventType: string;
  /** Segundos Unix en que Stripe creó el aviso: para descartar los atrasados. */
  eventCreated: number;
  tenantId: string | null;
  subscriptionId: string;
  customerId: string;
  priceId: string | null;
  /** Estado de Stripe tal cual: lo traduce la base de datos. */
  status: string;
  /** Segundos Unix, o null. */
  currentPeriodEnd: number | null;
  cancelAtPeriodEnd: boolean;
}

export type TranslatedEvent =
  { action: 'ignore'; reason: string } | { action: 'apply'; args: BillingEventArgs };

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function seconds(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Traduce un aviso. No lanza: un aviso raro se ignora con su motivo (Stripe
 * reintenta lo que no recibe como 2xx, y un aviso mal formado no mejora al
 * repetirse).
 */
export function translateStripeEvent(event: unknown): TranslatedEvent {
  if (!isRecord(event)) {
    return { action: 'ignore', reason: 'not_an_object' };
  }
  const type = text(event['type']);
  const eventId = text(event['id']);
  const created = seconds(event['created']);
  if (type === null || eventId === null || created === null) {
    return { action: 'ignore', reason: 'missing_fields' };
  }
  if (!(HANDLED_EVENT_TYPES as readonly string[]).includes(type)) {
    return { action: 'ignore', reason: 'unhandled_type' };
  }
  const data = event['data'];
  const subscription = isRecord(data) ? data['object'] : null;
  if (!isRecord(subscription)) {
    return { action: 'ignore', reason: 'missing_subscription' };
  }

  const subscriptionId = text(subscription['id']);
  const customerId = text(subscription['customer']);
  const status = text(subscription['status']);
  if (subscriptionId === null || customerId === null || status === null) {
    return { action: 'ignore', reason: 'missing_subscription_fields' };
  }

  const items = isRecord(subscription['items']) ? subscription['items']['data'] : null;
  const firstItem = Array.isArray(items) && isRecord(items[0]) ? items[0] : null;
  const price = firstItem !== null && isRecord(firstItem['price']) ? firstItem['price'] : null;

  // Según la versión de la API, el fin del periodo está en la suscripción o en
  // su primer elemento.
  const periodEnd =
    seconds(subscription['current_period_end']) ??
    (firstItem === null ? null : seconds(firstItem['current_period_end']));

  const metadata = isRecord(subscription['metadata']) ? subscription['metadata'] : {};
  const tenant = text(metadata['tenant_id']);

  return {
    action: 'apply',
    args: {
      eventId,
      eventType: type,
      eventCreated: created,
      tenantId: tenant !== null && UUID.test(tenant) ? tenant.toLowerCase() : null,
      subscriptionId,
      customerId,
      priceId: price === null ? null : text(price['id']),
      // Un borrado es una cancelación aunque el objeto diga otra cosa.
      status: type === 'customer.subscription.deleted' ? 'canceled' : status,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: subscription['cancel_at_period_end'] === true,
    },
  };
}
