import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  formatMoney,
  needsAttention,
  useAssignClientFee,
  useClientFees,
  useClientSubscriptions,
} from '@/core/billing';
import type { ClientFee, ClientPaymentStatus } from '@/core/billing';
import { useLanguage } from '@/core/i18n';
import { useTenantMembers } from '@/core/tenancy';
import { EmptyState, ErrorState, Pill, Spinner, fieldClassName } from '@/core/ui';

import { FEE_RESULT_KEYS } from './ClientFeeForm';

const NO_FEE = '';

function StatusPill({ status }: { status: ClientPaymentStatus }) {
  const { t } = useTranslation();
  const tone = status === 'unpaid' ? 'danger' : status === 'past_due' ? 'accent' : 'neutral';
  return (
    <Pill tone={status === 'active' ? 'primary' : tone}>
      {t(`app.clientFees.status.${status}`)}
    </Pill>
  );
}

function feeLabel(fee: ClientFee, language: string): string {
  return `${fee.name} · ${formatMoney({ amountCents: fee.amountCents, currency: fee.currency }, language)}`;
}

/**
 * Cada cliente activo con su cuota y cómo va el pago, y un selector para ponerla
 * o quitarla (solo el dueño, `assign_client_fee`). El estado lo cambia el proveedor
 * (6.14): aquí solo se lee.
 */
export function ClientFeeStatusList() {
  const { t } = useTranslation();
  const language = useLanguage();
  const members = useTenantMembers();
  const fees = useClientFees(true);
  const subscriptions = useClientSubscriptions(true);
  const assign = useAssignClientFee();
  const [message, setMessage] = useState<string | null>(null);

  if (members.isPending || fees.isPending || subscriptions.isPending) {
    return <Spinner />;
  }
  if (members.isError || fees.isError || subscriptions.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void members.refetch();
          void fees.refetch();
          void subscriptions.refetch();
        }}
      />
    );
  }

  const clients = members.data.filter((m) => m.role === 'client' && m.status === 'active');
  if (clients.length === 0) {
    return (
      <EmptyState
        title={t('app.clientFees.clients.emptyTitle')}
        description={t('app.clientFees.clients.emptyDescription')}
      />
    );
  }
  const byClient = new Map(subscriptions.data.map((s) => [s.clientId, s]));
  const options = fees.data.filter((fee) => fee.isActive);

  return (
    <div className="flex flex-col gap-2">
      {message !== null ? (
        <p role="alert" className="text-danger text-sm">
          {message}
        </p>
      ) : null}
      <ul className="flex flex-col gap-1" data-testid="client-fee-list">
        {clients.map((client) => {
          const subscription = byClient.get(client.userId);
          const current = subscription?.feeId ?? NO_FEE;
          const status = subscription?.feeId == null ? null : subscription.status;
          const selectId = `fee-${client.userId}`;
          // Una cuota ya desactivada se sigue viendo en quien la tiene.
          const currentFee = fees.data.find((fee) => fee.id === current);
          return (
            <li
              key={client.userId}
              className="flex flex-wrap items-center gap-3 rounded-2xl px-3 py-2"
              data-testid={`client-fee-${client.displayName}`}
            >
              <span className="min-w-0 flex-1 truncate font-semibold">{client.displayName}</span>
              {status !== null ? <StatusPill status={status} /> : null}
              {status !== null && needsAttention(status) ? (
                <span className="sr-only">{t('app.clientFees.needsAttention')}</span>
              ) : null}
              <label htmlFor={selectId} className="sr-only">
                {t('app.clientFees.clients.feeFor', { name: client.displayName })}
              </label>
              <select
                id={selectId}
                className={fieldClassName(false, 'w-auto min-w-44')}
                value={current}
                disabled={assign.isPending}
                onChange={(event) => {
                  setMessage(null);
                  assign.mutate(
                    { clientId: client.userId, feeId: event.target.value || null },
                    {
                      onSuccess: (result) => {
                        if (result !== 'ok') {
                          setMessage(t(FEE_RESULT_KEYS[result]));
                        }
                      },
                      onError: () => setMessage(t('core.errors.unexpected')),
                    },
                  );
                }}
              >
                <option value={NO_FEE}>{t('app.clientFees.clients.noFee')}</option>
                {currentFee !== undefined && !currentFee.isActive ? (
                  <option value={currentFee.id}>{feeLabel(currentFee, language)}</option>
                ) : null}
                {options.map((fee) => (
                  <option key={fee.id} value={fee.id}>
                    {feeLabel(fee, language)}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
