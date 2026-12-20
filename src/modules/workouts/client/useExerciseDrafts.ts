import { useState } from 'react';

/**
 * Lo escrito sin guardar en el set-up y en la nota del día. Vive en la pantalla
 * del ejercicio (y no en cada campo) para sobrevivir a "Cambiar ejercicio": ese
 * buscador sustituye a los campos mientras está abierto y, si se cancela, lo
 * escrito tiene que seguir ahí aunque el botón no haya hecho perder el foco
 * (iOS Safari).
 *
 * Cada borrador se reinicia cuando cambia lo guardado o, el de la nota, el
 * ejercicio que se está viendo.
 */
export function useExerciseDrafts(
  exercise: { id: string; dayNote: string | null } | undefined,
  currentSetup: string,
) {
  const [setupDraft, setSetupDraft] = useState(currentSetup);
  const [prevSetup, setPrevSetup] = useState(currentSetup);
  if (currentSetup !== prevSetup) {
    setPrevSetup(currentSetup);
    setSetupDraft(currentSetup);
  }

  const [noteDraft, setNoteDraft] = useState(exercise?.dayNote ?? '');
  const [prevExerciseId, setPrevExerciseId] = useState(exercise?.id);
  const [prevDayNote, setPrevDayNote] = useState(exercise?.dayNote);
  if (exercise?.id !== prevExerciseId || exercise?.dayNote !== prevDayNote) {
    setPrevExerciseId(exercise?.id);
    setPrevDayNote(exercise?.dayNote);
    setNoteDraft(exercise?.dayNote ?? '');
  }

  return { setupDraft, setSetupDraft, noteDraft, setNoteDraft };
}
