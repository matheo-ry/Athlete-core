import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { fromKg } from '@/core/lib';
import type { WeightUnit } from '@/core/lib';
import type { IntensityScale } from '@/core/tenancy';
import { Card, FIELD_LABEL_CLASS, fieldClassName } from '@/core/ui';

import type { ClientWorkoutExercise, CorrectionField } from '../model/workout-correction';
import type { WorkoutSetRecord } from '../model/workout-types';
import { CorrectionNumberField } from './CorrectionNumberField';

interface CorrectionExerciseCardProps {
  exercise: ClientWorkoutExercise;
  position: number;
  name: string;
  unit: WeightUnit;
  intensityScale: IntensityScale;
  onSetChange: (setId: string, field: CorrectionField, value: number | null) => void;
  onDayNoteChange: (note: string) => void;
}

/** Un número guardado, como texto del campo: el peso en la unidad del cliente. */
function initialText(value: number | null, isWeight: boolean, unit: WeightUnit): string {
  if (value === null) {
    return '';
  }
  const shown = isWeight ? fromKg(value, unit) : value;
  return String(Number(shown.toFixed(1)));
}

/** Calentamientos primero y luego por número de serie, como en el entreno. */
function sortedSets(sets: readonly WorkoutSetRecord[]): WorkoutSetRecord[] {
  return [...sets].sort(
    (a, b) =>
      Number(Boolean(b.is_warmup)) - Number(Boolean(a.is_warmup)) || a.set_number - b.set_number,
  );
}

/** Un ejercicio del entreno que se corrige: sus series y la nota del día (D-124). */
export function CorrectionExerciseCard({
  exercise,
  position,
  name,
  unit,
  intensityScale,
  onSetChange,
  onDayNoteChange,
}: CorrectionExerciseCardProps) {
  const { t } = useTranslation();
  const noteId = useId();

  return (
    <Card className="flex flex-col gap-3 p-3">
      <h3 className="font-semibold">
        {position}. {name}
      </h3>
      {sortedSets(exercise.workout_sets).map((set) => {
        const side =
          set.side === 'right' || set.side === 'left'
            ? ` · ${t(`workouts.set.side.${set.side}`)}`
            : '';
        return (
          <fieldset key={set.id} className="bg-foreground/4 flex flex-col gap-2 rounded-xl p-2">
            <legend className="text-muted px-1 text-sm font-medium">
              {set.is_warmup
                ? t('workouts.set.warmupLabel', { number: set.set_number })
                : t('workouts.set.label', { number: set.set_number })}
              {side}
            </legend>
            <div className="grid grid-cols-3 gap-2">
              <CorrectionNumberField
                field="weight"
                label={`${t('workouts.history.weight')} (${unit})`}
                initial={initialText(set.weight_kg, true, unit)}
                unit={unit}
                onChange={(value) => onSetChange(set.id, 'weight', value)}
              />
              <CorrectionNumberField
                field="reps"
                label={t('workouts.history.reps')}
                initial={initialText(set.reps, false, unit)}
                unit={unit}
                onChange={(value) => onSetChange(set.id, 'reps', value)}
              />
              {set.is_warmup ? null : (
                <CorrectionNumberField
                  field="intensity"
                  label={t(`workouts.set.${intensityScale}`)}
                  initial={
                    set.intensity_type === 'failure'
                      ? ''
                      : initialText(set.intensity_value, false, unit)
                  }
                  unit={unit}
                  onChange={(value) => onSetChange(set.id, 'intensity', value)}
                />
              )}
            </div>
          </fieldset>
        );
      })}
      <div className="flex flex-col gap-1">
        <label htmlFor={noteId} className={FIELD_LABEL_CLASS}>
          {t('workouts.history.dayNote')}
        </label>
        <input
          id={noteId}
          type="text"
          value={exercise.day_note ?? ''}
          placeholder={t('workouts.exercise.dayNotePlaceholder')}
          className={fieldClassName(false, 'min-h-11 px-3')}
          onChange={(event) => onDayNoteChange(event.target.value)}
        />
      </div>
    </Card>
  );
}
