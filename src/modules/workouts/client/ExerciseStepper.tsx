import { useTranslation } from 'react-i18next';

import { Icon, buttonClassName } from '@/core/ui';

/** "Anterior" y "Siguiente" al pie del ejercicio. */
export function ExerciseStepper({
  position,
  count,
  onGo,
}: {
  position: number;
  count: number;
  onGo: (to: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        className={buttonClassName('secondary', undefined, 'lg')}
        disabled={position === 1}
        onClick={() => {
          onGo(position - 1);
        }}
      >
        <Icon name="chevronLeft" className="size-5" />
        {t('workouts.workout.previous')}
      </button>
      <button
        type="button"
        className={buttonClassName('secondary', undefined, 'lg')}
        disabled={position === count}
        onClick={() => {
          onGo(position + 1);
        }}
      >
        {t('workouts.workout.next')}
        <Icon name="chevronRight" className="size-5" />
      </button>
    </div>
  );
}
