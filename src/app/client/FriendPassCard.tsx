import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { env } from '@/core/config';
import { useFeature } from '@/core/flags';
import { formatDate } from '@/core/lib';
import { copyText, shareOrCopyLink } from '@/core/native';
import {
  formatInviteCode,
  friendPassLink,
  useCreateFriendPass,
  useMyFriendPass,
  useTenancy,
} from '@/core/tenancy';
import { Button, Card, ErrorState, Spinner } from '@/core/ui';

type Notice = 'copied' | 'shared' | 'copyFailed' | null;

/**
 * "Invita a un amigo" en el inicio del cliente (PR 6.7, D-fase6-8): crea el pase de 7
 * días, lo copia o lo comparte. Solo con el flag `friend_pass`; sin permiso (el coach lo
 * tiene apagado, está en prueba…) no sale nada, salvo "podrás invitar otro el…".
 */
export function FriendPassCard() {
  const flagOn = useFeature('friend_pass');
  const pass = useMyFriendPass(flagOn);
  if (!flagOn) {
    return null;
  }
  if (pass.isPending) {
    return (
      <Card>
        <Spinner />
      </Card>
    );
  }
  if (pass.isError) {
    return (
      <Card>
        <ErrorState onRetry={() => void pass.refetch()} />
      </Card>
    );
  }
  const { allowed, code, nextAvailableAt } = pass.data;
  // `allowed` no cuenta el límite de 30 días: con `allowed` y fecha, solo se avisa de cuándo.
  if (!allowed) {
    return null;
  }
  return <FriendPassContent code={code} nextAvailableAt={nextAvailableAt} />;
}

interface ContentProps {
  code: string | null;
  nextAvailableAt: string | null;
}

function FriendPassContent({ code, nextAvailableAt }: ContentProps) {
  const { t, i18n } = useTranslation();
  const { tenant } = useTenancy();
  const create = useCreateFriendPass();
  const [notice, setNotice] = useState<Notice>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const coach = tenant?.name ?? '';

  const handleCreate = () => {
    setFailure(null);
    create.mutate(undefined, {
      onSuccess: (result) => {
        if (result.status === 'ok') {
          return;
        }
        if (result.status === 'offline') {
          setFailure(t('core.errors.offline'));
        } else if (result.status === 'error') {
          setFailure(t('core.errors.unexpected'));
        } else {
          setFailure(t(`app.friendPass.errors.${result.status}`));
        }
      },
      onError: () => setFailure(t('core.errors.unexpected')),
    });
  };
  const handleCopy = () => {
    if (code !== null) {
      void copyText(code).then((ok) => setNotice(ok ? 'copied' : 'copyFailed'));
    }
  };
  const handleShare = () => {
    if (code === null) {
      return;
    }
    const link = friendPassLink(env.publicAppUrl ?? window.location.origin, code);
    void shareOrCopyLink(link, t('app.friendPass.shareMessage', { coach })).then((outcome) => {
      setNotice(
        outcome === 'failed'
          ? 'copyFailed'
          : outcome === 'cancelled'
            ? null
            : outcome === 'copied'
              ? 'copied'
              : 'shared',
      );
    });
  };

  return (
    <Card className="flex flex-col gap-4" data-testid="friend-pass-card">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('app.friendPass.title')}</h2>
        <p className="text-muted text-sm">{t('app.friendPass.description', { coach })}</p>
      </div>
      {code !== null ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium">{t('app.friendPass.yourCode')}</p>
          <p
            data-testid="friend-pass-code"
            className="numeric text-3xl font-medium tracking-[0.18em] select-all"
          >
            {formatInviteCode(code)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleShare}>{t('app.friendPass.share')}</Button>
            <Button variant="secondary" onClick={handleCopy}>
              {t('app.friendPass.copy')}
            </Button>
          </div>
        </div>
      ) : null}
      {code === null && nextAvailableAt === null ? (
        <Button className="self-start" onClick={handleCreate} disabled={create.isPending}>
          {create.isPending ? t('app.friendPass.creating') : t('app.friendPass.create')}
        </Button>
      ) : null}
      {code === null && nextAvailableAt !== null ? (
        <p className="text-muted text-sm">
          {t('app.friendPass.nextAvailable', {
            date: formatDate(nextAvailableAt, i18n.language),
          })}
        </p>
      ) : null}
      {notice !== null ? (
        <p role="status" className="text-muted text-sm">
          {notice === 'copyFailed' ? t('core.errors.unexpected') : t(`app.friendPass.${notice}`)}
        </p>
      ) : null}
      {failure !== null ? (
        <p role="alert" className="text-danger text-sm font-medium">
          {failure}
        </p>
      ) : null}
    </Card>
  );
}
