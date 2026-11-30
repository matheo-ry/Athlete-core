import { useTranslation } from 'react-i18next';

import { formatMoney } from '@/core/billing';
import type { PlanPrice } from '@/core/billing';
import { useFeature } from '@/core/flags';
import { Button, Card, Pill } from '@/core/ui';

import { planOffers } from './billing-plans';
import { planLabel } from './plan-label';

interface BillingPlansProps {
  prices: readonly PlanPrice[];
  currentPlan: string;
}

/**
 * Los planes y precios activos, mensual y anual con lo que se ahorra (PR 5.9).
 * Solo en la web (D-fase5-5). "Cambiar de plan" depende del flag
 * billing_checkout (D-fase5-6): sin proveedor de pagos (5.15) todavía no hace
 * nada, así que sale desactivado con "Muy pronto" (D-5.9-2).
 */
export function BillingPlans({ prices, currentPlan }: BillingPlansProps) {
  const { t, i18n } = useTranslation();
  // Lo lee ya para que el 5.15 solo tenga que darle el comportamiento.
  const checkoutEnabled = useFeature('billing_checkout');
  const offers = planOffers(prices);
  const money = (value: Parameters<typeof formatMoney>[0]) => formatMoney(value, i18n.language);

  if (offers.length === 0) {
    return null;
  }

  return (
    <Card className="flex flex-col gap-4" data-testid="billing-plans">
      <h2 className="text-lg font-semibold">{t('app.billing.plansTitle')}</h2>
      <ul className="flex flex-col gap-3">
        {offers.map((offer) => (
          <li
            key={offer.plan}
            className="border-border flex flex-col gap-1 rounded-2xl border p-3"
            data-testid={`plan-${offer.plan}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{planLabel(t, offer.plan)}</span>
              {offer.plan === currentPlan ? (
                <Pill tone="primary">{t('app.billing.yourPlan')}</Pill>
              ) : null}
            </div>
            <span className="text-muted text-sm">
              {offer.maxClients === null
                ? t('app.billing.planUnlimited')
                : t('app.billing.planClients', { count: offer.maxClients })}
            </span>
            {offer.monthly !== null ? (
              <span className="numeric">
                {t('app.billing.perMonth', { price: money(offer.monthly) })}
              </span>
            ) : null}
            {offer.annual !== null ? (
              <span className="numeric">
                {t('app.billing.perYear', { price: money(offer.annual) })}
                {offer.annualSaving !== null && offer.annualSaving.amountCents > 0
                  ? ` · ${t('app.billing.annualSaving', { amount: money(offer.annualSaving) })}`
                  : null}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {offers.some((offer) => offer.taxExclusive) ? (
        <p className="text-muted text-xs">{t('app.billing.taxExclusive')}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled aria-describedby="change-plan-soon">
          {t('app.billing.changePlan')}
        </Button>
        <span id="change-plan-soon" className="text-muted text-sm">
          {checkoutEnabled ? t('app.billing.checkoutPending') : t('app.billing.comingSoon')}
        </span>
      </div>
    </Card>
  );
}
