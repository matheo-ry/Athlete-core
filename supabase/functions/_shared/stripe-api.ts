// La API de Stripe con `fetch`, sin librería (PR 5.15 y 5.16). Recibe la clave y
// el `fetch` de fuera: en las funciones, la clave sale de los secretos de
// Supabase; en los tests, de un valor inventado y un `fetch` falso. Nunca
// una clave en el código (regla de oro 3).

const STRIPE_API = 'https://api.stripe.com/v1';

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export interface StripeClient {
  secretKey: string;
  fetchFn: FetchFn;
}

export class StripeError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(`Stripe request failed: ${String(status)} ${code}`);
    this.status = status;
    this.code = code;
  }
}

type FormValue = string | number | boolean | undefined | null | FormValue[] | FormObject;
interface FormObject {
  [key: string]: FormValue;
}

/**
 * Cuerpo `application/x-www-form-urlencoded` con la notación de corchetes de
 * Stripe: `{ line_items: [{ price: 'p' }] }` → `line_items[0][price]=p`.
 */
export function encodeForm(value: FormObject): string {
  const pairs: string[] = [];
  const walk = (prefix: string, item: FormValue) => {
    if (item === undefined || item === null) {
      return;
    }
    if (Array.isArray(item)) {
      item.forEach((child, index) => walk(`${prefix}[${String(index)}]`, child));
    } else if (typeof item === 'object') {
      for (const [key, child] of Object.entries(item)) {
        walk(`${prefix}[${key}]`, child);
      }
    } else {
      pairs.push(`${encodeURIComponent(prefix)}=${encodeURIComponent(String(item))}`);
    }
  };
  for (const [key, child] of Object.entries(value)) {
    walk(key, child);
  }
  return pairs.join('&');
}

async function request(
  client: StripeClient,
  method: 'GET' | 'POST',
  path: string,
  body?: FormObject,
  idempotencyKey?: string,
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${client.secretKey}`,
  };
  let url = `${STRIPE_API}${path}`;
  const init: RequestInit = { method, headers };
  if (method === 'POST') {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    if (idempotencyKey !== undefined) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    init.body = encodeForm(body ?? {});
  } else if (body !== undefined) {
    url += `?${encodeForm(body)}`;
  }
  const response = await client.fetchFn(url, init);
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error =
      typeof json === 'object' && json !== null && 'error' in json
        ? (json as { error?: { code?: unknown; type?: unknown } }).error
        : undefined;
    const code =
      typeof error?.code === 'string'
        ? error.code
        : typeof error?.type === 'string'
          ? error.type
          : 'unknown';
    throw new StripeError(response.status, code);
  }
  return typeof json === 'object' && json !== null ? (json as Record<string, unknown>) : {};
}

export interface CheckoutInput {
  priceId: string;
  tenantId: string;
  /** Si el negocio ya tiene cliente en Stripe, se reutiliza. */
  customerId: string | null;
  successUrl: string;
  cancelUrl: string;
}

/**
 * Sesión de pago de una suscripción. El IVA automático y pedir el número de IVA
 * se activan aquí, en cada sesión (docs/referencia/guia-pagos.md §4).
 */
export async function createCheckoutSession(
  client: StripeClient,
  input: CheckoutInput,
): Promise<{ url: string }> {
  const session = await request(
    client,
    'POST',
    '/checkout/sessions',
    {
      mode: 'subscription',
      line_items: [{ price: input.priceId, quantity: 1 }],
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      client_reference_id: input.tenantId,
      // Los avisos de la suscripción llevan el negocio: así se sabe de quién es.
      subscription_data: { metadata: { tenant_id: input.tenantId } },
      automatic_tax: { enabled: true },
      tax_id_collection: { enabled: true },
      billing_address_collection: 'required',
      ...(input.customerId === null
        ? {}
        : { customer: input.customerId, customer_update: { address: 'auto', name: 'auto' } }),
    },
    `checkout-${input.tenantId}-${input.priceId}-${String(Math.floor(Date.now() / 60000))}`,
  );
  const url = session['url'];
  if (typeof url !== 'string' || !url.startsWith('https://')) {
    throw new StripeError(502, 'no_checkout_url');
  }
  return { url };
}

/** Cambia el precio de la suscripción de siempre (con prorrateo). */
export async function changeSubscriptionPrice(
  client: StripeClient,
  subscriptionId: string,
  priceId: string,
): Promise<void> {
  const subscription = await request(client, 'GET', `/subscriptions/${encodeURIComponent(subscriptionId)}`);
  const items = subscription['items'];
  const data = typeof items === 'object' && items !== null ? (items as { data?: unknown }).data : null;
  const first = Array.isArray(data) ? (data[0] as { id?: unknown } | undefined) : undefined;
  if (typeof first?.id !== 'string') {
    throw new StripeError(502, 'no_subscription_item');
  }
  await request(client, 'POST', `/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    items: [{ id: first.id, price: priceId }],
    proration_behavior: 'create_prorations',
  });
}

/** Portal del cliente (PR 5.16): cambiar la tarjeta, ver facturas y cancelar. */
export async function createPortalSession(
  client: StripeClient,
  customerId: string,
  returnUrl: string,
): Promise<{ url: string }> {
  const session = await request(client, 'POST', '/billing_portal/sessions', {
    customer: customerId,
    return_url: returnUrl,
  });
  const url = session['url'];
  if (typeof url !== 'string' || !url.startsWith('https://')) {
    throw new StripeError(502, 'no_portal_url');
  }
  return { url };
}

export interface InvoiceSummary {
  id: string;
  number: string | null;
  created: number;
  totalCents: number;
  currency: string;
  status: string;
  hostedUrl: string | null;
}

/** Las últimas facturas del cliente (PR 5.16). Solo lo que se enseña. */
export async function listInvoices(
  client: StripeClient,
  customerId: string,
): Promise<InvoiceSummary[]> {
  const result = await request(client, 'GET', '/invoices', { customer: customerId, limit: 24 });
  const data = result['data'];
  if (!Array.isArray(data)) {
    return [];
  }
  const invoices: InvoiceSummary[] = [];
  for (const raw of data as unknown[]) {
    if (typeof raw !== 'object' || raw === null) {
      continue;
    }
    const item = raw as Record<string, unknown>;
    const hosted = item['hosted_invoice_url'];
    // Un borrador aún no es una factura: no se enseña.
    if (item['status'] === 'draft') {
      continue;
    }
    if (
      typeof item['id'] !== 'string' ||
      typeof item['created'] !== 'number' ||
      typeof item['total'] !== 'number' ||
      typeof item['currency'] !== 'string' ||
      typeof item['status'] !== 'string'
    ) {
      continue;
    }
    invoices.push({
      id: item['id'],
      number: typeof item['number'] === 'string' ? item['number'] : null,
      created: item['created'],
      totalCents: item['total'],
      currency: item['currency'].toUpperCase(),
      status: item['status'],
      hostedUrl: typeof hosted === 'string' && hosted.startsWith('https://') ? hosted : null,
    });
  }
  return invoices;
}
