import { describe, expect, it } from 'vitest';

import { isSafeProviderUrl, parseCheckoutFailure, parseCheckoutResponse } from './checkout';

describe('isSafeProviderUrl (PR 5.15)', () => {
  it('solo https hacia stripe.com', () => {
    expect(isSafeProviderUrl('https://checkout.stripe.com/c/pay/cs_test_1')).toBe(true);
    expect(isSafeProviderUrl('https://billing.stripe.com/p/session/x')).toBe(true);
    for (const bad of [
      'http://checkout.stripe.com/x',
      'https://stripe.com.malo.test/x',
      'https://malo.test/stripe.com',
      'https://evilstripe.com/x',
      'javascript:alert(1)',
      'no es una dirección',
      '',
    ]) {
      expect(isSafeProviderUrl(bad)).toBe(false);
    }
  });
});

describe('parseCheckoutResponse', () => {
  it('lee las dos respuestas válidas', () => {
    expect(
      parseCheckoutResponse({ mode: 'checkout', url: 'https://checkout.stripe.com/x' }),
    ).toEqual({
      status: 'checkout',
      url: 'https://checkout.stripe.com/x',
    });
    expect(parseCheckoutResponse({ mode: 'updated' })).toEqual({ status: 'updated' });
  });

  it('una dirección que no es de Stripe, o una respuesta rara, es un error', () => {
    for (const bad of [
      { mode: 'checkout', url: 'https://malo.test/pagar' },
      { mode: 'checkout' },
      { mode: 'otro' },
      null,
      'texto',
    ]) {
      expect(parseCheckoutResponse(bad)).toEqual({ status: 'error', reason: 'error' });
    }
  });
});

describe('parseCheckoutFailure', () => {
  it('reconoce los motivos de la función; lo demás, error', () => {
    expect(parseCheckoutFailure({ error: 'not_enough_seats' })).toBe('not_enough_seats');
    expect(parseCheckoutFailure({ error: 'currency_not_supported' })).toBe(
      'currency_not_supported',
    );
    expect(parseCheckoutFailure({ error: 'tenant_suspended' })).toBe('tenant_suspended');
    expect(parseCheckoutFailure({ error: 'raro' })).toBe('error');
    expect(parseCheckoutFailure(null)).toBe('error');
  });
});
