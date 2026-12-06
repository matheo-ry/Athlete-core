import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useFeature } from '@/core/flags';
import { logger } from '@/core/lib';
import {
  HANDLE_MAX,
  parseHandleInput,
  useInvitations,
  useSaveFriendPassEnabled,
  useSaveInstagramHandle,
  useSharingSettings,
  useTenantMembers,
} from '@/core/tenancy';
import type { SaveSharingResult } from '@/core/tenancy';
import { Button, Card, Checkbox, ErrorState, Input, Spinner } from '@/core/ui';

/**
 * Ajustes del coach → "Compartir" (PR 6.7, solo el dueño): el @usuario que sale en las
 * tarjetas de sus clientes (D-fase6-6) y, con el flag `friend_pass`, el interruptor del
 * pase para un amigo y quién invitó a quién (D-fase6-8).
 */
export function SharingSection() {
  const { t } = useTranslation();
  const settings = useSharingSettings();
  const friendPassFlag = useFeature('friend_pass');

  return (
    <Card className="flex flex-col gap-5" data-testid="sharing-section">
      <h2 className="text-lg font-semibold">{t('app.coachSettings.sharing.title')}</h2>
      {settings.isPending ? <Spinner /> : null}
      {settings.isError ? <ErrorState onRetry={() => void settings.refetch()} /> : null}
      {settings.isSuccess ? (
        <>
          <HandleForm initial={settings.data.instagramHandle ?? ''} />
          {friendPassFlag ? <FriendPassSettings enabled={settings.data.friendPassEnabled} /> : null}
        </>
      ) : null}
    </Card>
  );
}

function resultMessage(result: SaveSharingResult, t: (key: string) => string): string | null {
  switch (result) {
    case 'ok':
      return null;
    case 'invalid':
      return t('app.coachSettings.sharing.handleInvalid');
    case 'offline':
      return t('core.errors.offline');
    default:
      return t('core.errors.unexpected');
  }
}

function HandleForm({ initial }: { initial: string }) {
  const { t } = useTranslation();
  const save = useSaveInstagramHandle();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    const parsed = parseHandleInput(value);
    if (parsed.status === 'invalid') {
      setError(t('app.coachSettings.sharing.handleInvalid'));
      return;
    }
    setError(null);
    save
      .mutateAsync(parsed.value)
      .then((result) => {
        const message = resultMessage(result, t);
        setError(message);
        setSaved(message === null);
        if (message === null) {
          setValue(parsed.value ?? '');
        }
      })
      .catch((failure: unknown) => {
        logger.error('Could not save instagram handle', {
          message: failure instanceof Error ? failure.message : 'unknown',
        });
        setError(t('core.errors.unexpected'));
      });
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      <Input
        label={t('app.coachSettings.sharing.handleLabel')}
        hint={t('app.coachSettings.sharing.handleHint')}
        error={error ?? undefined}
        name="instagramHandle"
        type="text"
        autoComplete="off"
        autoCapitalize="none"
        maxLength={HANDLE_MAX + 1}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setSaved(false);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending
            ? t('app.coachSettings.sharing.handleSaving')
            : t('app.coachSettings.sharing.handleSave')}
        </Button>
        {saved ? (
          <p role="status" className="text-muted text-sm">
            {t('app.coachSettings.sharing.handleSaved')}
          </p>
        ) : null}
      </div>
    </form>
  );
}

function FriendPassSettings({ enabled }: { enabled: boolean }) {
  const { t } = useTranslation();
  const save = useSaveFriendPassEnabled();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4" data-testid="friend-pass-settings">
      <div className="flex flex-col gap-1">
        <Checkbox
          label={t('app.coachSettings.sharing.friendPassLabel')}
          checked={enabled}
          disabled={save.isPending}
          onChange={(event) => {
            setError(null);
            save
              .mutateAsync(event.target.checked)
              .then((result) => setError(resultMessage(result, t)))
              .catch(() => setError(t('core.errors.unexpected')));
          }}
        />
        <p className="text-muted text-sm">{t('app.coachSettings.sharing.friendPassHint')}</p>
        {enabled ? (
          <p className="text-muted text-sm" data-testid="friend-pass-note">
            {t('app.coachSettings.sharing.friendPassNote')}
          </p>
        ) : null}
        {error !== null ? (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        ) : null}
      </div>
      <Invitations />
    </div>
  );
}

/** "X entró con la invitación de Y": solo nombres, como en el resto de la lista de clientes. */
function Invitations() {
  const { t } = useTranslation();
  const invitations = useInvitations(true);
  const members = useTenantMembers();
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.displayName]));

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t('app.coachSettings.sharing.invitedTitle')}</h3>
      {invitations.isPending || members.isPending ? <Spinner /> : null}
      {invitations.isError || members.isError ? (
        <ErrorState
          onRetry={() => {
            void invitations.refetch();
            void members.refetch();
          }}
        />
      ) : null}
      {invitations.isSuccess && members.isSuccess && invitations.data.length === 0 ? (
        <p className="text-muted text-sm">{t('app.coachSettings.sharing.invitedEmpty')}</p>
      ) : null}
      {invitations.isSuccess && members.isSuccess && invitations.data.length > 0 ? (
        <ul className="flex flex-col gap-1" data-testid="invitations-list">
          {invitations.data.map((invitation) => (
            <li key={invitation.guestId} className="text-sm">
              {t('app.coachSettings.sharing.invitedRow', {
                guest:
                  names.get(invitation.guestId) ?? t('app.coachSettings.sharing.unknownPerson'),
                host: names.get(invitation.hostId) ?? t('app.coachSettings.sharing.unknownPerson'),
              })}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
