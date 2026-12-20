import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import {
  formatMoney,
  useBlockUnpaid,
  useClientFees,
  useSaveBlockUnpaid,
  useSetClientFeeActive,
} from '@/core/billing';
import { useFeature } from '@/core/flags';
import { useLanguage } from '@/core/i18n';
import { isNativeApp } from '@/core/native';
import { useTenancy } from '@/core/tenancy';
import { Button, Card, Checkbox, ErrorState, PageHeader, Pill, Spinner } from '@/core/ui';

import { ClientFeeForm, FEE_RESULT_KEYS } from './ClientFeeForm';
import { ClientFeeStatusList } from './ClientFeeStatusList';

function FeeList() {
  const { t } = useTranslation();
  const language = useLanguage();
  const fees = useClientFees(true);
  const setActive = useSetClientFeeActive();
  const [message, setMessage] = useState<string | null>(null);

  if (fees.isPending) {
    return <Spinner />;
  }
  if (fees.isError) {
    return <ErrorState onRetry={() => void fees.refetch()} />;
  }
  if (fees.data.length === 0) {
    return <p className="text-muted text-sm">{t('app.clientFees.fees.empty')}</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {message !== null ? (
        <p role="alert" className="text-danger text-sm">
          {message}
        </p>
      ) : null}
      <ul className="flex flex-col gap-1" data-testid="fee-list">
        {fees.data.map((fee) => (
          <li key={fee.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="font-semibold">{fee.name}</span>{' '}
              <span className="text-muted">
                {t('app.clientFees.fees.perMonth', {
                  amount: formatMoney(
                    { amountCents: fee.amountCents, currency: fee.currency },
                    language,
                  ),
                })}
              </span>
            </span>
            {fee.isActive ? null : <Pill>{t('app.clientFees.fees.inactive')}</Pill>}
            <Button
              variant="ghost"
              disabled={setActive.isPending}
              onClick={() => {
                setMessage(null);
                setActive.mutate(
                  { feeId: fee.id, isActive: !fee.isActive },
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
              {fee.isActive
                ? t('app.clientFees.fees.deactivate')
                : t('app.clientFees.fees.activate')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BlockSwitch() {
  const { t } = useTranslation();
  const block = useBlockUnpaid(true);
  const save = useSaveBlockUnpaid();
  const [message, setMessage] = useState<string | null>(null);

  if (block.isPending) {
    return <Spinner />;
  }
  if (block.isError) {
    return <ErrorState onRetry={() => void block.refetch()} />;
  }
  return (
    <div className="flex flex-col gap-2">
      <Checkbox
        label={t('app.clientFees.block.label')}
        checked={block.data}
        disabled={save.isPending}
        onChange={(event) => {
          setMessage(null);
          save.mutate(event.target.checked, {
            onSuccess: (result) => {
              if (result !== 'ok') {
                setMessage(t(FEE_RESULT_KEYS[result]));
              }
            },
            onError: () => setMessage(t('core.errors.unexpected')),
          });
        }}
      />
      <p className="text-muted text-sm">{t('app.clientFees.block.hint')}</p>
      {message !== null ? (
        <p role="alert" className="text-danger text-sm">
          {message}
        </p>
      ) : null}
    </div>
  );
}

/**
 * "Cuotas de clientes" (PR 6.9, D-fase6-11 y 12): las cuotas mensuales, qué cuota
 * tiene cada cliente y cómo va su pago, y el interruptor de bloquear al que no
 * paga. Solo el dueño, solo en la web (D-fase6-3: la app del móvil no enseña
 * importes) y con el flag `client_payments`. Conectar la cuenta y cobrar llegan
 * con el 6.14: los botones salen desactivados.
 */
export function ClientFeesPage() {
  const { t } = useTranslation();
  const { role } = useTenancy();
  const enabled = useFeature('client_payments');

  if (isNativeApp() || !enabled || role !== 'owner') {
    return <Navigate to="/coach/settings" replace />;
  }

  return (
    <section className="flex max-w-3xl flex-col gap-5">
      <PageHeader title={t('app.clientFees.title')} description={t('app.clientFees.description')} />
      <Card className="flex flex-col gap-3" data-testid="client-fees-connect">
        <h2 className="text-lg font-semibold">{t('app.clientFees.connect.title')}</h2>
        <p className="text-muted text-sm">{t('app.clientFees.connect.description')}</p>
        <div>
          <Button disabled>{t('app.clientFees.connect.button')}</Button>
        </div>
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t('app.clientFees.fees.title')}</h2>
        <FeeList />
        <ClientFeeForm />
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t('app.clientFees.clients.title')}</h2>
        <ClientFeeStatusList />
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t('app.clientFees.block.title')}</h2>
        <BlockSwitch />
      </Card>
    </section>
  );
}
