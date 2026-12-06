// Las funciones de pago, como funciones puras que reciben sus
// dependencias (PR 5.15 y 5.16): así las prueba Vitest sin Deno, sin red y sin
// ninguna clave. Los `index.ts` de cada función solo las conectan con
// `Deno.serve` y los secretos de Supabase.

import { DbError } from './postgrest.ts';
import { StripeError, changeSubscriptionPrice, createCheckoutSession } from './stripe-api.ts';
import type { InvoiceSummary, StripeClient } from './stripe-api.ts';
import { createPortalSession, listInvoices } from './stripe-api.ts';
import { translateStripeEvent } from './stripe-events.ts';
import type { BillingEventArgs } from './stripe-events.ts';
import { verifyStripeSignature } from './stripe-signature.ts';

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...extra },
  });
}

// ---------------------------------------------------------------------
// Webhook: Stripe → base de datos
// ---------------------------------------------------------------------

export interface WebhookDeps {
  /** STRIPE_WEBHOOK_SECRET. Sin él, todo se rechaza. */
  webhookSecret: string | undefined;
  nowSeconds: () => number;
  /** `public.billing_apply_event` con la clave de servicio. */
  applyEvent: (args: BillingEventArgs) => Promise<string>;
  /** Solo ids y resultados: nunca el cuerpo del aviso ni datos de pago. */
  log: (message: string, data: Record<string, string>) => void;
}

/** Resultados de la base de datos que Stripe no debe reintentar. */
const FINAL_RESULTS = new Set([
  'applied',
  'duplicate',
  'stale',
  'ignored',
  'other_subscription',
  'tenant_not_found',
  // El aviso no cuadra con lo guardado: se apunta en la base de datos y no se reintenta.
  'tenant_mismatch',
]);

export async function handleWebhook(request: Request, deps: WebhookDeps): Promise<Response> {
  if (request.method !== 'POST') {
    return json(405, { error: 'method_not_allowed' });
  }
  if (deps.webhookSecret === undefined || deps.webhookSecret === '') {
    // Falla cerrado: sin secreto no se acepta nada.
    deps.log('billing-webhook: secret not configured', {});
    return json(500, { error: 'not_configured' });
  }
  // Los bytes exactos: la firma se calcula sobre ellos, no sobre un texto re-codificado.
  const raw = new Uint8Array(await request.arrayBuffer());
  const valid = await verifyStripeSignature(
    raw,
    request.headers.get('stripe-signature'),
    deps.webhookSecret,
    deps.nowSeconds(),
  );
  if (!valid) {
    return json(400, { error: 'invalid_signature' });
  }

  let event: unknown;
  try {
    event = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return json(400, { error: 'invalid_json' });
  }

  const translated = translateStripeEvent(event);
  if (translated.action === 'ignore') {
    return json(200, { received: true, ignored: translated.reason });
  }

  try {
    const result = await deps.applyEvent(translated.args);
    deps.log('billing-webhook: event handled', {
      event: translated.args.eventId,
      type: translated.args.eventType,
      result,
    });
    if (FINAL_RESULTS.has(result)) {
      return json(200, { received: true, result });
    }
    // 'unknown_price' u otro: el proveedor reintenta mientras se arregla (precio sin enlazar).
    return json(422, { error: result });
  } catch (error) {
    deps.log('billing-webhook: database error', {
      event: translated.args.eventId,
      code: error instanceof DbError ? error.code : 'unknown',
    });
    return json(500, { error: 'database_error' });
  }
}

// ---------------------------------------------------------------------
// Rutas de la web: cobrar, cambiar de plan, portal y facturas
// ---------------------------------------------------------------------

export interface CorsConfig {
  /** La dirección de la web (`APP_URL`): solo ella puede llamar desde un navegador. */
  appUrl: string | undefined;
}

/** `APP_URL` sin barras finales: el origen CORS y las direcciones de vuelta salen de aquí. */
export function normalizeAppUrl(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim().replace(/\/+$/, '');
  return trimmed === '' ? undefined : trimmed;
}

function corsHeaders(config: CorsConfig): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': normalizeAppUrl(config.appUrl) ?? 'null',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

const DB_ERROR_STATUS: Record<string, number> = {
  not_allowed: 403,
  checkout_disabled: 403,
  price_not_found: 404,
  price_not_linked: 409,
  not_enough_seats: 409,
  already_on_plan: 409,
  no_customer: 409,
  currency_not_supported: 409,
  tenant_suspended: 409,
};

function failure(error: unknown, cors: Record<string, string>): Response {
  if (error instanceof DbError) {
    const status = DB_ERROR_STATUS[error.code];
    if (status !== undefined) {
      return json(status, { error: error.code }, cors);
    }
    // 401 y 403 de PostgREST sin código nuestro: sesión no válida.
    if (error.status === 401) {
      return json(401, { error: 'unauthorized' }, cors);
    }
  }
  if (error instanceof StripeError) {
    return json(502, { error: 'provider_error', code: error.code }, cors);
  }
  return json(500, { error: 'internal_error' }, cors);
}

interface WebRouteDeps extends CorsConfig {
  stripe: StripeClient | null;
  /** Llama a una función de la base de datos con la sesión del usuario. */
  rpcAsUser: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  hasSession: boolean;
}

function parseBody(raw: unknown): Record<string, unknown> | null {
  return typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : null;
}

/** Cabecera común: OPTIONS, método, sesión y configuración. */
async function prepare(
  request: Request,
  deps: WebRouteDeps,
): Promise<{ response: Response } | { body: Record<string, unknown>; cors: Record<string, string> }> {
  const cors = corsHeaders(deps);
  if (request.method === 'OPTIONS') {
    return { response: new Response(null, { status: 204, headers: cors }) };
  }
  if (request.method !== 'POST') {
    return { response: json(405, { error: 'method_not_allowed' }, cors) };
  }
  if (!deps.hasSession) {
    return { response: json(401, { error: 'unauthorized' }, cors) };
  }
  if (deps.stripe === null || normalizeAppUrl(deps.appUrl) === undefined) {
    return { response: json(500, { error: 'not_configured' }, cors) };
  }
  const body = parseBody(await request.json().catch(() => null));
  if (body === null) {
    return { response: json(400, { error: 'invalid_body' }, cors) };
  }
  return { body, cors };
}

function validTenant(body: Record<string, unknown>): string | null {
  const value = body['tenantId'];
  return typeof value === 'string' && UUID.test(value) ? value : null;
}

interface CheckoutContext {
  provider_price_id: string;
  plan: string;
  subscription_id: string | null;
  subscription_status: string;
  customer_id: string | null;
}

function isCheckoutContext(value: unknown): value is CheckoutContext {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as CheckoutContext).provider_price_id === 'string'
  );
}

/**
 * Cobrar o cambiar de plan (PR 5.15). La base de datos comprueba dueño, flag,
 * precio y plazas ANTES de hablar con el proveedor. Con una suscripción en
 * marcha se cambia su precio; si no, se abre el pago. El plan del negocio solo
 * cambia cuando llega el aviso (webhook), nunca por lo que diga la web.
 */
export async function handleCheckout(request: Request, deps: WebRouteDeps): Promise<Response> {
  const prepared = await prepare(request, deps);
  if ('response' in prepared) {
    return prepared.response;
  }
  const { body, cors } = prepared;
  const tenantId = validTenant(body);
  const priceId = body['priceId'];
  if (tenantId === null || typeof priceId !== 'string' || !UUID.test(priceId)) {
    return json(400, { error: 'invalid_body' }, cors);
  }
  const stripe = deps.stripe as StripeClient;
  const appUrl = normalizeAppUrl(deps.appUrl) as string;

  try {
    const context = await deps.rpcAsUser('billing_checkout_context', {
      p_tenant_id: tenantId,
      p_price_id: priceId,
    });
    if (!isCheckoutContext(context)) {
      return json(500, { error: 'internal_error' }, cors);
    }
    const ongoing =
      context.subscription_id !== null &&
      (context.subscription_status === 'active' || context.subscription_status === 'past_due');
    if (ongoing) {
      await changeSubscriptionPrice(
        stripe,
        context.subscription_id as string,
        context.provider_price_id,
      );
      return json(200, { mode: 'updated' }, cors);
    }
    const session = await createCheckoutSession(stripe, {
      priceId: context.provider_price_id,
      tenantId,
      customerId: context.customer_id,
      successUrl: `${appUrl}/coach/billing?billing=success`,
      cancelUrl: `${appUrl}/coach/billing?billing=cancel`,
    });
    return json(200, { mode: 'checkout', url: session.url }, cors);
  } catch (error) {
    return failure(error, cors);
  }
}

function customerIdOf(value: unknown): string | null {
  return typeof value === 'object' &&
    value !== null &&
    typeof (value as { customer_id?: unknown }).customer_id === 'string'
    ? (value as { customer_id: string }).customer_id
    : null;
}

/** "Gestionar mi suscripción": el portal del proveedor (PR 5.16). */
export async function handlePortal(request: Request, deps: WebRouteDeps): Promise<Response> {
  const prepared = await prepare(request, deps);
  if ('response' in prepared) {
    return prepared.response;
  }
  const { body, cors } = prepared;
  const tenantId = validTenant(body);
  if (tenantId === null) {
    return json(400, { error: 'invalid_body' }, cors);
  }
  try {
    const customerId = customerIdOf(
      await deps.rpcAsUser('billing_customer_context', { p_tenant_id: tenantId }),
    );
    if (customerId === null) {
      return json(500, { error: 'internal_error' }, cors);
    }
    const session = await createPortalSession(
      deps.stripe as StripeClient,
      customerId,
      `${normalizeAppUrl(deps.appUrl) as string}/coach/billing`,
    );
    return json(200, { url: session.url }, cors);
  } catch (error) {
    return failure(error, cors);
  }
}

/** Las últimas facturas (PR 5.16): lo mínimo para enseñarlas, sin datos de pago. */
export async function handleInvoices(request: Request, deps: WebRouteDeps): Promise<Response> {
  const prepared = await prepare(request, deps);
  if ('response' in prepared) {
    return prepared.response;
  }
  const { body, cors } = prepared;
  const tenantId = validTenant(body);
  if (tenantId === null) {
    return json(400, { error: 'invalid_body' }, cors);
  }
  try {
    const customerId = customerIdOf(
      await deps.rpcAsUser('billing_customer_context', { p_tenant_id: tenantId }),
    );
    if (customerId === null) {
      return json(500, { error: 'internal_error' }, cors);
    }
    const invoices: InvoiceSummary[] = await listInvoices(deps.stripe as StripeClient, customerId);
    return json(200, { invoices }, cors);
  } catch (error) {
    return failure(error, cors);
  }
}
