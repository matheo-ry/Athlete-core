import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/core/i18n';
import { formatDate } from '@/core/lib';
import { Card, buttonClassName } from '@/core/ui';

import type { ClientWorkoutRecord } from '../model/workout-correction';
import { formatDurationBetween } from '../model/workout-format';
import type { SetFormat } from '../model/workout-format';
import { WorkoutHistoryDetail } from './WorkoutHistoryDetail';

/** Tarjeta de un entreno en "Mis entrenos": resumen, marcas y detalle desplegable. */
export function WorkoutHistoryCard({
  workout,
  isPrevious,
  isPendingUpload,
  allowCorrection,
  isExpanded,
  exercisesById,
  setFormat,
  onToggle,
  onCorrect,
}: {
  workout: ClientWorkoutRecord;
  /** Es de una rutina anterior a la actual: se enseña el nombre de su rutina. */
  isPrevious: boolean;
  isPendingUpload: boolean;
  allowCorrection: boolean;
  isExpanded: boolean;
  exercisesById: ReadonlyMap<string, { name: string }>;
  setFormat: SetFormat;
  onToggle: () => void;
  onCorrect: () => void;
}) {
  const { t } = useTranslation();
  const language = useLanguage();

  const dayName =
    workout.program_days?.name ?? t('workouts.coachTab.day', { number: workout.day_number });
  const doneSetsCount = workout.workout_exercises.reduce(
    (acc, we) => acc + we.workout_sets.filter((s) => s.is_done && !s.is_warmup).length,
    0,
  );
  const duration = formatDurationBetween(workout.started_at, workout.closed_at);
  const programName = workout.programs?.name;

  return (
    <Card className="flex flex-col gap-4 p-4" data-testid={`workout-card-${workout.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-base">{dayName}</span>

            {/* Rutina anterior */}
            {isPrevious && programName ? (
              <span
                className="rounded bg-muted/20 text-muted px-2 py-0.5 text-xs font-medium"
                data-testid="previous-routine-badge"
              >
                {programName}
              </span>
            ) : null}

            {/* Marcas Editado y Pendiente de subir */}
            {workout.edited_at !== null ? (
              <span
                className="rounded bg-surface border border-border px-2 py-0.5 text-xs font-semibold text-muted"
                data-testid="edited-badge"
              >
                {t('workouts.coachTab.edited')}
              </span>
            ) : null}

            {isPendingUpload ? (
              <span
                className="rounded bg-primary-soft text-primary-readable px-2 py-0.5 text-xs font-semibold"
                data-testid="pending-upload-badge"
              >
                {t('workouts.history.pendingUpload')}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted flex-wrap">
            <span>{formatDate(workout.performed_on, language)}</span>
            <span>·</span>
            <span>{t('workouts.coachTab.setsDone', { count: doneSetsCount })}</span>
            {duration !== null ? (
              <>
                <span>·</span>
                <span>{t('workouts.coachTab.duration', { duration })}</span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Botón Corregir (solo app del móvil y durante 7 días, D-116, D-124) */}
          {allowCorrection ? (
            <button
              type="button"
              onClick={onCorrect}
              className={buttonClassName('primary')}
              data-testid={`correct-workout-${workout.id}`}
            >
              {t('workouts.history.correct')}
            </button>
          ) : null}

          <button
            type="button"
            onClick={onToggle}
            className={buttonClassName('secondary')}
            aria-expanded={isExpanded}
          >
            {isExpanded ? t('workouts.coachTab.hideDetails') : t('workouts.coachTab.viewDetails')}
          </button>
        </div>
      </div>

      {isExpanded ? (
        <WorkoutHistoryDetail
          workout={workout}
          exercisesById={exercisesById}
          setFormat={setFormat}
        />
      ) : null}
    </Card>
  );
}
