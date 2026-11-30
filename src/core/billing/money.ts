import { z } from 'zod';

// Dinero siempre en céntimos enteros más su moneda ISO 4217 (D-fase5-4). Las cuentas se
// hacen en enteros; el único paso a decimales es al formatear para mostrarlo.

export const currencyCodeSchema = z
  .string()
  .regex(/^[A-Z]{3}$/, 'Expected an ISO 4217 code in upper case, like EUR');

export const amountCentsSchema = z.number().int().nonnegative();

export const moneySchema = z.object({
  amountCents: amountCentsSchema,
  currency: currencyCodeSchema,
});

export type Money = z.infer<typeof moneySchema>;

export type CurrencyCode = Money['currency'];

const CENTS_PER_UNIT = 100;

/**
 * Importe listo para mostrar en el idioma del usuario. Sin decimales si son ,00
 * ("29 €"), con dos si no ("29,50 €").
 */
export function formatMoney(money: Money, locale: string): string {
  const fractionDigits = money.amountCents % CENTS_PER_UNIT === 0 ? 0 : 2;
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return formatter.format(money.amountCents / CENTS_PER_UNIT);
}

const MONTHS_PER_YEAR = 12;

/**
 * Lo que se ahorra al año pagando el plan anual en vez de doce meses. Nunca negativo:
 * si el anual sale más caro, el ahorro es 0. Las dos tarifas deben ir en la misma moneda.
 */
export function annualSavingCents(monthly: Money, annual: Money): Money {
  if (monthly.currency !== annual.currency) {
    throw new Error('annualSavingCents: monthly and annual prices use different currencies');
  }
  const saving = monthly.amountCents * MONTHS_PER_YEAR - annual.amountCents;
  return { amountCents: Math.max(0, saving), currency: monthly.currency };
}
