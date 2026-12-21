import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useAuth } from '@/core/auth';
import { getUploadQueue, useUploadQueue } from '@/core/native';
import { activeMemberships, useLeaveCoach } from '@/core/tenancy';
import type { LeaveCoachResult, Membership } from '@/core/tenancy';
import { logger, errorName } from '@/core/lib';
import { Button, closeOnEscape, useInlineDialogFocus } from '@/core/ui';

const FAILURE_KEYS: Record<Exclude<LeaveCoachResult, 'ok'>, string> = {
  owner_cannot_leave: 'app.spaces.leave.errors.ownerCannotLeave',
  not_found: 'app.spaces.leave.errors.notFound',
  offline: 'core.errors.offline',
  error: 'core.errors.unexpected',
};

interface LeaveCoachListProps {
  memberships: readonly Membership[];
}

/**
 * "Dejar a este coach" (D-fase4-7), en cada espacio en el que es cliente
 * activo. Pide confirmación y, si hay entrenos de ese coach sin subir, lo
 * avisa (como al cerrar sesión, D-118). Al terminar, "/" lleva a otro
 * espacio, al selector o a la bienvenida (D-056).
 */
export function LeaveCoachList({ memberships }: LeaveCoachListProps) {
  const { t } = useTranslation();
  const clientSpaces = activeMemberships(memberships).filter(
    (membership) => membership.role === 'client',
  );

  if (clientSpaces.length === 0) {
    return null;
  }
  return (
    <ul aria-label={t('app.spaces.leave.listLabel')} className="flex flex-col gap-2">
      {clientSpaces.map((space) => (
        <LeaveCoachItem key={space.tenantId} space={space} />
      ))}
    </ul>
  );
}

function LeaveCoachItem({ space }: { space: Membership }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const leave = useLeaveCoach();
  const nameId = useId();
  const pending = useUploadQueue(user?.id ?? null).filter(
    (item) => item.status === 'pending' && item.tenantId === space.tenantId,
  ).length;
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { trigger, safe } = useInlineDialogFocus(isAsking);

  const confirm = () => {
    setError(null);
    void leave.mutateAsync(space.tenantId).then((result) => {
      if (result === 'ok') {
        // Ya no tiene acceso: lo que esperaba subir de ese coach nunca se aceptaría
        // (D-118). Se olvida para que no se reintente ni avise después de irse.
        const userId = user?.id;
        const forget =
          userId === undefined
            ? Promise.resolve()
            : getUploadQueue().removeTenant(userId, space.tenantId);
        void forget
          .catch((error: unknown) => {
            // Si falla la limpieza igualmente se sale: dejar al coach ya ocurrió (D-cola-subida-2).
            logger.error('Could not clear the upload queue after leaving a coach', {
              errorName: errorName(error),
            });
          })
          .then(() => navigate('/', { replace: true }));
        return;
      }
      setError(t(FAILURE_KEYS[result]));
    });
  };

  return (
    <li className="border-border flex flex-col gap-2 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={nameId} className="font-medium">
          {space.tenantName}
        </span>
        {isAsking ? null : (
          // Discreto, y rojo al pasar por encima: como "Dar de baja".
          <button
            ref={trigger}
            type="button"
            aria-describedby={nameId}
            onClick={() => setIsAsking(true)}
            className="focus-ring text-muted hover:text-danger min-h-11 rounded-full px-1 text-sm font-semibold transition-colors"
          >
            {t('app.spaces.leave.button')}
          </button>
        )}
      </div>
      {isAsking ? (
        <div
          role="alertdialog"
          aria-label={t('app.spaces.leave.button')}
          onKeyDown={closeOnEscape(() => setIsAsking(false), leave.isPending)}
          className="border-danger/40 bg-danger-soft flex flex-col gap-3 rounded-2xl border p-4"
        >
          <p className="text-sm">{t('app.spaces.leave.confirm', { name: space.tenantName })}</p>
          {pending > 0 ? (
            <p className="text-sm font-semibold">{t('app.spaces.leave.pendingUploads')}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={confirm} disabled={leave.isPending}>
              {leave.isPending
                ? t('app.spaces.leave.leaving')
                : t('app.spaces.leave.confirmYes', { name: space.tenantName })}
            </Button>
            <Button ref={safe} variant="ghost" onClick={() => setIsAsking(false)}>
              {t('app.spaces.leave.cancel')}
            </Button>
          </div>
        </div>
      ) : null}
      {error !== null ? (
        <p role="alert" className="text-danger text-sm font-medium">
          {error}
        </p>
      ) : null}
    </li>
  );
}
