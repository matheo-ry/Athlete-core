import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useWithdrawHealthConsentFor } from '@/core/tenancy';
import type { HealthConsentChange, Membership } from '@/core/tenancy';
import { Button, closeOnEscape, useInlineDialogFocus } from '@/core/ui';

const FAILURE_KEYS: Record<Exclude<HealthConsentChange, 'ok'>, string> = {
  not_granted: 'app.spaces.healthConsent.notGranted',
  offline: 'core.errors.offline',
  error: 'core.errors.unexpected',
};

/**
 * "Retirar permiso de salud" de cada coach que ya no es el suyo (RGPD art. 7.3): el
 * cliente dado de baja sigue pudiendo retirar el permiso que dio. Pide confirmación y
 * explica qué se borra.
 */
export function FormerCoachConsents({ memberships }: { memberships: readonly Membership[] }) {
  const { t } = useTranslation();
  const former = memberships.filter(
    (membership) => membership.role === 'client' && membership.status === 'archived',
  );
  if (former.length === 0) {
    return null;
  }
  return (
    <section aria-label={t('app.spaces.healthConsent.listLabel')} className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {former.map((space) => (
          <FormerCoachItem key={space.tenantId} space={space} />
        ))}
      </ul>
    </section>
  );
}

function FormerCoachItem({ space }: { space: Membership }) {
  const { t } = useTranslation();
  const withdraw = useWithdrawHealthConsentFor();
  const nameId = useId();
  const [isAsking, setIsAsking] = useState(false);
  // 'withdrawn': se retiró ahora; 'none': nunca había dado el permiso. En ambos, ya no hay nada que retirar.
  const [outcome, setOutcome] = useState<'withdrawn' | 'none' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { trigger, safe } = useInlineDialogFocus(isAsking);

  const confirm = () => {
    setError(null);
    void withdraw.mutateAsync(space.tenantId).then((result) => {
      setIsAsking(false);
      if (result === 'ok') {
        setOutcome('withdrawn');
      } else if (result === 'not_granted') {
        setOutcome('none');
      } else {
        setError(t(FAILURE_KEYS[result]));
      }
    });
  };

  return (
    <li className="border-border flex flex-col gap-2 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={nameId} className="font-medium">
          {space.tenantName}
        </span>
        {isAsking || outcome !== null ? null : (
          <button
            ref={trigger}
            type="button"
            aria-describedby={nameId}
            onClick={() => setIsAsking(true)}
            className="focus-ring text-muted hover:text-danger min-h-11 rounded-full px-1 text-sm font-semibold transition-colors"
          >
            {t('app.spaces.healthConsent.button')}
          </button>
        )}
      </div>
      {isAsking ? (
        <div
          role="alertdialog"
          aria-label={t('app.spaces.healthConsent.button')}
          onKeyDown={closeOnEscape(() => setIsAsking(false), withdraw.isPending)}
          className="border-danger/40 bg-danger-soft flex flex-col gap-3 rounded-2xl border p-4"
        >
          <p className="text-sm">
            {t('app.spaces.healthConsent.confirm', { name: space.tenantName })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={confirm} disabled={withdraw.isPending}>
              {withdraw.isPending
                ? t('app.spaces.healthConsent.withdrawing')
                : t('app.spaces.healthConsent.confirmYes')}
            </Button>
            <Button ref={safe} variant="ghost" onClick={() => setIsAsking(false)}>
              {t('app.spaces.healthConsent.cancel')}
            </Button>
          </div>
        </div>
      ) : null}
      {outcome !== null ? (
        <p role="status" className="text-sm">
          {t(
            outcome === 'withdrawn'
              ? 'app.spaces.healthConsent.done'
              : 'app.spaces.healthConsent.notGranted',
            { name: space.tenantName },
          )}
        </p>
      ) : null}
      {error !== null ? (
        <p role="alert" className="text-danger text-sm font-medium">
          {error}
        </p>
      ) : null}
    </li>
  );
}
