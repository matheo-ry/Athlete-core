import { useTranslation } from 'react-i18next';

import { useHealthConsent, useHealthConsentPrompt } from '@/core/tenancy';

import { useHealthFieldProps } from './useHealthFieldProps';

/**
 * La nota del día de este ejercicio (D-120). Es un dato de salud: sin permiso
 * (D-126) no se puede escribir y se pide al tocar el campo o teclear en él.
 */
export function DayNoteField({
  exerciseRowId,
  savedNote,
  draft,
  onDraftChange,
  onSave,
}: {
  /** Para enlazar la etiqueta con el campo. */
  exerciseRowId: string;
  /** La nota guardada (`null` si no hay). */
  savedNote: string | null;
  /** Lo escrito sin guardar: lo guarda la pantalla para que no se pierda al cambiar de vista. */
  draft: string;
  onDraftChange: (value: string) => void;
  onSave: (note: string) => void;
}) {
  const { t } = useTranslation();
  const { ensure } = useHealthConsentPrompt();
  const { isGranted } = useHealthConsent();
  const healthField = useHealthFieldProps();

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
        {...healthField}
        onChange={(e) => {
          onDraftChange(e.target.value);
        }}
        onBlur={() => {
          void (async () => {
            // Sin cambios no hay nada que guardar ni que pedir: pasar de largo con Tab.
            if (draft.trim() === (savedNote ?? '').trim()) {
              return;
            }
            if (!isGranted) {
              const ok = await ensure();
              if (!ok) {
                onDraftChange(savedNote ?? '');
                return;
              }
            }
            onSave(draft);
          })();
        }}
      />
      {!isGranted && (
        <p className="text-muted text-xs">{t('workouts.exercise.dayNoteNoConsent')}</p>
      )}
    </div>
  );
}
