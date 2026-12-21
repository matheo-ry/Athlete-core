import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { failureMessageKey } from '@/core/auth';
import { useTenancyContext } from '@/core/tenancy';
import { Button, PasswordInput, buttonClassName, closeOnEscape } from '@/core/ui';

import { useDeleteAccount } from './useDeleteAccount';
import type { DeleteAccountOutcome } from './useDeleteAccount';

function messageKey(outcome: Exclude<DeleteAccountOutcome, 'ok'>): string {
  if (outcome === 'owner_has_active_clients') {
    return 'app.account.delete.errors.activeClients';
  }
  if (outcome === 'owner_has_active_subscription') {
    return 'app.account.delete.errors.activeSubscription';
  }
  if (outcome === 'wrong_password') {
    return 'app.account.delete.errors.wrongPassword';
  }
  return outcome === 'error' ? 'core.errors.unexpected' : failureMessageKey(outcome);
}

/**
 * "Borrar mi cuenta" (D-fase4-9). Explica qué se borra y pide la contraseña.
 * Si es dueño con clientes activos, lo dice y enlaza a Clientes.
 */
export function DeleteAccountSection() {
  const { t } = useTranslation();
  const { memberships } = useTenancyContext();
  const isOwner = memberships.some((space) => space.role === 'owner' && space.status === 'active');
  const remove = useDeleteAccount();
  const [isAsking, setIsAsking] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<DeleteAccountOutcome | 'password_required' | null>(null);
  const dialog = useRef<HTMLFormElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // Tras cancelar, el foco vuelve al botón que abrió el diálogo.
  const returnFocus = useRef(false);

  // Al abrir, el foco va a la contraseña: lo primero que hay que hacer.
  useEffect(() => {
    if (isAsking) {
      dialog.current?.querySelector('input')?.focus();
    } else if (returnFocus.current) {
      returnFocus.current = false;
      trigger.current?.focus();
    }
  }, [isAsking]);

  const close = () => {
    returnFocus.current = true;
    setIsAsking(false);
    setPassword('');
    setError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password === '') {
      setError('password_required');
      return;
    }
    setError(null);
    void remove.mutateAsync(password).then((outcome) => {
      if (outcome !== 'ok') {
        setError(outcome);
      }
    });
  };

  const errorText =
    error === null || error === 'ok'
      ? null
      : error === 'password_required'
        ? t('app.account.delete.passwordRequired')
        : t(messageKey(error));

  return (
    <div className="flex flex-col items-start gap-2">
      <h3 className="font-semibold">{t('app.account.delete.title')}</h3>
      {isAsking ? null : (
        <button
          ref={trigger}
          type="button"
          onClick={() => setIsAsking(true)}
          className="focus-ring text-muted hover:text-danger min-h-11 rounded-full px-1 text-sm font-semibold transition-colors"
        >
          {t('app.account.delete.button')}
        </button>
      )}
      {isAsking ? (
        <form
          ref={dialog}
          role="alertdialog"
          aria-label={t('app.account.delete.title')}
          onSubmit={handleSubmit}
          onKeyDown={(event) => closeOnEscape(close, remove.isPending)(event)}
          noValidate
          className="border-danger/40 bg-danger-soft flex w-full flex-col gap-3 rounded-2xl border p-4"
        >
          <p className="text-sm">{t('app.account.delete.explanation')}</p>
          <ul className="list-disc pl-5 text-sm">
            <li>{t('app.account.delete.whatClient')}</li>
            {isOwner ? <li>{t('app.account.delete.whatOwner')}</li> : null}
            <li>{t('app.account.delete.whatAccount')}</li>
          </ul>
          <p className="text-sm font-semibold">{t('app.account.delete.noUndo')}</p>
          <PasswordInput
            label={t('app.account.delete.passwordLabel')}
            name="current-password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {errorText !== null ? (
            <div role="alert" className="flex flex-col gap-1">
              <p className="text-danger text-sm font-medium">{errorText}</p>
              {error === 'owner_has_active_clients' ? (
                <Link to="/coach/clients" className={buttonClassName('secondary', 'w-fit')}>
                  {t('app.account.delete.goToClients')}
                </Link>
              ) : null}
              {error === 'owner_has_active_subscription' ? (
                <Link to="/coach/billing" className={buttonClassName('secondary', 'w-fit')}>
                  {t('app.account.delete.goToBilling')}
                </Link>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" disabled={remove.isPending}>
              {remove.isPending
                ? t('app.account.delete.deleting')
                : t('app.account.delete.confirm')}
            </Button>
            <Button variant="ghost" onClick={close} disabled={remove.isPending}>
              {t('app.account.delete.cancel')}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
