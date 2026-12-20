import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn } from '@/core/lib';

import { setCounts } from '../model/active-workout';
import type { ActiveWorkout } from '../model/active-workout';

/** La barra de ejercicios (D-120): hechos, el actual y los que faltan; cada uno es un enlace. */
export function ExerciseNav({ workout, position }: { workout: ActiveWorkout; position: number }) {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('workouts.workout.exercisesLabel')}
      className="-my-2 grid grid-cols-[repeat(auto-fit,minmax(2.75rem,1fr))] gap-x-1"
    >
      {workout.exercises.map((item) => {
        const counts = setCounts([item]);
        const isCurrent = item.position === position;
        const isDone = item.isSkipped || (counts.total > 0 && counts.done >= counts.total);
        return (
          <Link
            key={item.id}
            to={`?exercise=${String(item.position)}`}
            replace
            aria-label={t('workouts.workout.goTo', { number: item.position })}
            aria-current={isCurrent ? 'step' : undefined}
            className="focus-ring flex h-11 items-center rounded-md"
          >
            <span
              className={cn(
                'h-1.5 w-full rounded-full transition-colors duration-300',
                isCurrent
                  ? 'bg-primary shadow-[0_0_12px_var(--color-primary-glow)]'
                  : isDone
                    ? 'bg-primary/45'
                    : 'bg-foreground/12',
              )}
            />
          </Link>
        );
      })}
    </nav>
  );
}
