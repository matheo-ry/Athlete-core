import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { feeFormSchema, parseAmountToCents, useCreateClientFee } from '@/core/billing';
import type { ClientFeeResult } from '@/core/billing';
import { Button, Input } from '@/core/ui';

export const FEE_RESULT_KEYS: Record<Exclude<ClientFeeResult, 'ok'>, string> = {
  not_allowed: 'app.clientFees.errors.notAllowed',
  disabled: 'app.clientFees.errors.disabled',
  invalid: 'app.clientFees.errors.invalid',
  offline: 'core.errors.offline',
  error: 'core.errors.unexpected',
};

/** Crear una cuota mensual: nombre e importe en euros (D-fase6-11: solo cuota mensual). */
export function ClientFeeForm() {
  const { t } = useTranslation();
  const create = useCreateClientFee();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const cents = parseAmountToCents(amount);
    const parsed = feeFormSchema.safeParse({ name, amountCents: cents, currency: 'EUR' });
    if (!parsed.success) {
      setFieldError(t('app.clientFees.form.invalid'));
      return;
    }
    setFieldError(null);
    create.mutate(parsed.data, {
      onSuccess: (result) => {
        if (result === 'ok') {
          setName('');
          setAmount('');
        } else {
          setMessage(t(FEE_RESULT_KEYS[result]));
        }
      },
      onError: () => setMessage(t('core.errors.unexpected')),
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Input
          label={t('app.clientFees.form.name')}
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
        />
        <Input
          label={t('app.clientFees.form.amount')}
          hint={t('app.clientFees.form.amountHint')}
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </div>
      {fieldError !== null ? (
        <p role="alert" className="text-danger text-sm">
          {fieldError}
        </p>
      ) : null}
      {message !== null ? (
        <p role="alert" className="text-danger text-sm">
          {message}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={create.isPending}>
          {t('app.clientFees.form.submit')}
        </Button>
      </div>
    </form>
  );
}
