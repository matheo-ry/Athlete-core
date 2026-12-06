import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatMoney, useInvoices, useOpenBillingPortal } from '@/core/billing';
import type { PortalFailure } from '@/core/billing';
import { useFeature } from '@/core/flags';
import { formatDate, logger } from '@/core/lib';
import { Button, Card, ErrorState, Spinner } from '@/core/ui';

const FAILURE_KEYS: Record<PortalFailure, string> = {
  not_allowed: 'app.billing.manage.errors.notAllowed',
  checkout_disabled: 'app.billing.manage.errors.disabled',
  no_customer: 'app.billing.manage.errors.noCustomer',
  offline: 'core.errors.offline',
  error: 'core.errors.unexpected',
};

/**
 * "Gestionar mi suscripción" (el portal del proveedor) y las facturas (PR 5.16).
 * Solo en la web (D-fase5-5: nunca en la app del móvil) y con el flag
 * billing_checkout encendido. Solo con una suscripción: sin ella no hay cliente
 * en el proveedor. El portal no deja cambiar de plan: eso se hace aquí (D-fase5-10).
 */
export function BillingManage() {
  const { t, i18n } = useTranslation();
  const enabled = useFeature('billing_checkout');
  const portal = useOpenBillingPortal();
  const invoices = useInvoices(enabled);
  const [failure, setFailure] = useState<string | null>(null);

  if (!enabled) {
    return null;
  }

  const open = () => {
    setFailure(null);
    portal
      .mutateAsync()
      .then((result) => {
        if (result.status === 'ok') {
          window.location.assign(result.url);
        } else {
          setFailure(t(FAILURE_KEYS[result.reason]));
        }
      })
      .catch((error: unknown) => {
        logger.error('Billing: could not open the portal', {
          message: error instanceof Error ? error.message : 'unknown',
        });
        setFailure(t('core.errors.unexpected'));
      });
  };

  return (
    <Card className="flex flex-col gap-4" data-testid="billing-manage">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('app.billing.manage.title')}</h2>
        <p className="text-muted text-sm">{t('app.billing.manage.description')}</p>
      </div>
      <div>
        <Button onClick={open} disabled={portal.isPending}>
          {t('app.billing.manage.open')}
        </Button>
      </div>
      {failure !== null ? (
        <p role="alert" className="text-danger text-sm font-medium">
          {failure}
        </p>
      ) : null}

      <h3 className="font-semibold">{t('app.billing.manage.invoices')}</h3>
      {invoices.isPending ? <Spinner /> : null}
      {invoices.isError ? <ErrorState onRetry={() => void invoices.refetch()} /> : null}
      {invoices.isSuccess && invoices.data.length === 0 ? (
        <p className="text-muted text-sm">{t('app.billing.manage.noInvoices')}</p>
      ) : null}
      {invoices.isSuccess && invoices.data.length > 0 ? (
        <ul className="flex flex-col" data-testid="invoice-list">
          {invoices.data.map((invoice) => (
            <li
              key={invoice.id}
              className="border-border flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-b-0"
            >
              <span className="flex flex-col">
                <span className="font-medium">{invoice.number ?? invoice.id}</span>
                <span className="text-muted text-sm">
                  {formatDate(new Date(invoice.created * 1000), i18n.language)} ·{' '}
                  {t(`app.billing.manage.invoiceStatus.${invoice.status}`, {
                    defaultValue: invoice.status,
                  })}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="numeric">
                  {formatMoney(
                    { amountCents: Math.max(0, invoice.totalCents), currency: invoice.currency },
                    i18n.language,
                  )}
                </span>
                {invoice.hostedUrl !== null ? (
                  <a
                    href={invoice.hostedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="focus-ring inline-flex min-h-11 items-center font-semibold underline"
                  >
                    {t('app.billing.manage.viewInvoice')}
                  </a>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
