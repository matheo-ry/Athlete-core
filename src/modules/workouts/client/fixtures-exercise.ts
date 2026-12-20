import type { ActiveExercise, ActiveSet } from '../model/active-workout';

// Datos inventados para los tests de las piezas de la pantalla de ejercicio.

export function makeSet(setNumber: number, isDone = false): ActiveSet {
  return {
    id: `set-${String(setNumber)}`,
    setNumber,
    side: 'none',
    weightKg: null,
    reps: null,
    durationSeconds: null,
    distanceMeters: null,
    intensityType: null,
    intensityValue: null,
    isDone,
    isExtra: false,
    recordedAt: isDone ? '2026-11-20T10:05:00.000Z' : null,
  };
}

export function makeExercise(
  position: number,
  overrides?: Partial<ActiveExercise>,
): ActiveExercise {
  return {
    id: `we-${String(position)}`,
    position,
    exerciseId: `ex-${String(position)}`,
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
    sets: [makeSet(1)],
    ...overrides,
  };
}
