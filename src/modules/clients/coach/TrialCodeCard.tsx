import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { env } from '@/core/config';
import { copyText, shareOrCopyLink } from '@/core/native';
import {
  formatInviteCode,
  TRIAL_DAY_OPTIONS,
  useCreateTrialInvite,
  useTenancy,
  useTrialInvite,
} from '@/core/tenancy';
import {
  Button,
  Card,
  ErrorState,
  segmentClassName,
  SEGMENTED_GROUP_CLASS,
  Spinner,
} from '@/core/ui';

type Notice = 'copied' | 'linkCopied' | 'copyFailed' | null;

/** El enlace para unirse: la web pública si está configurada; si no, esta misma dirección. */
function inviteLink(code: string): string {
  const base = env.publicAppUrl ?? window.location.origin;
  return `${base}/join?code=${code}`;
}

/**
 * El código de prueba del negocio (D-ideas-9, D-fase5-11): el dueño elige de
 * 7 a 10 días y lo crea; se copia y se comparte como el normal. Las pruebas
 * no gastan plazas. El staff lo ve, pero no lo crea.
 */
export function TrialCodeCard() {
  const { t } = useTranslation();
  const { tenant, role } = useTenancy();
  const trialInvite = useTrialInvite();
  const create = useCreateTrialInvite();
  const [days, setDays] = useState<number>(TRIAL_DAY_OPTIONS[0]);
  const [isChoosing, setIsChoosing] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [failure, setFailure] = useState<string | null>(null);

  if (trialInvite.isPending) {
    return (
      <Card>
        <Spinner />
      </Card>
    );
  }
  if (trialInvite.isError) {
    return (
      <Card>
        <ErrorState onRetry={() => void trialInvite.refetch()} />
      </Card>
    );
  }

  const invite = trialInvite.data;
  const isOwner = role === 'owner';
  const showChooser = isOwner && (invite === null || isChoosing);

  const handleCreate = () => {
    setFailure(null);
    setNotice(null);
    create.mutate(days, {
      onSuccess: (result) => {
        if (result.status === 'ok') {
          setIsChoosing(false);
        } else {
          setFailure(
            t(result.status === 'offline' ? 'core.errors.offline' : 'core.errors.unexpected'),
          );
        }
      },
      onError: () => setFailure(t('core.errors.unexpected')),
    });
  };

  return (
    <Card>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="eyebrow text-primary-readable">{t('clients.trialCode.title')}</h2>
          <p className="text-muted text-sm">{t('clients.trialCode.description')}</p>
        </div>

        {invite !== null ? (
          <TrialCodeShare
            code={invite.code}
            days={invite.days}
            tenantName={tenant?.name ?? ''}
            onNotice={setNotice}
          />
        ) : null}

        {invite === null && !isOwner ? (
          <p className="text-muted text-sm">{t('clients.trialCode.noneYet')}</p>
        ) : null}

        {notice !== null ? (
          <p role="status" className="text-muted text-sm">
            {t(`clients.code.${notice}`)}
          </p>
        ) : null}

        {showChooser ? (
          <div className="flex flex-col gap-3">
            {invite !== null ? (
              <p className="text-muted text-sm">{t('clients.trialCode.changeHint')}</p>
            ) : null}
            <div
              role="group"
              aria-label={t('clients.trialCode.daysLabel')}
              className="flex flex-col gap-1.5"
            >
              <span className="text-sm font-medium">{t('clients.trialCode.daysLabel')}</span>
              <div className={SEGMENTED_GROUP_CLASS}>
                {TRIAL_DAY_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={days === option}
                    onClick={() => setDays(option)}
                    className={segmentClassName(days === option)}
                  >
                    {t('clients.trialCode.days', { count: option })}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={handleCreate} disabled={create.isPending}>
                {create.isPending ? t('clients.trialCode.creating') : t('clients.trialCode.create')}
              </Button>
              {invite !== null ? (
                <Button variant="ghost" onClick={() => setIsChoosing(false)}>
                  {t('clients.code.cancel')}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {isOwner && invite !== null && !isChoosing ? (
          <Button variant="ghost" className="self-start" onClick={() => setIsChoosing(true)}>
            {t('clients.trialCode.change')}
          </Button>
        ) : null}

        {failure !== null ? (
          <p role="alert" className="text-danger text-sm">
            {failure}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

interface TrialCodeShareProps {
  code: string;
  days: number;
  tenantName: string;
  onNotice: (notice: Notice) => void;
}

/** El código de prueba en dos grupos de cuatro, con "Compartir enlace" y "Copiar código". */
function TrialCodeShare({ code, days, tenantName, onNotice }: TrialCodeShareProps) {
  const { t } = useTranslation();

  const handleCopy = () => {
    void copyText(code).then((ok) => onNotice(ok ? 'copied' : 'copyFailed'));
  };
  const handleShare = () => {
    const title = t('clients.trialCode.shareTitle', { name: tenantName });
    void shareOrCopyLink(inviteLink(code), title).then((outcome) => {
      if (outcome === 'copied') {
        onNotice('linkCopied');
      } else if (outcome === 'failed') {
        onNotice('copyFailed');
      }
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">{t('clients.trialCode.current', { count: days })}</p>
      <p
        data-testid="trial-code"
        className="numeric text-3xl font-medium tracking-[0.18em] select-all md:text-4xl"
      >
        {formatInviteCode(code)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={handleShare}>{t('clients.code.share')}</Button>
        <Button variant="secondary" onClick={handleCopy}>
          {t('clients.code.copy')}
        </Button>
      </div>
    </div>
  );
}
