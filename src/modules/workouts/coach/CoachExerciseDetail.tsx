import { useTranslation } from 'react-i18next';

import { useExerciseOptions } from '@/modules/exercises';

import {
  compareExercisePerformance,
  formatExerciseSetsExcel,
  formatWarmupSets,
} from '../model/workout-format';
import type { SetFormat } from '../model/workout-format';
import type { WorkoutRecord, WorkoutSetRecord } from '../model/workout-types';
import { CoachPerformanceArrow } from './CoachPerformanceArrow';

type WorkoutExercise = WorkoutRecord['workout_exercises'][number];

interface CoachExerciseDetailProps {
  exercise: WorkoutExercise;
  /** Las series de la vez anterior, para la flecha; `null` si es la primera. */
  previousSets: readonly WorkoutSetRecord[] | null;
  setup: string | undefined;
  setFormat: SetFormat;
}

/** Un ejercicio de un entreno, por dentro, para el coach (D-122, D-128). */
export function CoachExerciseDetail({
  exercise,
  previousSets,
  setup,
  setFormat,
}: CoachExerciseDetailProps) {
  const { t } = useTranslation();
  const exerciseOptions = useExerciseOptions();
  const name =
    exerciseOptions.byId.get(exercise.exercise_id)?.name ?? t('workouts.coachTab.unknownExercise');
  const replaced =
    exercise.replaces_exercise_id === null
      ? undefined
      : exerciseOptions.byId.get(exercise.replaces_exercise_id);
  const warmups = formatWarmupSets(
    exercise.workout_sets,
    t('workouts.set.warmupPrefix'),
    setFormat,
  );
  const arrow = compareExercisePerformance(exercise.workout_sets, previousSets);

  return (
    <div className="bg-surface/50 border-border/50 flex flex-col gap-1 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* El título es el ejercicio de la rutina; lo que se hizo, en la etiqueta (D-122). */}
          <span className="text-sm font-medium">
            {replaced === undefined ? name : replaced.name}
          </span>
          {exercise.is_skipped ? (
            <span className="bg-muted/20 text-muted rounded px-1.5 py-0.5 text-xs">
              {t('workouts.coachTab.skipped')}
            </span>
          ) : null}
          {replaced === undefined ? null : (
            <span className="bg-primary/10 text-primary-readable rounded px-1.5 py-0.5 text-xs">
              {t('workouts.coachTab.replaced', { name })}
            </span>
          )}
        </div>
        <CoachPerformanceArrow arrow={arrow} />
      </div>

      {warmups === null ? null : (
        <p
          className="text-muted pt-1 font-mono text-xs"
          data-testid={`coach-warmup-sets-${exercise.id}`}
        >
          {t('workouts.coachTab.warmupSets', { sets: warmups })}
        </p>
      )}

      <div className="text-foreground pt-1 font-mono text-sm font-medium">
        {formatExerciseSetsExcel(exercise.workout_sets, setFormat)}
      </div>

      {setup === undefined ? null : (
        <p className="text-muted text-xs">{t('workouts.coachTab.setup', { setup })}</p>
      )}
      {exercise.coach_note ? (
        <p className="text-muted text-xs italic">
          {t('workouts.coachTab.coachNote', { note: exercise.coach_note })}
        </p>
      ) : null}
      {exercise.day_note ? (
        <p className="text-primary-readable pt-0.5 text-xs font-medium">
          {t('workouts.coachTab.dayNote', { note: exercise.day_note })}
        </p>
      ) : null}
    </div>
  );
}
