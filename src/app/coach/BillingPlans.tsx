import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatMoney, useStartCheckout } from '@/core/billing';
import type { BillingInterval, CheckoutFailure, Money, PlanPrice } from '@/core/billing';
import { useFeature } from '@/core/flags';
import { logger } from '@/core/lib';
import { Button, Card, Pill } from '@/core/ui';

import { planOffers } from './billing-plans';
import type { PlanOffer } from './billing-plans';
import { planLabel } from './plan-label';

interface BillingPlansProps {
  prices: readonly PlanPrice[];
  currentPlan: string;
  currentInterval: BillingInterval | null;
  /** Clientes que ocupan plaza hoy: un plan con menos plazas no se ofrece (D-fase5-10). */
  seatsUsed: number;
  /** Se llama cuando el plan ya cambió en el proveedor (para volver a pedir el resumen). */
  onPlanUpdated: () => void;
}

const INTERVALS: readonly BillingInterval[] = ['month', 'year'];

/**
 * Los planes y precios activos, mensual y anual con lo que se ahorra (PR 5.9), y
 * cómo contratarlos (PR 5.15). Solo en la web (D-fase5-5). Con el flag
 * billing_checkout apagado (D-fase5-6) sale "Cambiar de plan" desactivado con
 * "Muy pronto". Encendido, cada plan tiene sus botones: abren el pago del
 * proveedor, o cambian la suscripción que ya hay. El plan solo cambia cuando
 * llega el aviso del proveedor, nunca por lo que haga esta pantalla.
 */
export function BillingPlans({
  prices,
  currentPlan,
  currentInterval,
  seatsUsed,
  onPlanUpdated,
}: BillingPlansProps) {
  const { t, i18n } = useTranslation();
  const checkoutEnabled = useFeature('billing_checkout');
  const checkout = useStartCheckout();
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const offers = planOffers(prices);
  const money = (value: Money) => formatMoney(value, i18n.language);

  if (offers.length === 0) {
    return null;
  }

  const choose = (priceId: string) => {
    setMessage(null);
    checkout
      .mutateAsync(priceId)
      .then((result) => {
        if (result.status === 'checkout') {
          window.location.assign(result.url);
        } else if (result.status === 'updated') {
          setMessage({ text: t('app.billing.planUpdated'), isError: false });
          onPlanUpdated();
        } else {
          setMessage({ text: t(failureKey(result.reason)), isError: true });
        }
      })
      .catch((error: unknown) => {
        logger.error('Billing: could not start checkout', {
          message: error instanceof Error ? error.message : 'unknown',
        });
        setMessage({ text: t('core.errors.unexpected'), isError: true });
      });
  };

  const canChoose = (offer: PlanOffer, interval: BillingInterval): boolean => {
    const tooSmall = offer.maxClients !== null && seatsUsed > offer.maxClients;
    const isCurrent = offer.plan === currentPlan && interval === currentInterval;
    return !tooSmall && !isCurrent && !checkout.isPending;
  };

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
            {checkoutEnabled ? (
              <div className="flex flex-wrap gap-2 pt-2">
                {INTERVALS.map((interval) => {
                  const priceId = offer.priceIds[interval];
                  if (priceId === null) {
                    return null;
                  }
                  return (
                    <Button
                      key={interval}
                      variant="secondary"
                      disabled={!canChoose(offer, interval)}
                      onClick={() => choose(priceId)}
                    >
                      {t(`app.billing.choose.${interval}`, { plan: planLabel(t, offer.plan) })}
                    </Button>
                  );
                })}
                {offer.maxClients !== null && seatsUsed > offer.maxClients ? (
                  <span className="text-muted self-center text-sm">
                    {t('app.billing.notEnoughSeats', { count: seatsUsed })}
                  </span>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {offers.some((offer) => offer.taxExclusive) ? (
        <p className="text-muted text-xs">{t('app.billing.taxExclusive')}</p>
      ) : null}
      {checkoutEnabled ? null : (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled aria-describedby="change-plan-soon">
            {t('app.billing.changePlan')}
          </Button>
          <span id="change-plan-soon" className="text-muted text-sm">
            {t('app.billing.comingSoon')}
          </span>
        </div>
      )}
      {message !== null ? (
        <p
          role={message.isError ? 'alert' : 'status'}
          className={message.isError ? 'text-danger text-sm font-medium' : 'text-sm'}
        >
          {message.text}
        </p>
      ) : null}
    </Card>
  );
}

const FAILURE_KEYS: Record<CheckoutFailure, string> = {
  not_allowed: 'app.billing.errors.notAllowed',
  checkout_disabled: 'app.billing.errors.disabled',
  not_enough_seats: 'app.billing.errors.notEnoughSeats',
  already_on_plan: 'app.billing.errors.alreadyOnPlan',
  price_not_found: 'app.billing.errors.priceNotFound',
  price_not_linked: 'app.billing.errors.priceNotLinked',
  currency_not_supported: 'app.billing.errors.currencyNotSupported',
  tenant_suspended: 'app.billing.errors.tenantSuspended',
  offline: 'core.errors.offline',
  error: 'core.errors.unexpected',
};

function failureKey(reason: CheckoutFailure): string {
  return FAILURE_KEYS[reason];
}
