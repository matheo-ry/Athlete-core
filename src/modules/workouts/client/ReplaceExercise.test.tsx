import { fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import type { ActiveExercise, ActiveSet, ActiveWorkout } from '../model/active-workout';
import { ReplaceExercise } from './ReplaceExercise';

const save = vi.hoisted(() => vi.fn());
vi.mock('../api/useActiveWorkout', () => ({
  useSaveActiveWorkout: () => ({ mutate: save }),
}));

// El buscador real pide la biblioteca: aquí basta con elegir un ejercicio.
vi.mock('@/modules/exercises', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ExercisePicker: ({
    onPick,
  }: {
    onPick: (picked: {
      id: string;
      name: string;
      measurement: string;
      isUnilateral: boolean;
    }) => void;
  }) => (
    <div>
      <button
        type="button"
        onClick={() => {
          onPick({
            id: 'ex-same-shape',
            name: 'Press militar',
            measurement: 'weight_reps',
            isUnilateral: false,
          });
        }}
      >
        misma forma
      </button>
      <button
        type="button"
        onClick={() => {
          onPick({
            id: 'ex-unilateral',
            name: 'Remo a una mano',
            measurement: 'weight_reps',
            isUnilateral: true,
          });
        }}
      >
        otra forma
      </button>
    </div>
  ),
}));

function makeSet(isDone: boolean): ActiveSet {
  return {
    id: 's-1',
    setNumber: 1,
    side: 'none',
    weightKg: isDone ? 60 : null,
    reps: isDone ? 8 : null,
    durationSeconds: null,
    distanceMeters: null,
    intensityType: null,
    intensityValue: null,
    isDone,
    isExtra: false,
    recordedAt: isDone ? '2026-11-20T10:05:00.000Z' : null,
  };
}

function makeWorkout(isDone: boolean): ActiveWorkout {
  const exercise = {
    id: 'we-1',
    position: 1,
    exerciseId: 'ex-bench',
    programDayExerciseId: null,
    measurement: 'weight_reps',
    isUnilateral: false,
    supersetGroup: null,
    restSeconds: null,
    coachNote: null,
    dayNote: null,
    prescribedSets: [],
    isSkipped: false,
    replacesExerciseId: null,
    changedAt: '2026-11-20T10:00:00.000Z',
    sets: [makeSet(isDone)],
  } satisfies ActiveExercise;
  return {
    id: 'w-1',
    tenantId: 't-1',
    programId: 'p-1',
    blockId: 'b-1',
    programDayId: 'd-1',
    dayNumber: 1,
    startedAt: '2026-11-20T10:00:00.000Z',
    lastChangedAt: '2026-11-20T10:00:00.000Z',
    closedAt: null,
    closeReason: null,
    deviceSince: null,
    lastExercise: 1,
    note: null,
    exercises: [exercise],
  };
}

function replaceTree(isDone: boolean, onClose: () => void) {
  return (
    <I18nextProvider i18n={i18n}>
      <ReplaceExercise
        workout={makeWorkout(isDone)}
        position={1}
        currentName="Press banca"
        measurement="weight_reps"
        onClose={onClose}
      />
    </I18nextProvider>
  );
}

function renderReplace(isDone: boolean, onClose = vi.fn()) {
  render(replaceTree(isDone, onClose));
  return onClose;
}

describe('ReplaceExercise: cambiar de ejercicio sin perder lo apuntado sin avisar (D-122)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await loadAllTranslations();
    await i18n.changeLanguage('es');
  });

  it('si la forma no cambia, cambia directamente y no pregunta', () => {
    const onClose = renderReplace(true);
    fireEvent.click(screen.getByRole('button', { name: 'misma forma' }));
    expect(save).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('replace-confirm')).toBeNull();
    expect(onClose).toHaveBeenCalled();
  });

  it('si la forma cambia pero no hay nada apuntado, cambia directamente', () => {
    renderReplace(false);
    fireEvent.click(screen.getByRole('button', { name: 'otra forma' }));
    expect(save).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('replace-confirm')).toBeNull();
  });

  it('si la forma cambia y hay datos, pide confirmación y no guarda hasta aceptar', () => {
    renderReplace(true);
    fireEvent.click(screen.getByRole('button', { name: 'otra forma' }));
    expect(screen.getByTestId('replace-confirm')).toHaveTextContent(
      'borrará lo que llevas apuntado',
    );
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar y borrar' }));
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('la confirmación nombra el ejercicio actual y el elegido', () => {
    renderReplace(true);
    fireEvent.click(screen.getByRole('button', { name: 'otra forma' }));
    expect(screen.getByTestId('replace-confirm')).toHaveTextContent(
      'Cambiar «Press banca» por «Remo a una mano»',
    );
  });

  it('al aparecer la confirmación, el foco va a "Mantener" y Escape cancela', () => {
    const onClose = renderReplace(true);
    fireEvent.click(screen.getByRole('button', { name: 'otra forma' }));
    expect(screen.getByRole('button', { name: 'Mantener este ejercicio' })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('un re-render con otro onClose no devuelve el foco a "Mantener"', () => {
    const first = vi.fn();
    const { rerender } = render(replaceTree(true, first));
    fireEvent.click(screen.getByRole('button', { name: 'otra forma' }));
    const keep = screen.getByRole('button', { name: 'Mantener este ejercicio' });
    expect(keep).toHaveFocus();

    screen.getByRole('button', { name: 'Cambiar y borrar' }).focus();
    const second = vi.fn();
    rerender(replaceTree(true, second));

    expect(screen.getByRole('button', { name: 'Cambiar y borrar' })).toHaveFocus();
    // Escape usa el onClose más reciente.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(second).toHaveBeenCalled();
    expect(first).not.toHaveBeenCalled();
  });

  it('si se arrepiente, mantiene el ejercicio y no guarda nada', () => {
    const onClose = renderReplace(true);
    fireEvent.click(screen.getByRole('button', { name: 'otra forma' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mantener este ejercicio' }));
    expect(save).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
