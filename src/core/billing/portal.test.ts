import { describe, expect, it } from 'vitest';

import { parseInvoices, parsePortalFailure, parsePortalResponse } from './portal';

describe('parsePortalResponse (PR 5.16)', () => {
  it('acepta una dirección del portal de Stripe', () => {
    expect(parsePortalResponse({ url: 'https://billing.stripe.com/p/session/x' })).toEqual({
      status: 'ok',
      url: 'https://billing.stripe.com/p/session/x',
    });
  });

  it('una dirección que no es de Stripe o una respuesta rara, error', () => {
    for (const bad of [{ url: 'https://malo.test/portal' }, { url: 3 }, {}, null]) {
      expect(parsePortalResponse(bad)).toEqual({ status: 'error', reason: 'error' });
    }
  });
});

describe('parsePortalFailure', () => {
  it('reconoce los motivos de la función; lo demás, error', () => {
    expect(parsePortalFailure({ error: 'no_customer' })).toBe('no_customer');
    expect(parsePortalFailure({ error: 'raro' })).toBe('error');
    expect(parsePortalFailure(undefined)).toBe('error');
  });
});

describe('parseInvoices', () => {
  const invoice = {
    id: 'in_1',
    number: 'ATH-0001',
    created: 1_800_000_000,
    totalCents: 2299,
    currency: 'EUR',
    status: 'paid',
    hostedUrl: 'https://invoice.stripe.com/i/acct/x',
  };

  it('lee las facturas', () => {
    expect(parseInvoices({ invoices: [invoice] })).toEqual([invoice]);
  });

  it('un enlace que no es del proveedor no se enseña', () => {
    const [parsed] = parseInvoices({
      invoices: [{ ...invoice, hostedUrl: 'https://malo.test/x' }],
    });
    expect(parsed?.hostedUrl).toBeNull();
  });

  it('una respuesta que no encaja lanza', () => {
    expect(() => parseInvoices({ invoices: [{ id: 'x' }] })).toThrow();
  });
});
