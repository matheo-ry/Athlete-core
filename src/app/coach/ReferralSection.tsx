import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { formatMoney } from '@/core/billing';
import { useFeature } from '@/core/flags';
import { formatDate } from '@/core/lib';
import { copyText, isNativeApp } from '@/core/native';
import {
  formatInviteCode,
  isInviteCodeFormat,
  normalizeInviteCode,
  useClaimReferral,
  useReferralOverview,
} from '@/core/tenancy';
import type { ReferralOverview } from '@/core/tenancy';
import { Button, Card, ErrorState, Input, Spinner } from '@/core/ui';

/**
 * "Invita a otro coach" en Plan y facturación (PR 6.7, solo el dueño, D-fase6-10): su
 * código, cuántos negocios entraron (nunca quiénes), su saldo y "Código de otro coach".
 * Solo con el flag `coach_referrals`. Los importes solo se enseñan en la web: la app
 * del móvil no enseña precios ni saldo (D-fase5-5, D-fase6-3).
 */
export function ReferralSection() {
  const { t } = useTranslation();
  const flagOn = useFeature('coach_referrals');
  const overview = useReferralOverview(flagOn);
  const native = isNativeApp();
  // `null`: el servidor dice que embajadores está apagado para este negocio. Nada que enseñar.
  if (!flagOn || (overview.isSuccess && overview.data === null)) {
    return null;
  }
  return (
    <Card className="flex flex-col gap-4" data-testid="referral-section">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('app.referrals.title')}</h2>
        <p className="text-muted text-sm">
          {t(native ? 'app.referrals.descriptionNative' : 'app.referrals.description')}
        </p>
      </div>
      {overview.isPending ? <Spinner /> : null}
      {overview.isError ? <ErrorState onRetry={() => void overview.refetch()} /> : null}
      {overview.isSuccess && overview.data !== null ? (
        <ReferralContent overview={overview.data} />
      ) : null}
    </Card>
  );
}

type ClaimNote = string;

function ReferralContent({ overview }: { overview: ReferralOverview }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const native = isNativeApp();
  // El resultado de aplicar un código vive aquí y no en el formulario: al cambiar
  // `claimed` o `canClaim` el formulario se desmonta y el aviso se perdería.
  const [claimNote, setClaimNote] = useState<ClaimNote | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="eyebrow">{t('app.referrals.codeLabel')}</span>
        {overview.code !== null ? (
          <>
            <p
              data-testid="referral-code"
              className="numeric text-3xl font-medium tracking-[0.18em] select-all"
            >
              {formatInviteCode(overview.code)}
            </p>
            <Button
              variant="secondary"
              className="self-start"
              onClick={() => {
                void copyText(overview.code ?? '').then(setCopied);
              }}
            >
              {t('app.referrals.copy')}
            </Button>
            {copied ? (
              <p role="status" className="text-muted text-sm">
                {t('app.referrals.copied')}
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-muted text-sm">{t('app.referrals.noCode')}</p>
        )}
        <p data-testid="referral-invited" className="text-sm font-medium">
          {t('app.referrals.invited', { count: overview.invitedCount })}
        </p>
      </div>
      {native ? null : <Credit overview={overview} />}
      {overview.claimed ? (
        <p className="text-sm font-medium">{t('app.referrals.claimedTitle')}</p>
      ) : overview.canClaim ? (
        <ClaimForm onResult={setClaimNote} />
      ) : null}
      {claimNote !== null && !overview.claimed ? (
        <p
          role="alert"
          className="text-danger text-sm font-medium"
          data-testid="referral-claim-note"
        >
          {claimNote}
        </p>
      ) : null}
    </div>
  );
}

function Credit({ overview }: { overview: ReferralOverview }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="flex flex-col gap-2" data-testid="referral-credit">
      <h3 className="text-sm font-semibold">{t('app.referrals.creditTitle')}</h3>
      {overview.balances.length === 0 ? (
        <p className="text-muted text-sm">{t('app.referrals.creditEmpty')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {overview.balances.map((balance) => (
            <li key={balance.currency} className="numeric text-lg font-medium">
              {formatMoney(
                { amountCents: Math.max(0, balance.balanceCents), currency: balance.currency },
                i18n.language,
              )}
            </li>
          ))}
        </ul>
      )}
      {overview.entries.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {overview.entries.map((entry, index) => (
            // Dos apuntes pueden coincidir en fecha e importe: el índice los distingue.
            <li
              key={`${entry.at}-${String(entry.amountCents)}-${String(index)}`}
              className="text-muted text-sm"
            >
              {formatDate(entry.at, i18n.language)} ·{' '}
              {t(`app.referrals.reason.${entry.reason}`, { defaultValue: entry.reason })} ·{' '}
              {entry.amountCents < 0 ? '−' : '+'}
              {formatMoney(
                { amountCents: Math.abs(entry.amountCents), currency: entry.currency },
                i18n.language,
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ClaimForm({ onResult }: { onResult: (note: string | null) => void }) {
  const { t } = useTranslation();
  const claim = useClaimReferral();
  const [value, setValue] = useState('');
  const [formatError, setFormatError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onResult(null);
    if (!isInviteCodeFormat(value)) {
      setFormatError(t('app.referrals.claim.invalid_format'));
      return;
    }
    setFormatError(null);
    claim
      .mutateAsync(normalizeInviteCode(value))
      .then((result) => {
        if (result.status === 'offline') {
          onResult(t('core.errors.offline'));
        } else if (result.status === 'error') {
          onResult(t('core.errors.unexpected'));
        } else if (result.status !== 'claimed') {
          onResult(t(`app.referrals.claim.${result.status}`));
        }
      })
      .catch(() => onResult(t('core.errors.unexpected')));
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col gap-3"
      data-testid="referral-claim"
    >
      <h3 className="text-sm font-semibold">{t('app.referrals.claimTitle')}</h3>
      <Input
        label={t('app.referrals.claimLabel')}
        hint={t('app.referrals.claimHint')}
        error={formatError ?? undefined}
        name="referralCode"
        type="text"
        autoComplete="off"
        autoCapitalize="characters"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={claim.isPending}>
          {claim.isPending ? t('app.referrals.claimApplying') : t('app.referrals.claimApply')}
        </Button>
      </div>
    </form>
  );
}
