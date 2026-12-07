import { useTranslation } from 'react-i18next';

import { MAX_SETS, copySource, previousSet, setNumbers, sidesOf } from '../model/active-workout';
import type { ActiveExercise, PreviousSetValues, SetPatch, Side } from '../model/active-workout';
import { SetEditor } from './SetEditor';
import type { BySide } from './SetEditor';

/** Las series de trabajo del ejercicio, una tarjeta por serie, y "Añadir serie" al final. */
export function ExerciseSets({
  exercise,
  previous,
  sameButton,
  onCopy,
  onUnmark,
  onChange,
  onAdd,
}: {
  exercise: ActiveExercise;
  /** Lo hecho la vez anterior, para precargar y copiar. */
  previous: Parameters<typeof previousSet>[0];
  sameButton: Parameters<typeof copySource>[0];
  /** Copiar a esta serie lo de la vez anterior (los dos lados si es unilateral). */
  onCopy: (setNumber: number, source: BySide<PreviousSetValues>) => void;
  onUnmark: (setNumber: number) => void;
  onChange: (setNumber: number, side: Side, patch: SetPatch) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const numbers = setNumbers(exercise);

  return (
    <>
      <ol className="flex flex-col gap-3">
        {numbers.map((number) => {
          const sets = exercise.sets.filter((set) => !set.isWarmup && set.setNumber === number);
          const before: BySide<PreviousSetValues> = {};
          const source: BySide<PreviousSetValues> = {};
          for (const side of sidesOf(exercise.isUnilateral)) {
            before[side] = previousSet(previous, number, side);
            source[side] = copySource(sameButton, exercise, number, before[side], side);
          }
          return (
            <SetEditor
              key={number}
              exercise={exercise}
              sets={sets}
              previous={before}
              copySource={source}
              onCopy={() => {
                onCopy(number, source);
              }}
              onUnmark={() => {
                onUnmark(number);
              }}
              onChange={(side, patch) => {
                onChange(number, side, patch);
              }}
            />
          );
        })}
      </ol>
      {numbers.length >= MAX_SETS ? null : (
        <button
          type="button"
          className="focus-ring border-border-strong text-muted hover:text-foreground hover:bg-foreground/5 min-h-14 w-full rounded-3xl border border-dashed text-sm font-semibold transition-colors"
          onClick={onAdd}
        >
          {t('workouts.set.add')}
        </button>
      )}
    </>
  );
}
