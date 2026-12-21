import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { seatUsage, useBillingOverview } from '@/core/billing';
import type { BillingOverview } from '@/core/billing';
import { formatDate } from '@/core/lib';
import { isNativeApp } from '@/core/native';
import { useActiveTenantStatus, useTenancy } from '@/core/tenancy';
import type { TenantStatus } from '@/core/tenancy';
import { Card, ErrorState, PageHeader, Spinner } from '@/core/ui';

import { BillingManage } from './BillingManage';
import { BillingPlans } from './BillingPlans';
import { planLabel } from './plan-label';
import { ReferralSection } from './ReferralSection';

/**
 * Ajustes del coach → "Plan y facturación" (PR 5.9): plan, plazas, estado y fin
 * del periodo (get_billing_overview, esquema del 5.3). En la web, además, los
 * planes y precios y "Cambiar de plan". En la app del móvil, solo el plan y
 * las plazas, sin precios ni enlaces de pago (D-fase5-5). Solo el dueño.
 */
export function BillingPage() {
  const { t } = useTranslation();
  const { role } = useTenancy();
  const status = useActiveTenantStatus();
  const overview = useBillingOverview();
  const [params] = useSearchParams();
  const returned = params.get('billing');
  // El aviso del proveedor tarda unos segundos: se vuelve a pedir el resumen entonces.
  const refetch = overview.refetch;
  const refetchTimer = useRef<number | null>(null);
  const onPlanUpdated = () => {
    if (refetchTimer.current !== null) {
      window.clearTimeout(refetchTimer.current);
    }
    refetchTimer.current = window.setTimeout(() => void refetch(), 4000);
  };
  // Al salir de la pantalla, el aviso pendiente se cancela: si no, volvería a pedir el
  // resumen en una pantalla que ya no existe (y, en los tests, en otro test).
  useEffect(
    () => () => {
      if (refetchTimer.current !== null) {
        window.clearTimeout(refetchTimer.current);
      }
    },
    [],
  );

  return (
    <section className="flex max-w-3xl flex-col gap-5">
      <PageHeader title={t('app.billing.title')} description={t('app.billing.description')} />
      {returned === 'success' ? (
        <p role="status" className="bg-accent-soft rounded-xl px-3 py-2.5 text-sm">
          {t('app.billing.returnSuccess')}
        </p>
      ) : null}
      {returned === 'cancel' ? (
        <p role="status" className="text-muted text-sm">
          {t('app.billing.returnCancel')}
        </p>
      ) : null}
      {/* Solo el dueño: el staff no ve nada de pagos (D-fase5-8). */}
      {role === 'owner' ? <TenantStatusNotice status={status} /> : null}
      {role !== 'owner' ? <p className="text-muted">{t('app.billing.ownerOnly')}</p> : null}
      {role === 'owner' && overview.isPending ? <Spinner /> : null}
      {role === 'owner' && overview.isError ? (
        <ErrorState onRetry={() => void overview.refetch()} />
      ) : null}
      {overview.data !== undefined ? (
        <BillingContent overview={overview.data} onPlanUpdated={onPlanUpdated} />
      ) : null}
      {/* Embajadores (PR 6.7): el dueño y con el flag `coach_referrals`; sin importes en el móvil. */}
      {role === 'owner' ? <ReferralSection /> : null}
    </section>
  );
}

/** Pago pendiente, suspendido o cancelado: el aviso de arriba (D-fase5-8). */
function TenantStatusNotice({ status }: { status: TenantStatus | null }) {
  const { t } = useTranslation();
  if (status === null || status === 'active') {
    return null;
  }
  return (
    <p
      role="alert"
      className="bg-danger-soft text-danger rounded-xl px-3 py-2.5 text-sm font-medium"
      data-testid="tenant-status-notice"
    >
      {t(`app.billing.notice.${status}`)}
    </p>
  );
}

function BillingContent({
  overview,
  onPlanUpdated,
}: {
  overview: BillingOverview;
  onPlanUpdated: () => void;
}) {
  const { t, i18n } = useTranslation();
  const usage = seatUsage({ active: overview.seats.used, max: overview.seats.max });
  const share = usage.max === null || usage.max === 0 ? 1 : Math.min(1, usage.used / usage.max);
  const native = isNativeApp();

  return (
    <>
      <Card className="flex flex-col gap-4" data-testid="billing-summary">
        <div className="flex flex-col gap-1">
          <span className="eyebrow">{t('app.billing.currentPlan')}</span>
          <span className="text-2xl font-semibold">{planLabel(t, overview.plan)}</span>
          <span className="text-muted text-sm">
            {t(`app.billing.status.${overview.status}`)}
            {overview.current_period_end !== null
              ? ` · ${t(
                  overview.cancel_at_period_end ? 'app.billing.endsOn' : 'app.billing.renewsOn',
                  { date: formatDate(overview.current_period_end, i18n.language) },
                )}`
              : null}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <p className="numeric font-medium">
            {usage.max === null
              ? t('app.billing.seatsUnlimited', { count: usage.used })
              : t('app.billing.seats', { used: usage.used, max: usage.max, count: usage.max })}
          </p>
          {usage.max !== null ? (
            <div aria-hidden="true" className="bg-foreground/10 h-2 overflow-hidden rounded-full">
              <div
                className={
                  usage.isFull ? 'bg-danger h-full rounded-full' : 'bg-primary h-full rounded-full'
                }
                style={{ width: `${String(share * 100)}%` }}
              />
            </div>
          ) : null}
          {usage.isOverLimit ? (
            <p role="status" className="text-danger text-sm">
              {t('app.billing.overLimit', { count: usage.excess })}
            </p>
          ) : null}
        </div>
      </Card>
      {native ? (
        <p className="text-muted text-sm" data-testid="billing-managed-on-web">
          {t('app.billing.managedOnWeb')}
        </p>
      ) : (
        <>
          <BillingPlans
            prices={overview.prices}
            currentPlan={overview.plan}
            currentInterval={overview.billing_interval}
            seatsUsed={overview.seats.used}
            onPlanUpdated={onPlanUpdated}
          />
          {overview.status !== 'none' ? <BillingManage /> : null}
        </>
      )}
    </>
  );
}
