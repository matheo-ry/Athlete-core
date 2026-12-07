import { useEffect, useRef, useState } from 'react';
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
  const [pending, setPending] = useState<{ to: ReplacementExercise; name: string } | null>(null);
  const actions = useRef<HTMLDivElement>(null);
  const exercise = workout.exercises[position - 1];

  const apply = (to: ReplacementExercise) => {
    save.mutate(
      replaceExercise(workout, position, to, new Date().toISOString(), () => crypto.randomUUID()),
    );
    onClose();
  };

  const isConfirming = pending !== null;
  // El padre pasa una flecha nueva en cada render: se guarda en una ref para que
  // ni el foco ni el Escape se reinicien con cada render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // El foco va al botón que no pierde nada, solo cuando aparece la confirmación.
  useEffect(() => {
    if (isConfirming) {
      actions.current?.querySelector<HTMLButtonElement>('button[data-keep]')?.focus();
    }
  }, [isConfirming]);

  // Escape es lo mismo que "Mantener este ejercicio".
  useEffect(() => {
    if (!isConfirming) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [isConfirming]);

  if (pending !== null) {
    return (
      <div
        role="alert"
        className="border-danger/40 bg-danger-soft animate-rise flex flex-col gap-3 rounded-3xl border p-4"
        data-testid="replace-confirm"
      >
        <p className="text-sm leading-6">
          {t('workouts.workout.replaceConfirm', { from: currentName, to: pending.name })}
        </p>
        <div ref={actions} className="flex flex-wrap gap-2">
          <Button
            variant="danger"
            onClick={() => {
              apply(pending.to);
            }}
          >
            {t('workouts.workout.replaceYes')}
          </Button>
          <Button data-keep="" variant="ghost" onClick={onClose}>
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
          setPending({ to, name: picked.name });
        } else {
          apply(to);
        }
      }}
    />
  );
}
