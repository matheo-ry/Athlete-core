import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/core/ui';
import { ExercisePicker } from '@/modules/exercises';

import { useSaveActiveWorkout } from '../api/useActiveWorkout';
import type { ActiveWorkout } from '../model/active-workout';
import { replaceExercise, replaceLosesEntries } from '../model/exercise-actions';
import type { ReplacementExercise } from '../model/exercise-actions';

/**
 * "Cambiar ejercicio" (D-122): el buscador y, solo si cambiar borraría lo ya
 * apuntado (el nuevo se mide o se apunta de otra forma), una confirmación antes
 * de hacerlo. Si no se pierde nada, cambia directamente.
 */
export function ReplaceExercise({
  workout,
  position,
  currentName,
  measurement,
  onClose,
}: {
  workout: ActiveWorkout;
  position: number;
  currentName: string;
  measurement: ReplacementExercise['measurement'];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveActiveWorkout();
  const [pending, setPending] = useState<ReplacementExercise | null>(null);
  const exercise = workout.exercises[position - 1];

  const apply = (to: ReplacementExercise) => {
    save.mutate(
      replaceExercise(workout, position, to, new Date().toISOString(), () => crypto.randomUUID()),
    );
    onClose();
  };

  if (pending !== null) {
    return (
      <div
        role="alert"
        className="border-danger/40 bg-danger-soft animate-rise flex flex-col gap-3 rounded-3xl border p-4"
        data-testid="replace-confirm"
      >
        <p className="text-sm leading-6">{t('workouts.workout.replaceConfirm')}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="danger"
            onClick={() => {
              apply(pending);
            }}
          >
            {t('workouts.workout.replaceYes')}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t('workouts.workout.replaceCancel')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ExercisePicker
      title={t('workouts.workout.replaceTitle', { name: currentName })}
      measurement={measurement}
      onCancel={onClose}
      onPick={(picked) => {
        const to = {
          exerciseId: picked.id,
          measurement: picked.measurement,
          isUnilateral: picked.isUnilateral,
        };
        if (exercise !== undefined && replaceLosesEntries(exercise, to)) {
          setPending(to);
        } else {
          apply(to);
        }
      }}
    />
  );
}
