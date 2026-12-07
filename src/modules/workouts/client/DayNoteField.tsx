import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useHealthConsent, useHealthConsentPrompt } from '@/core/tenancy';

/**
 * La nota del día de este ejercicio (D-120). Es un dato de salud: sin permiso
 * (D-126) se pide al entrar en el campo, y si no se da se suelta el campo.
 */
export function DayNoteField({
  exerciseRowId,
  savedNote,
  onSave,
}: {
  /** Para enlazar la etiqueta con el campo y reiniciar el borrador al cambiar de ejercicio. */
  exerciseRowId: string;
  /** La nota guardada (`null` si no hay). */
  savedNote: string | null;
  onSave: (note: string) => void;
}) {
  const { t } = useTranslation();
  const { ensure } = useHealthConsentPrompt();
  const { isGranted } = useHealthConsent();
  const [draft, setDraft] = useState(savedNote ?? '');
  const [prevRowId, setPrevRowId] = useState(exerciseRowId);
  const [prevNote, setPrevNote] = useState(savedNote);
  if (exerciseRowId !== prevRowId || savedNote !== prevNote) {
    setPrevRowId(exerciseRowId);
    setPrevNote(savedNote);
    setDraft(savedNote ?? '');
  }

  return (
    <div
      className="flex flex-col gap-2 rounded-2xl border border-border bg-background/50 p-3.5"
      data-testid="day-note-section"
    >
      <div className="flex items-center justify-between">
        <label htmlFor={`day-note-${exerciseRowId}`} className="eyebrow text-xs font-semibold">
          {t('workouts.exercise.dayNote')}
        </label>
        <span className="text-muted text-xs">
          {t('workouts.exercise.dayNoteLimit', { count: draft.length })}
        </span>
      </div>
      <textarea
        id={`day-note-${exerciseRowId}`}
        rows={2}
        maxLength={500}
        placeholder={t('workouts.exercise.dayNotePlaceholder')}
        className="focus-ring border-border bg-background/80 text-foreground w-full resize-none rounded-xl border p-2.5 text-base outline-none"
        value={draft}
        onFocus={(event) => {
          // Sin permiso de salud (D-126) se pide; si no lo da, se suelta el campo.
          const field = event.currentTarget;
          if (!isGranted) {
            void ensure().then((ok) => {
              if (!ok) {
                field.blur();
              }
            });
          }
        }}
        onChange={(e) => {
          setDraft(e.target.value);
        }}
        onBlur={() => {
          void (async () => {
            if (!isGranted) {
              const ok = await ensure();
              if (!ok) {
                setDraft(savedNote ?? '');
                return;
              }
            }
            if (draft.trim() !== (savedNote ?? '').trim()) {
              onSave(draft);
            }
          })();
        }}
      />
      {!isGranted && (
        <p className="text-muted text-xs">{t('workouts.exercise.dayNoteNoConsent')}</p>
      )}
    </div>
  );
}
