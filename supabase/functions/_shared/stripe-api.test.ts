import { describe, expect, it } from 'vitest';

import {
  StripeError,
  changeSubscriptionPrice,
  createCheckoutSession,
  createPortalSession,
  encodeForm,
  listInvoices,
} from './stripe-api.ts';
import type { FetchFn } from './stripe-api.ts';

// Todo inventado: la clave no es de ninguna cuenta.
const KEY = 'sk_test_inventada';

interface Call {
  url: string;
  method: string | undefined;
  headers: Record<string, string>;
  body: string | undefined;
}

/** Un `fetch` falso: apunta cada llamada y devuelve las respuestas en orden. */
function fakeFetch(responses: { status?: number; json: unknown }[]) {
  const calls: Call[] = [];
  const fetchFn: FetchFn = (input, init) => {
    calls.push({
      url: input,
      method: init?.method,
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === 'string' ? init.body : undefined,
    });
    const next = responses[calls.length - 1] ?? { status: 500, json: {} };
    return Promise.resolve(
      new Response(JSON.stringify(next.json), { status: next.status ?? 200 }),
    );
  };
  return { calls, client: { secretKey: KEY, fetchFn } };
}

describe('encodeForm', () => {
  it('usa la notación de corchetes de Stripe', () => {
    expect(
      decodeURIComponent(
        encodeForm({
          mode: 'subscription',
          line_items: [{ price: 'p1', quantity: 1 }],
          subscription_data: { metadata: { tenant_id: 't' } },
          skip: undefined,
          flag: true,
        }),
      ),
    ).toBe(
      'mode=subscription&line_items[0][price]=p1&line_items[0][quantity]=1&subscription_data[metadata][tenant_id]=t&flag=true',
    );
  });

  it('codifica lo que lo necesita', () => {
    expect(encodeForm({ url: 'https://x.test/a?b=c&d' })).toBe('url=https%3A%2F%2Fx.test%2Fa%3Fb%3Dc%26d');
  });
});

describe('createCheckoutSession (PR 5.15)', () => {
  const input = {
    priceId: 'price_pro_month',
    tenantId: '11111111-1111-4111-8111-111111111111',
    customerId: null,
    successUrl: 'https://app.test/coach/billing?billing=success',
    cancelUrl: 'https://app.test/coach/billing?billing=cancel',
  };

  it('pide una suscripción con IVA automático, número de IVA y el negocio en los metadatos', async () => {
    const { calls, client } = fakeFetch([{ json: { url: 'https://checkout.stripe.com/c/pay/cs_test_1' } }]);

    const session = await createCheckoutSession(client, input);

    expect(session.url).toBe('https://checkout.stripe.com/c/pay/cs_test_1');
    const [call] = calls;
    expect(call?.url).toBe('https://api.stripe.com/v1/checkout/sessions');
    expect(call?.method).toBe('POST');
    expect(call?.headers['Authorization']).toBe(`Bearer ${KEY}`);
    const body = decodeURIComponent(call?.body ?? '');
    expect(body).toContain('mode=subscription');
    expect(body).toContain('line_items[0][price]=price_pro_month');
    expect(body).toContain(`subscription_data[metadata][tenant_id]=${input.tenantId}`);
    expect(body).toContain('automatic_tax[enabled]=true');
    expect(body).toContain('tax_id_collection[enabled]=true');
    expect(body).not.toContain('customer=');
  });

  it('con un cliente ya existente lo reutiliza', async () => {
    const { calls, client } = fakeFetch([{ json: { url: 'https://checkout.stripe.com/x' } }]);
    await createCheckoutSession(client, { ...input, customerId: 'cus_1' });
    const body = decodeURIComponent(calls[0]?.body ?? '');
    expect(body).toContain('customer=cus_1');
    expect(body).toContain('customer_update[address]=auto');
  });

  it('un error del proveedor sale como StripeError, sin su cuerpo', async () => {
    const { client } = fakeFetch([{ status: 402, json: { error: { code: 'card_declined', message: 'secreto' } } }]);
    await expect(createCheckoutSession(client, input)).rejects.toMatchObject({
      status: 402,
      code: 'card_declined',
    });
    await expect(createCheckoutSession(client, input)).rejects.toBeInstanceOf(StripeError);
  });

  it('rechaza una respuesta sin dirección de pago https', async () => {
    const { client } = fakeFetch([{ json: { url: 'http://raro.test' } }]);
    await expect(createCheckoutSession(client, input)).rejects.toMatchObject({ code: 'no_checkout_url' });
  });
});

describe('changeSubscriptionPrice (PR 5.15)', () => {
  it('lee el elemento de la suscripción y le cambia el precio con prorrateo', async () => {
    const { calls, client } = fakeFetch([
      { json: { items: { data: [{ id: 'si_1' }] } } },
      { json: {} },
    ]);

    await changeSubscriptionPrice(client, 'sub_1', 'price_starter_year');

    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.url).toBe('https://api.stripe.com/v1/subscriptions/sub_1');
    const body = decodeURIComponent(calls[1]?.body ?? '');
    expect(body).toContain('items[0][id]=si_1');
    expect(body).toContain('items[0][price]=price_starter_year');
    expect(body).toContain('proration_behavior=create_prorations');
  });

  it('sin elementos en la suscripción, falla antes de cambiar nada', async () => {
    const { calls, client } = fakeFetch([{ json: { items: { data: [] } } }]);
    await expect(changeSubscriptionPrice(client, 'sub_1', 'p')).rejects.toMatchObject({
      code: 'no_subscription_item',
    });
    expect(calls).toHaveLength(1);
  });
});

describe('createPortalSession y listInvoices (PR 5.16)', () => {
  it('abre el portal del cliente con la dirección de vuelta', async () => {
    const { calls, client } = fakeFetch([{ json: { url: 'https://billing.stripe.com/p/session/x' } }]);

    const session = await createPortalSession(client, 'cus_1', 'https://app.test/coach/billing');

    expect(session.url).toBe('https://billing.stripe.com/p/session/x');
    expect(calls[0]?.url).toBe('https://api.stripe.com/v1/billing_portal/sessions');
    const body = decodeURIComponent(calls[0]?.body ?? '');
    expect(body).toContain('customer=cus_1');
    expect(body).toContain('return_url=https://app.test/coach/billing');
  });

  it('rechaza un portal sin dirección https', async () => {
    const { client } = fakeFetch([{ json: { url: 'http://raro.test' } }]);
    await expect(createPortalSession(client, 'cus_1', 'https://app.test')).rejects.toMatchObject({
      code: 'no_portal_url',
    });
  });

  it('lista las facturas del cliente con solo lo que se enseña', async () => {
    const { calls, client } = fakeFetch([
      {
        json: {
          data: [
            {
              id: 'in_1',
              number: 'ATH-0001',
              created: 1_800_000_000,
              total: 2299,
              currency: 'eur',
              status: 'paid',
              hosted_invoice_url: 'https://invoice.stripe.com/i/x',
              customer_email: 'no-debe-salir@example.test',
              payment_intent: { card: '4242' },
            },
            { id: 'in_roto' },
            { id: 'in_borrador', created: 2, total: 5, currency: 'eur', status: 'draft' },
            { id: 'in_2', created: 1, total: 100, currency: 'eur', status: 'open', hosted_invoice_url: 'http://x' },
          ],
        },
      },
    ]);

    const invoices = await listInvoices(client, 'cus_1');

    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.url).toBe('https://api.stripe.com/v1/invoices?customer=cus_1&limit=24');
    expect(invoices).toEqual([
      {
        id: 'in_1',
        number: 'ATH-0001',
        created: 1_800_000_000,
        totalCents: 2299,
        currency: 'EUR',
        status: 'paid',
        hostedUrl: 'https://invoice.stripe.com/i/x',
      },
      { id: 'in_2', number: null, created: 1, totalCents: 100, currency: 'EUR', status: 'open', hostedUrl: null },
    ]);
    expect(JSON.stringify(invoices)).not.toContain('no-debe-salir');
  });
});
