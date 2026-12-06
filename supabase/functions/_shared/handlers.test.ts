import { describe, expect, it } from 'vitest';

import {
  handleCheckout,
  handleInvoices,
  handlePortal,
  handleWebhook,
  normalizeAppUrl,
} from './handlers.ts';
import type { WebhookDeps } from './handlers.ts';
import { DbError } from './postgrest.ts';
import type { FetchFn } from './stripe-api.ts';
import type { BillingEventArgs } from './stripe-events.ts';
import { signStripePayload } from './stripe-signature.ts';

// Todo inventado.
const SECRET = 'whsec_inventado_para_tests';
const NOW = 1_800_000_000;
const TENANT = '11111111-1111-4111-8111-111111111111';
const PRICE = '22222222-2222-4222-8222-222222222222';

const EVENT = {
  id: 'evt_1',
  type: 'customer.subscription.updated',
  created: NOW,
  data: {
    object: {
      id: 'sub_1',
      customer: 'cus_1',
      status: 'active',
      cancel_at_period_end: false,
      metadata: { tenant_id: TENANT },
      items: { data: [{ id: 'si_1', price: { id: 'price_1' } }] },
    },
  },
};

async function webhookRequest(
  body: string,
  options: { secret?: string; timestamp?: number; method?: string; signed?: boolean } = {},
): Promise<Request> {
  const timestamp = options.timestamp ?? NOW;
  const headers: Record<string, string> = {};
  if (options.signed !== false) {
    headers['stripe-signature'] =
      `t=${String(timestamp)},v1=${await signStripePayload(body, timestamp, options.secret ?? SECRET)}`;
  }
  return new Request('https://x.test/billing-webhook', {
    method: options.method ?? 'POST',
    headers,
    ...(options.method === 'GET' ? {} : { body }),
  });
}

function webhookDeps(overrides: Partial<WebhookDeps> = {}) {
  const applied: BillingEventArgs[] = [];
  const logs: string[] = [];
  const deps: WebhookDeps = {
    webhookSecret: SECRET,
    nowSeconds: () => NOW,
    applyEvent: (args) => {
      applied.push(args);
      return Promise.resolve('applied');
    },
    log: (message, data) => logs.push(`${message} ${JSON.stringify(data)}`),
    ...overrides,
  };
  return { deps, applied, logs };
}

describe('handleWebhook (PR 5.15)', () => {
  it('un aviso bien firmado se aplica una vez y se contesta 200', async () => {
    const { deps, applied } = webhookDeps();
    const response = await handleWebhook(await webhookRequest(JSON.stringify(EVENT)), deps);

    expect(response.status).toBe(200);
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({ eventId: 'evt_1', tenantId: TENANT, status: 'active' });
  });

  it('sin firma, con firma de otro secreto o con el cuerpo cambiado: 400 y no se aplica nada', async () => {
    const { deps, applied } = webhookDeps();
    const body = JSON.stringify(EVENT);
    const bad = [
      await webhookRequest(body, { signed: false }),
      await webhookRequest(body, { secret: 'whsec_otro' }),
      new Request('https://x.test/billing-webhook', {
        method: 'POST',
        headers: { 'stripe-signature': (await webhookRequest(body)).headers.get('stripe-signature') ?? '' },
        body: `${body} `,
      }),
    ];
    for (const request of bad) {
      expect((await handleWebhook(request, deps)).status).toBe(400);
    }
    expect(applied).toHaveLength(0);
  });

  it('un aviso viejo repetido (más de 5 minutos) se rechaza', async () => {
    const { deps, applied } = webhookDeps();
    const response = await handleWebhook(
      await webhookRequest(JSON.stringify(EVENT), { timestamp: NOW - 400 }),
      deps,
    );
    expect(response.status).toBe(400);
    expect(applied).toHaveLength(0);
  });

  it('falla cerrado: sin secreto configurado, 500 y no se aplica nada', async () => {
    const { deps, applied } = webhookDeps({ webhookSecret: undefined });
    const response = await handleWebhook(await webhookRequest(JSON.stringify(EVENT)), deps);
    expect(response.status).toBe(500);
    expect(applied).toHaveLength(0);
  });

  it('solo acepta POST', async () => {
    const { deps } = webhookDeps();
    const response = await handleWebhook(await webhookRequest('', { method: 'GET', signed: false }), deps);
    expect(response.status).toBe(405);
  });

  it('un aviso que no es de suscripción se contesta 200 y se ignora', async () => {
    const { deps, applied } = webhookDeps();
    const body = JSON.stringify({ ...EVENT, type: 'invoice.paid' });
    const response = await handleWebhook(await webhookRequest(body), deps);
    expect(response.status).toBe(200);
    expect(applied).toHaveLength(0);
  });

  it('los resultados finales de la base de datos (duplicado, atrasado…) se contestan 200', async () => {
    for (const result of ['duplicate', 'stale', 'ignored', 'other_subscription', 'tenant_not_found', 'tenant_mismatch']) {
      const { deps } = webhookDeps({ applyEvent: () => Promise.resolve(result) });
      const response = await handleWebhook(await webhookRequest(JSON.stringify(EVENT)), deps);
      expect(response.status).toBe(200);
    }
  });

  it('con un cuerpo con caracteres no UTF-8 la firma sigue valiendo (bytes exactos)', async () => {
    const bytes = new Uint8Array([...new TextEncoder().encode('{"id":"evt_x","n":"'), 0xff, 0x22, 0x7d]);
    const header = `t=${String(NOW)},v1=${await signStripePayload(bytes, NOW, SECRET)}`;
    const { deps } = webhookDeps();
    const response = await handleWebhook(
      new Request('https://x.test/billing-webhook', {
        method: 'POST',
        headers: { 'stripe-signature': header },
        body: bytes,
      }),
      deps,
    );
    // Firma buena: no es invalid_signature (con `request.text()` lo sería) y el aviso, que no es de suscripción, se ignora.
    expect(response.status).toBe(200);
  });

  it('un precio sin enlazar (unknown_price) se contesta 422: el proveedor reintenta', async () => {
    const { deps } = webhookDeps({ applyEvent: () => Promise.resolve('unknown_price') });
    const response = await handleWebhook(await webhookRequest(JSON.stringify(EVENT)), deps);
    expect(response.status).toBe(422);
  });

  it('un fallo de la base de datos se contesta 500 (reintento) y el registro no lleva el cuerpo', async () => {
    const { deps, logs } = webhookDeps({
      applyEvent: () => Promise.reject(new DbError(500, 'db_error')),
    });
    const response = await handleWebhook(await webhookRequest(JSON.stringify(EVENT)), deps);
    expect(response.status).toBe(500);
    const all = logs.join('\n');
    expect(all).not.toContain('cus_1');
    expect(all).not.toContain(SECRET);
  });
});

// ---------------------------------------------------------------------
// Cobrar y cambiar de plan
// ---------------------------------------------------------------------

function checkoutRequest(body: unknown, method = 'POST'): Request {
  return new Request('https://x.test/billing-checkout', {
    method,
    headers: { 'content-type': 'application/json' },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  });
}

function checkoutDeps(rpc: (name: string, args: Record<string, unknown>) => Promise<unknown>) {
  const calls: { url: string; body: string | undefined }[] = [];
  const fetchFn: FetchFn = (url, init) => {
    calls.push({ url, body: typeof init?.body === 'string' ? init.body : undefined });
    const json = url.includes('/checkout/sessions')
      ? { url: 'https://checkout.stripe.com/c/pay/cs_test_1' }
      : url.includes('/subscriptions/') && init?.method === 'GET'
        ? { items: { data: [{ id: 'si_1' }] } }
        : {};
    return Promise.resolve(new Response(JSON.stringify(json), { status: 200 }));
  };
  return {
    calls,
    deps: {
      appUrl: 'https://app.test',
      hasSession: true,
      stripe: { secretKey: 'sk_test_inventada', fetchFn },
      rpcAsUser: rpc,
    },
  };
}

const NEW_CONTEXT = {
  provider_price_id: 'price_pro_month',
  plan: 'pro',
  subscription_id: null,
  subscription_status: 'none',
  customer_id: null,
};

describe('handleCheckout (PR 5.15)', () => {
  it('sin suscripción, abre el pago con las direcciones de vuelta de la web', async () => {
    const { deps, calls } = checkoutDeps(() => Promise.resolve(NEW_CONTEXT));

    const response = await handleCheckout(checkoutRequest({ tenantId: TENANT, priceId: PRICE }), deps);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      mode: 'checkout',
      url: 'https://checkout.stripe.com/c/pay/cs_test_1',
    });
    const body = decodeURIComponent(calls[0]?.body ?? '');
    expect(body).toContain('success_url=https://app.test/coach/billing?billing=success');
    expect(body).toContain(`client_reference_id=${TENANT}`);
  });

  it('con una suscripción en marcha, le cambia el precio en vez de abrir otro pago', async () => {
    const { deps, calls } = checkoutDeps(() =>
      Promise.resolve({ ...NEW_CONTEXT, subscription_id: 'sub_1', subscription_status: 'active' }),
    );

    const response = await handleCheckout(checkoutRequest({ tenantId: TENANT, priceId: PRICE }), deps);

    expect(await response.json()).toEqual({ mode: 'updated' });
    expect(calls.some((call) => call.url.includes('/checkout/sessions'))).toBe(false);
    expect(calls.some((call) => call.url.endsWith('/subscriptions/sub_1'))).toBe(true);
  });

  it('pasa a la base de datos solo el negocio y el precio, con la sesión del usuario', async () => {
    const seen: { name: string; args: Record<string, unknown> }[] = [];
    const { deps } = checkoutDeps((name, args) => {
      seen.push({ name, args });
      return Promise.resolve(NEW_CONTEXT);
    });
    await handleCheckout(checkoutRequest({ tenantId: TENANT, priceId: PRICE, extra: 'x' }), deps);
    expect(seen).toEqual([
      { name: 'billing_checkout_context', args: { p_tenant_id: TENANT, p_price_id: PRICE } },
    ]);
  });

  it('lo que la base de datos rechaza (no es el dueño, plazas, flag…) llega como error y no se llama al proveedor', async () => {
    const cases: [string, number][] = [
      ['not_allowed', 403],
      ['checkout_disabled', 403],
      ['not_enough_seats', 409],
      ['already_on_plan', 409],
      ['price_not_found', 404],
      ['price_not_linked', 409],
      ['currency_not_supported', 409],
      ['tenant_suspended', 409],
    ];
    for (const [code, status] of cases) {
      const { deps, calls } = checkoutDeps(() => Promise.reject(new DbError(400, code)));
      const response = await handleCheckout(checkoutRequest({ tenantId: TENANT, priceId: PRICE }), deps);
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error: code });
      expect(calls).toHaveLength(0);
    }
  });

  it('sin sesión, 401; sin configuración, 500; método o cuerpo malos, 405 y 400', async () => {
    const { deps } = checkoutDeps(() => Promise.resolve(NEW_CONTEXT));
    const body = { tenantId: TENANT, priceId: PRICE };
    expect((await handleCheckout(checkoutRequest(body), { ...deps, hasSession: false })).status).toBe(401);
    expect((await handleCheckout(checkoutRequest(body), { ...deps, stripe: null })).status).toBe(500);
    expect((await handleCheckout(checkoutRequest(body), { ...deps, appUrl: undefined })).status).toBe(500);
    expect((await handleCheckout(checkoutRequest(body, 'GET'), deps)).status).toBe(405);
    expect((await handleCheckout(checkoutRequest({ tenantId: 'x', priceId: PRICE }), deps)).status).toBe(400);
    expect((await handleCheckout(checkoutRequest({ tenantId: TENANT }), deps)).status).toBe(400);
  });

  it('APP_URL con barra final no duplica la barra ni en el origen CORS ni en las vueltas', async () => {
    const { deps, calls } = checkoutDeps(() => Promise.resolve(NEW_CONTEXT));
    const withSlash = { ...deps, appUrl: 'https://app.test//' };
    await handleCheckout(checkoutRequest({ tenantId: TENANT, priceId: PRICE }), withSlash);
    const body = decodeURIComponent(calls[0]?.body ?? '');
    expect(body).toContain('success_url=https://app.test/coach/billing?billing=success');
    expect(body).not.toContain('app.test//');
    const options = await handleCheckout(checkoutRequest({}, 'OPTIONS'), withSlash);
    expect(options.headers.get('access-control-allow-origin')).toBe('https://app.test');
    expect(normalizeAppUrl('  ')).toBeUndefined();
  });

  it('solo la web configurada puede llamar desde un navegador (CORS)', async () => {
    const { deps } = checkoutDeps(() => Promise.resolve(NEW_CONTEXT));
    const response = await handleCheckout(checkoutRequest({}, 'OPTIONS'), deps);
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe('https://app.test');
  });
});

// ---------------------------------------------------------------------
// Portal y facturas (PR 5.16)
// ---------------------------------------------------------------------

function portalDeps(rpc: (name: string, args: Record<string, unknown>) => Promise<unknown>) {
  const calls: string[] = [];
  const fetchFn: FetchFn = (url) => {
    calls.push(url);
    const json = url.includes('/billing_portal/sessions')
      ? { url: 'https://billing.stripe.com/p/session/x' }
      : { data: [{ id: 'in_1', created: 1, total: 2299, currency: 'eur', status: 'paid' }] };
    return Promise.resolve(new Response(JSON.stringify(json), { status: 200 }));
  };
  return {
    calls,
    deps: {
      appUrl: 'https://app.test',
      hasSession: true,
      stripe: { secretKey: 'sk_test_inventada', fetchFn },
      rpcAsUser: rpc,
    },
  };
}

describe('handlePortal y handleInvoices (PR 5.16)', () => {
  it('el portal se abre con el cliente que dice la base de datos, no uno que mande la web', async () => {
    const seen: Record<string, unknown>[] = [];
    const { deps, calls } = portalDeps((_name, args) => {
      seen.push(args);
      return Promise.resolve({ customer_id: 'cus_1' });
    });

    const response = await handlePortal(checkoutRequest({ tenantId: TENANT, customerId: 'cus_otro' }), deps);

    expect(await response.json()).toEqual({ url: 'https://billing.stripe.com/p/session/x' });
    expect(seen).toEqual([{ p_tenant_id: TENANT }]);
    expect(calls).toEqual(['https://api.stripe.com/v1/billing_portal/sessions']);
  });

  it('las facturas salen del cliente del negocio y sin nada más', async () => {
    const { deps, calls } = portalDeps(() => Promise.resolve({ customer_id: 'cus_1' }));

    const response = await handleInvoices(checkoutRequest({ tenantId: TENANT }), deps);

    expect(response.status).toBe(200);
    expect(calls[0]).toContain('customer=cus_1');
    const body = (await response.json()) as { invoices: { id: string }[] };
    expect(body.invoices.map((invoice) => invoice.id)).toEqual(['in_1']);
  });

  it('si la base de datos lo rechaza (no es el dueño, sin cliente, flag apagado), no se llama al proveedor', async () => {
    const cases: [string, number][] = [
      ['not_allowed', 403],
      ['checkout_disabled', 403],
      ['no_customer', 409],
    ];
    for (const [code, status] of cases) {
      for (const handler of [handlePortal, handleInvoices]) {
        const { deps, calls } = portalDeps(() => Promise.reject(new DbError(400, code)));
        const response = await handler(checkoutRequest({ tenantId: TENANT }), deps);
        expect(response.status).toBe(status);
        expect(calls).toHaveLength(0);
      }
    }
  });

  it('sin sesión, 401; con un negocio que no es uuid, 400', async () => {
    const { deps } = portalDeps(() => Promise.resolve({ customer_id: 'cus_1' }));
    for (const handler of [handlePortal, handleInvoices]) {
      expect((await handler(checkoutRequest({ tenantId: TENANT }), { ...deps, hasSession: false })).status).toBe(401);
      expect((await handler(checkoutRequest({ tenantId: 'x' }), deps)).status).toBe(400);
    }
  });
});
