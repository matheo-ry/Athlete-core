import { useTranslation } from 'react-i18next';

import type { ClientWorkoutRecord } from '../model/workout-correction';
import { formatExerciseSetsExcel } from '../model/workout-format';
import type { SetFormat } from '../model/workout-format';

/**
 * Detalle desplegado de un entreno del historial: nota, ejercicios y sus series.
 * Los nombres de ejercicio y el formato de las series llegan de la página, que los
 * pide al abrirse: así no empiezan a cargar solo al desplegar.
 */
export function WorkoutHistoryDetail({
  workout,
  exercisesById,
  setFormat,
}: {
  workout: ClientWorkoutRecord;
  exercisesById: ReadonlyMap<string, { name: string }>;
  setFormat: SetFormat;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3 pt-3 border-t border-border">
      {workout.note ? (
        <p
          className="text-xs font-medium text-primary-readable"
          data-testid={`workout-note-${workout.id}`}
        >
          {t('workouts.coachTab.workoutNote', { note: workout.note })}
        </p>
      ) : null}
      {workout.workout_exercises.map((we) => {
        const opt = exercisesById.get(we.exercise_id);
        const exName = opt?.name ?? t('workouts.coachTab.unknownExercise');
        const replacedOpt = we.replaces_exercise_id
          ? exercisesById.get(we.replaces_exercise_id)
          : null;
        const setsNotation = formatExerciseSetsExcel(we.workout_sets, setFormat);

        return (
          <div
            key={we.id}
            className="flex flex-col gap-1 p-3 rounded-xl bg-surface/50 border border-border/50"
          >
            <div className="flex items-center gap-2 flex-wrap justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-sm">
                  {replacedOpt === null || replacedOpt === undefined ? exName : replacedOpt.name}
                </span>

                {we.is_skipped ? (
                  <span className="rounded bg-muted/20 text-muted px-1.5 py-0.5 text-xs">
                    {t('workouts.coachTab.skipped')}
                  </span>
                ) : null}

                {replacedOpt !== null && replacedOpt !== undefined ? (
                  <span className="rounded bg-primary/10 text-primary-readable px-1.5 py-0.5 text-xs">
                    {t('workouts.coachTab.replaced', { name: exName })}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Series formateadas "45×8(1) / 45×7(1)" o "(F)" */}
            <div
              className="text-sm font-mono text-foreground font-medium pt-1"
              data-testid={`exercise-sets-${we.id}`}
            >
              {setsNotation}
            </div>

            {/* Nota del coach */}
            {we.coach_note ? (
              <p className="text-xs text-muted italic">
                {t('workouts.coachTab.coachNote', { note: we.coach_note })}
              </p>
            ) : null}

            {/* Nota del día */}
            {we.day_note ? (
              <p
                className="text-xs font-medium text-primary-readable pt-0.5"
                data-testid={`day-note-${we.id}`}
              >
                {t('workouts.coachTab.dayNote', { note: we.day_note })}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
