import { describe, expect, it } from 'vitest';

import { annualSavingCents, formatMoney, moneySchema } from './money';

// Intl separa el número del símbolo con un espacio duro (U+00A0) en español.
const normalizeSpaces = (text: string): string => text.replace(/\s/gu, ' ');

describe('formatMoney (D-fase5-4)', () => {
  it('sin decimales si son ,00', () => {
    expect(normalizeSpaces(formatMoney({ amountCents: 2900, currency: 'EUR' }, 'es'))).toBe('29 €');
    expect(formatMoney({ amountCents: 2900, currency: 'USD' }, 'en')).toBe('$29');
  });

  it('con dos decimales si los hay', () => {
    expect(normalizeSpaces(formatMoney({ amountCents: 2950, currency: 'EUR' }, 'es'))).toBe(
      '29,50 €',
    );
    expect(formatMoney({ amountCents: 2905, currency: 'GBP' }, 'en')).toBe('£29.05');
  });

  it('cero y céntimos sueltos', () => {
    expect(formatMoney({ amountCents: 0, currency: 'USD' }, 'en')).toBe('$0');
    expect(formatMoney({ amountCents: 5, currency: 'USD' }, 'en')).toBe('$0.05');
  });
});

describe('moneySchema', () => {
  it('acepta céntimos enteros y una moneda en mayúsculas', () => {
    expect(moneySchema.parse({ amountCents: 2900, currency: 'EUR' })).toEqual({
      amountCents: 2900,
      currency: 'EUR',
    });
    expect(moneySchema.safeParse({ amountCents: 0, currency: 'USD' }).success).toBe(true);
  });

  it('rechaza decimales, negativos y monedas mal escritas', () => {
    expect(moneySchema.safeParse({ amountCents: 29.5, currency: 'EUR' }).success).toBe(false);
    expect(moneySchema.safeParse({ amountCents: -1, currency: 'EUR' }).success).toBe(false);
    expect(moneySchema.safeParse({ amountCents: 2900, currency: 'eur' }).success).toBe(false);
    expect(moneySchema.safeParse({ amountCents: 2900, currency: 'EURO' }).success).toBe(false);
    expect(moneySchema.safeParse({ amountCents: '2900', currency: 'EUR' }).success).toBe(false);
  });
});

describe('annualSavingCents', () => {
  it('doce meses menos el anual, en enteros', () => {
    expect(
      annualSavingCents(
        { amountCents: 2900, currency: 'EUR' },
        { amountCents: 29000, currency: 'EUR' },
      ),
    ).toEqual({ amountCents: 5800, currency: 'EUR' });
  });

  it('nunca negativo si el anual sale más caro', () => {
    expect(
      annualSavingCents(
        { amountCents: 1000, currency: 'EUR' },
        { amountCents: 13000, currency: 'EUR' },
      ),
    ).toEqual({ amountCents: 0, currency: 'EUR' });
  });

  it('falla si las monedas no coinciden', () => {
    expect(() =>
      annualSavingCents(
        { amountCents: 2900, currency: 'EUR' },
        { amountCents: 29000, currency: 'USD' },
      ),
    ).toThrow();
  });
});
