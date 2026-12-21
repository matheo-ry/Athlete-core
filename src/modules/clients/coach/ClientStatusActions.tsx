import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { canReactivateClient, seatUsage } from '@/core/billing';
import {
  countActiveClients,
  useClientStatusChange,
  usePlanLimit,
  usePurgeClient,
  useTenantMembers,
} from '@/core/tenancy';
import type { MemberActionResult, PurgeClientResult, TenantMember } from '@/core/tenancy';
import { Button, closeOnEscape, useInlineDialogFocus } from '@/core/ui';

import { PurgeClientDialog } from './PurgeClientDialog';

interface ClientStatusActionsProps {
  client: TenantMember;
}

const FAILURE_KEYS: Partial<Record<MemberActionResult, string>> = {
  plan_full: 'clients.detail.planFull',
  not_allowed: 'clients.detail.notAllowed',
  not_found: 'clients.detail.notFound',
  tenant_inactive: 'clients.detail.tenantInactive',
  offline: 'core.errors.offline',
};

const PURGE_FAILURE_KEYS: Record<Exclude<PurgeClientResult, 'ok'>, string> = {
  client_is_active: 'clients.purge.errors.clientIsActive',
  not_allowed: 'clients.purge.errors.notAllowed',
  not_found: 'clients.detail.notFound',
  offline: 'core.errors.offline',
  error: 'core.errors.unexpected',
};

/**
 * "Dar de baja" (con confirmación que explica qué pasa) o "Reactivar" (D-055).
 * Con un cliente dado de baja, también "Borrar datos para siempre" (D-fase4-8):
 * al terminar se vuelve a la lista, donde ya no sale. Solo lo ve el dueño.
 */
export function ClientStatusActions({ client }: ClientStatusActionsProps) {
  const { t } = useTranslation();
  const archive = useClientStatusChange('archive');
  const reactivate = useClientStatusChange('reactivate');
  const purge = usePurgeClient();
  const navigate = useNavigate();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const { trigger: archiveTrigger, safe: archiveSafe } = useInlineDialogFocus(isConfirming);
  const { trigger: purgeTrigger } = useInlineDialogFocus(isPurging);
  // Con el plan lleno (o por encima, D-fase5-10) no se puede reactivar: se dice antes.
  const members = useTenantMembers();
  const limit = usePlanLimit();
  const canReactivate =
    members.data === undefined || limit.data === undefined
      ? true
      : canReactivateClient(
          seatUsage({ active: countActiveClients(members.data), max: limit.data.maxClients }),
          { isInTrial: client.trialEndsAt !== null },
        );

  const show = (result: MemberActionResult, successKey: string) => {
    if (result === 'ok') {
      setMessage({ text: t(successKey, { name: client.displayName }), isError: false });
    } else {
      setMessage({ text: t(FAILURE_KEYS[result] ?? 'core.errors.unexpected'), isError: true });
    }
  };

  const handleArchive = () => {
    void archive.mutateAsync(client.userId).then((result) => {
      setIsConfirming(false);
      show(result, 'clients.detail.archived');
    });
  };
  const handleReactivate = () => {
    void reactivate.mutateAsync(client.userId).then((result) => {
      show(result, 'clients.detail.reactivated');
    });
  };

  const handlePurge = () => {
    void purge.mutateAsync(client.userId).then((result) => {
      if (result === 'ok') {
        void navigate('/coach/clients', { replace: true });
        return;
      }
      setIsPurging(false);
      setMessage({ text: t(PURGE_FAILURE_KEYS[result]), isError: true });
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {message !== null ? (
        <p
          role={message.isError ? 'alert' : 'status'}
          className={message.isError ? 'text-danger text-sm font-medium' : 'text-sm'}
        >
          {message.text}
        </p>
      ) : null}

      {client.status === 'archived' ? (
        <Button
          onClick={handleReactivate}
          disabled={reactivate.isPending || isPurging || !canReactivate}
          aria-describedby={canReactivate ? undefined : 'reactivate-blocked'}
        >
          {reactivate.isPending ? t('clients.detail.reactivating') : t('clients.detail.reactivate')}
        </Button>
      ) : null}
      {client.status === 'archived' && !canReactivate ? (
        <p id="reactivate-blocked" className="text-muted text-sm">
          {t('clients.detail.reactivateBlocked')}
        </p>
      ) : null}

      {client.status === 'archived' && !isPurging ? (
        // Borrar es irreversible: discreto, como "Dar de baja", y con su diálogo.
        <button
          ref={purgeTrigger}
          type="button"
          onClick={() => {
            setMessage(null);
            setIsPurging(true);
          }}
          className="focus-ring text-muted hover:text-danger min-h-11 self-start rounded-full px-1 text-sm font-semibold transition-colors"
        >
          {t('clients.purge.open')}
        </button>
      ) : null}

      {client.status === 'archived' && isPurging ? (
        <PurgeClientDialog
          clientName={client.displayName}
          isPending={purge.isPending}
          onCancel={() => setIsPurging(false)}
          onConfirm={handlePurge}
        />
      ) : null}

      {client.status === 'active' && !isConfirming ? (
        // Dar de baja no es lo principal de la ficha: discreto, y rojo al pasar por encima.
        <button
          ref={archiveTrigger}
          type="button"
          onClick={() => setIsConfirming(true)}
          className="focus-ring text-muted hover:text-danger min-h-11 self-start rounded-full px-1 text-sm font-semibold transition-colors"
        >
          {t('clients.detail.archive')}
        </button>
      ) : null}

      {client.status === 'active' && isConfirming ? (
        <div
          role="alertdialog"
          aria-label={t('clients.detail.archive')}
          onKeyDown={closeOnEscape(() => setIsConfirming(false), archive.isPending)}
          className="border-danger/40 bg-danger-soft flex flex-col gap-3 rounded-2xl border p-4"
        >
          <p className="text-sm">{t('clients.detail.archiveConfirm')}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={handleArchive} disabled={archive.isPending}>
              {archive.isPending ? t('clients.detail.archiving') : t('clients.detail.archiveYes')}
            </Button>
            <Button ref={archiveSafe} variant="ghost" onClick={() => setIsConfirming(false)}>
              {t('clients.detail.cancel')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
