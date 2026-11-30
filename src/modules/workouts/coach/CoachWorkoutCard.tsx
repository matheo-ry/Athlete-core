import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/core/i18n';
import { formatDate } from '@/core/lib';
import { Card, buttonClassName } from '@/core/ui';

import { findPreviousExerciseSets, formatDurationBetween } from '../model/workout-format';
import type { SetFormat } from '../model/workout-format';
import type { WorkoutRecord } from '../model/workout-types';
import { CoachExerciseDetail } from './CoachExerciseDetail';

interface CoachWorkoutCardProps {
  workout: WorkoutRecord;
  dayName: string;
  /** Todos los entrenos del cliente, para comparar con la vez anterior. */
  allWorkouts: readonly WorkoutRecord[];
  setups: ReadonlyMap<string, string>;
  setFormat: SetFormat;
}

/** Un entreno del cliente en su ficha: el resumen y, al abrirlo, sus ejercicios (D-124, D-128). */
export function CoachWorkoutCard({
  workout,
  dayName,
  allWorkouts,
  setups,
  setFormat,
}: CoachWorkoutCardProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);
  const doneSets = workout.workout_exercises.reduce(
    (acc, we) => acc + we.workout_sets.filter((s) => s.is_done && !s.is_warmup).length,
    0,
  );
  const duration = formatDurationBetween(workout.started_at, workout.closed_at);

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold">{dayName}</span>
            {workout.closed_at === null ? (
              <span className="bg-primary/10 text-primary-readable rounded px-2 py-0.5 text-xs font-semibold">
                {t('workouts.coachTab.inProgress')}
              </span>
            ) : null}
            {workout.edited_at !== null ? (
              <span className="bg-surface border-border text-muted rounded border px-2 py-0.5 text-xs font-semibold">
                {t('workouts.coachTab.edited')}
              </span>
            ) : null}
          </div>
          <div className="text-muted flex flex-wrap items-center gap-2 text-xs">
            <span>{formatDate(workout.performed_on, language)}</span>
            <span>·</span>
            <span>{t('workouts.coachTab.setsDone', { count: doneSets })}</span>
            {duration !== null ? (
              <>
                <span>·</span>
                <span>{t('workouts.coachTab.duration', { duration })}</span>
              </>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded((open) => !open)}
          className={buttonClassName('secondary')}
          aria-expanded={isExpanded}
        >
          {isExpanded ? t('workouts.coachTab.hideDetails') : t('workouts.coachTab.viewDetails')}
        </button>
      </div>

      {isExpanded ? (
        <div className="border-border flex flex-col gap-3 border-t pt-3">
          {workout.note ? (
            <p className="text-primary-readable text-xs font-medium">
              {t('workouts.coachTab.workoutNote', { note: workout.note })}
            </p>
          ) : null}
          {workout.workout_exercises.map((we) => (
            <CoachExerciseDetail
              key={we.id}
              exercise={we}
              previousSets={findPreviousExerciseSets(allWorkouts, workout.id, we.exercise_id)}
              setup={setups.get(we.exercise_id)}
              setFormat={setFormat}
            />
          ))}
        </div>
      ) : null}
    </Card>
  );
}
