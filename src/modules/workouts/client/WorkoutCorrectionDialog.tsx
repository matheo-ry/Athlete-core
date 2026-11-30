import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useProfile } from '@/core/auth';
import { logger } from '@/core/lib';
import { useHealthConsent, useHealthConsentPrompt, useTenantSettings } from '@/core/tenancy';
import { Button, FIELD_LABEL_CLASS, fieldClassName } from '@/core/ui';
import { useExerciseOptions } from '@/modules/exercises';

import { applySetCorrection } from '../model/workout-correction';
import type { ClientWorkoutRecord, CorrectionField } from '../model/workout-correction';
import { CorrectionExerciseCard } from './CorrectionExerciseCard';

interface WorkoutCorrectionDialogProps {
  workout: ClientWorkoutRecord;
  isOpen: boolean;
  onClose: () => void;
  /** Guarda la corrección; si falla, el diálogo sigue abierto y lo dice. */
  onSave: (updated: ClientWorkoutRecord) => Promise<void>;
}

/**
 * Modal para corregir un entreno cerrado durante 7 días (D-124).
 * Permite cambiar pesos (en la unidad del cliente), repeticiones, intensidad y notas.
 */
export function WorkoutCorrectionDialog({
  workout,
  isOpen,
  onClose,
  onSave,
}: WorkoutCorrectionDialogProps) {
  if (!isOpen) {
    return null;
  }

  return <CorrectionDialogContent workout={workout} onClose={onClose} onSave={onSave} />;
}

function CorrectionDialogContent({
  workout,
  onClose,
  onSave,
}: Omit<WorkoutCorrectionDialogProps, 'isOpen'>) {
  const { t } = useTranslation();
  const exerciseOptions = useExerciseOptions();
  const { ensure } = useHealthConsentPrompt();
  const { isGranted } = useHealthConsent();
  const { intensityScale } = useTenantSettings();
  const unit = useProfile().data?.weightUnit ?? 'kg';
  const titleId = useId();
  const noteId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<ClientWorkoutRecord>(() => structuredClone(workout));
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      onClose();
    }
  };

  // La nota es dato de salud (D-126): sin permiso, se pide antes de escribir.
  const askConsent = (event: FocusEvent<HTMLTextAreaElement>) => {
    const field = event.currentTarget;
    if (isGranted) {
      return;
    }
    void ensure().then((ok) => {
      if (!ok) {
        field.blur();
      }
    });
  };

  const changeSet = (
    exerciseId: string,
    setId: string,
    field: CorrectionField,
    value: number | null,
  ) => {
    setDraft((prev) => ({
      ...prev,
      workout_exercises: prev.workout_exercises.map((we) =>
        we.id !== exerciseId
          ? we
          : {
              ...we,
              workout_sets: we.workout_sets.map((s) =>
                s.id === setId ? applySetCorrection(s, field, value, intensityScale) : s,
              ),
            },
      ),
    }));
  };

  const changeDayNote = (exerciseId: string, note: string) => {
    setDraft((prev) => ({
      ...prev,
      workout_exercises: prev.workout_exercises.map((we) =>
        we.id === exerciseId ? { ...we, day_note: note || null } : we,
      ),
    }));
  };

  const save = () => {
    setIsSaving(true);
    setSaveFailed(false);
    onSave(draft)
      .then(onClose)
      .catch((error: unknown) => {
        logger.error('Could not save the workout correction', {
          message: error instanceof Error ? error.message : String(error),
        });
        setSaveFailed(true);
        setIsSaving(false);
      });
  };

  return (
    <div
      className="bg-background/80 fixed inset-0 z-50 flex items-end justify-center backdrop-blur-sm md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="surface border-border flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-3xl border p-5 shadow-2xl focus:outline-none md:rounded-3xl"
      >
        <div className="border-border flex items-center justify-between border-b pb-3">
          <h2 id={titleId} className="text-lg font-semibold">
            {t('workouts.history.correctTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="focus-ring text-muted hover:text-foreground -mr-2 flex size-11 items-center justify-center rounded-full"
            aria-label={t('workouts.history.close')}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto py-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={noteId} className={FIELD_LABEL_CLASS}>
              {t('workouts.history.workoutNote')}
            </label>
            <textarea
              id={noteId}
              rows={2}
              maxLength={500}
              disabled={!isGranted}
              value={draft.note ?? ''}
              onFocus={askConsent}
              onChange={(e) => {
                const val = e.target.value;
                setDraft((prev) => ({ ...prev, note: val.trim() === '' ? null : val }));
              }}
              placeholder={t('workouts.workout.workoutNotePlaceholder')}
              className={fieldClassName(false, 'resize-none py-2')}
              data-testid="workout-note-input"
            />
          </div>
          {draft.workout_exercises.map((we, index) => (
            <CorrectionExerciseCard
              key={we.id}
              exercise={we}
              position={index + 1}
              name={
                exerciseOptions.byId.get(we.exercise_id)?.name ??
                t('workouts.coachTab.unknownExercise')
              }
              unit={unit}
              intensityScale={intensityScale}
              onSetChange={(setId, field, value) => changeSet(we.id, setId, field, value)}
              onDayNoteChange={(note) => changeDayNote(we.id, note)}
            />
          ))}
        </div>

        {saveFailed ? (
          <p role="alert" className="text-danger pb-2 text-sm font-medium">
            {t('workouts.history.saveError')}
          </p>
        ) : null}
        <div className="border-border flex items-center justify-end gap-3 border-t pt-3">
          <Button variant="ghost" onClick={onClose}>
            {t('workouts.history.cancel')}
          </Button>
          <Button
            variant="primary"
            onClick={save}
            disabled={isSaving}
            data-testid="save-correction-button"
          >
            {t('workouts.history.save')}
          </Button>
        </div>
      </div>
    </div>
  );
}
