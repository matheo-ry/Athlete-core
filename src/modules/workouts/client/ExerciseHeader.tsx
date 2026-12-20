import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { ActiveExercise } from '../model/active-workout';
import type { GroupLabel } from '../model/superset-rounds';

/**
 * Lo que dice quién es el ejercicio: el grupo (superserie o circuito), el
 * nombre, "en lugar de…", la nota del coach y las instrucciones de la biblioteca.
 * El set-up va aparte (`SetupField`), dentro de la misma cabecera.
 */
export function ExerciseHeader({
  exercise,
  name,
  replacesName,
  group,
  instructions,
  children,
}: {
  exercise: ActiveExercise;
  name: string;
  /** El nombre del ejercicio al que sustituye, si sustituye a otro. */
  replacesName: string | null;
  group: GroupLabel | null;
  instructions: string | null;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <header className="flex flex-col gap-3">
      {group === null ? null : (
        <p className="eyebrow text-primary-readable" data-testid="group-label">
          {t(`workouts.workout.group.${group.kind}`, {
            position: group.position,
            size: group.size,
          })}
        </p>
      )}
      <h1 className="text-3xl leading-[1.08] font-semibold">{name}</h1>
      {replacesName === null ? null : (
        <p className="text-muted text-sm">
          {t('workouts.workout.replaces', { name: replacesName })}
        </p>
      )}
      {exercise.coachNote === null ? null : (
        <p
          className="border-accent text-muted border-l-2 pl-3 text-sm leading-6"
          data-testid="coach-note"
        >
          {exercise.coachNote}
        </p>
      )}
      {instructions !== null && instructions !== '' ? (
        <div
          className="border-border/60 bg-foreground/5 rounded-2xl p-3 text-sm leading-relaxed text-muted"
          data-testid="exercise-instructions"
        >
          <p className="eyebrow text-xs text-muted/80 mb-1">
            {t('workouts.exercise.instructions')}
          </p>
          <p>{instructions}</p>
        </div>
      ) : null}
      {children}
    </header>
  );
}
