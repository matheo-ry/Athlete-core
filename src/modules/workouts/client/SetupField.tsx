import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * El set-up del ejercicio ("Asiento 2 · Agarre 3", D-122): compartido entre
 * rutinas. Se guarda al salir del campo, solo si cambió.
 */
export function SetupField({
  exerciseRowId,
  currentSetup,
  onSave,
}: {
  /** Para enlazar la etiqueta con el campo. */
  exerciseRowId: string;
  /** Lo guardado ahora; si cambia desde fuera, el borrador se pone al día. */
  currentSetup: string;
  onSave: (setup: string) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(currentSetup);
  const [prevSetup, setPrevSetup] = useState(currentSetup);
  if (currentSetup !== prevSetup) {
    setPrevSetup(currentSetup);
    setDraft(currentSetup);
  }

  return (
    <div
      className="flex flex-col gap-1.5 rounded-2xl bg-foreground/5 p-3"
      data-testid="exercise-setup"
    >
      <label htmlFor={`setup-${exerciseRowId}`} className="eyebrow text-xs">
        {t('workouts.exercise.setup')}
      </label>
      <input
        id={`setup-${exerciseRowId}`}
        type="text"
        maxLength={500}
        placeholder={t('workouts.exercise.setupPlaceholder')}
        className="focus-ring border-border bg-background/80 text-foreground min-h-11 w-full rounded-xl border px-3 text-base outline-none"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          if (draft.trim() !== currentSetup.trim()) {
            onSave(draft);
          }
        }}
      />
      <span className="text-muted/60 text-xs">{t('workouts.exercise.setupHelp')}</span>
    </div>
  );
}
