import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { logger } from '@/core/lib';
import { Button } from '@/core/ui';

import { useDiscardActiveWorkout } from '../api/useActiveWorkout';
import type { ActiveWorkout } from '../model/active-workout';

/** "Descartar entreno", con confirmación: lo borra con todo lo apuntado (D-119). */
export function DiscardWorkout({ workout }: { workout: ActiveWorkout }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const discard = useDiscardActiveWorkout();
  const [isConfirming, setIsConfirming] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!isConfirming) {
    return (
      <button
        type="button"
        className="focus-ring text-muted hover:text-danger min-h-11 self-center rounded-full px-5 text-sm font-semibold transition-colors"
        onClick={() => setIsConfirming(true)}
      >
        {t('workouts.discard.button')}
      </button>
    );
  }
  return (
    <div
      role="alert"
      className="border-danger/40 bg-danger-soft animate-rise flex flex-col gap-3 rounded-3xl border p-4"
    >
      <p className="text-sm leading-6">{t('workouts.discard.confirm')}</p>
      {failed ? (
        <p className="text-danger text-sm font-medium">{t('workouts.discard.error')}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="danger"
          disabled={discard.isPending}
          onClick={() => {
            setFailed(false);
            discard
              .mutateAsync(workout)
              .then(() => navigate('/client', { replace: true }))
              .catch((error: unknown) => {
                logger.error('Could not discard the workout', {
                  message: error instanceof Error ? error.message : String(error),
                });
                setFailed(true);
              });
          }}
        >
          {t('workouts.discard.yes')}
        </Button>
        <Button variant="ghost" onClick={() => setIsConfirming(false)}>
          {t('workouts.discard.cancel')}
        </Button>
      </div>
    </div>
  );
}
