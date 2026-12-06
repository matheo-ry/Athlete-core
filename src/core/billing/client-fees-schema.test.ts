import { describe, expect, it } from 'vitest';

import {
  clientFeeFailure,
  feeFormSchema,
  needsAttention,
  parseAmountToCents,
  parseClientFees,
  parseClientSubscriptions,
} from './client-fees-schema';

describe('parseAmountToCents', () => {
  it.each([
    ['40', 4000],
    ['39,50', 3950],
    ['39.5', 3950],
    [' 0,99 ', 99],
  ])('"%s" son %i céntimos', (text, cents) => {
    expect(parseAmountToCents(text)).toBe(cents);
  });

  it.each(['', 'gratis', '-5', '1,234', '12.345', '1e3', '9999999'])('rechaza "%s"', (text) => {
    expect(parseAmountToCents(text)).toBeNull();
  });
});

describe('feeFormSchema', () => {
  it('el nombre llega a 60 caracteres, como el check de la base de datos', () => {
    expect(
      feeFormSchema.safeParse({ name: 'a'.repeat(60), amountCents: 100, currency: 'EUR' }).success,
    ).toBe(true);
    expect(
      feeFormSchema.safeParse({ name: 'a'.repeat(61), amountCents: 100, currency: 'EUR' }).success,
    ).toBe(false);
  });

  it('pide nombre e importe mayor que 0', () => {
    expect(feeFormSchema.safeParse({ name: ' ', amountCents: 100, currency: 'EUR' }).success).toBe(
      false,
    );
    expect(feeFormSchema.safeParse({ name: 'Duo', amountCents: 0, currency: 'EUR' }).success).toBe(
      false,
    );
    expect(
      feeFormSchema.safeParse({ name: 'Duo', amountCents: 3950, currency: 'EUR' }).success,
    ).toBe(true);
  });
});

describe('parseClientFees y parseClientSubscriptions', () => {
  it('convierten las filas de la base de datos', () => {
    expect(
      parseClientFees([
        { id: 'a', name: 'Mensual', amount_cents: 4000, currency: 'EUR', is_active: true },
      ]),
    ).toEqual([{ id: 'a', name: 'Mensual', amountCents: 4000, currency: 'EUR', isActive: true }]);
    expect(parseClientSubscriptions([{ client_id: 'c', fee_id: null, status: 'unpaid' }])).toEqual([
      { clientId: 'c', feeId: null, status: 'unpaid' },
    ]);
  });

  it('fallan con un estado que no existe', () => {
    expect(() =>
      parseClientSubscriptions([{ client_id: 'c', fee_id: null, status: 'canceled' }]),
    ).toThrow();
  });
});

describe('clientFeeFailure y needsAttention', () => {
  it('traduce los errores de la base de datos', () => {
    expect(clientFeeFailure(undefined, 'client_payments_disabled')).toBe('disabled');
    expect(clientFeeFailure('42501', 'new row violates row-level security policy')).toBe(
      'disabled',
    );
    expect(clientFeeFailure(undefined, 'not_allowed')).toBe('not_allowed');
    expect(clientFeeFailure(undefined, 'fee_not_found')).toBe('invalid');
    expect(clientFeeFailure('XX000', 'otra cosa')).toBe('error');
  });

  it('solo avisa de atrasados y sin pagar', () => {
    expect(needsAttention('past_due')).toBe(true);
    expect(needsAttention('unpaid')).toBe(true);
    expect(needsAttention('active')).toBe(false);
    expect(needsAttention('none')).toBe(false);
  });
});
