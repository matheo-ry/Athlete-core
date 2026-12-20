import { describe, expect, it } from 'vitest';

import {
  activeWorkoutSchema,
  changeSet,
  finishWorkout,
  prescribedReference,
  setDayNote,
  setWorkoutNote,
  toSyncPayload,
} from './active-workout';
import { workout } from './active-workout-test-data';

describe('prescribedReference', () => {
  it('toma el tope del rango y la carga prescrita', () => {
    expect(prescribedReference(workout().exercises[0]!, 1)).toMatchObject({
      weightKg: 40,
      reps: 12,
    });
  });
});

describe('toSyncPayload', () => {
  it('sube solo lo tocado, con lo que casa con la forma de medir', () => {
    let changed = changeSet(workout(), 1, 1, { reps: 10 }, '2026-11-16T08:10:00.000Z');
    changed = changeSet(
      changed,
      2,
      1,
      { durationSeconds: 50, reps: 3 },
      '2026-11-16T08:20:00.000Z',
    );
    changed = changeSet(changed, 3, 1, { reps: 8 }, '2026-11-16T08:30:00.000Z');
    const payload = toSyncPayload(changed) as { exercises: { sets: Record<string, unknown>[] }[] };
    expect(payload.exercises[0]?.sets).toHaveLength(1);
    expect(payload.exercises[1]?.sets[0]).toMatchObject({ duration_seconds: 50, reps: null });
    // Los unilaterales, por lado, desde el PR 3.8.
    expect(payload.exercises[2]?.sets).toEqual([]);
    expect(payload).toMatchObject({ closed_at: null, close_reason: null });
  });

  it('al terminar, sube el cierre a mano', () => {
    const closed = finishWorkout(workout(), '2026-11-16T09:00:00.000Z');
    expect(toSyncPayload(closed)).toMatchObject({
      closed_at: '2026-11-16T09:00:00.000Z',
      close_reason: 'manual',
    });
  });

  it('el cierre solo sube su motivo (PR 3.6)', () => {
    const closed = finishWorkout(workout(), '2026-11-16T09:00:00.000Z', 'completed');
    expect(toSyncPayload(closed)).toMatchObject({ close_reason: 'completed' });
  });

  it('la fecha es la del último dato cambiado, aunque se cierre al día siguiente (D-119)', () => {
    // La 01:30 del martes en UTC sigue siendo lunes en Nueva York; se fija la
    // hora del mediodía para que valga en cualquier zona del ordenador de los tests.
    const changed = changeSet(workout(), 1, 1, { reps: 8 }, '2026-11-16T12:00:00.000Z');
    const closed = finishWorkout(changed, '2026-11-17T12:00:00.000Z');
    expect(closed.lastChangedAt).toBe('2026-11-16T12:00:00.000Z');
    expect(toSyncPayload(closed)).toMatchObject({ performed_on: '2026-11-16' });
  });

  it('lo guardado en el teléfono antes del PR 3.6 se lee sin motivo de cierre', () => {
    const stored: Record<string, unknown> = { ...workout() };
    delete stored.closeReason;
    expect(activeWorkoutSchema.parse(stored).closeReason).toBeNull();
  });
});

describe('setDayNote (D-122)', () => {
  it('guarda la nota del día en el ejercicio indicado y actualiza la fecha de cambio', () => {
    const initial = workout();
    const updated = setDayNote(initial, 1, 'Dolor de hombro', '2026-11-20T10:00:00.000Z');
    expect(updated.exercises[0]?.dayNote).toBe('Dolor de hombro');
    expect(updated.lastChangedAt).toBe('2026-11-20T10:00:00.000Z');
    expect(updated.lastExercise).toBe(1);
  });

  it('recorta espacios y limita a 500 caracteres', () => {
    const initial = workout();
    const longText = 'a'.repeat(600);
    const updated = setDayNote(initial, 1, `  ${longText}  `, '2026-11-20T10:00:00.000Z');
    expect(updated.exercises[0]?.dayNote).toHaveLength(500);
  });

  it('un texto vacío o null se guarda como null', () => {
    const initial = setDayNote(workout(), 1, 'Nota previa', '2026-11-20T10:00:00.000Z');
    const cleared = setDayNote(initial, 1, '   ', '2026-11-20T10:05:00.000Z');
    expect(cleared.exercises[0]?.dayNote).toBeNull();
  });

  it('se serializa en toSyncPayload como day_note', () => {
    const updated = setDayNote(workout(), 1, 'Molestia leve', '2026-11-20T10:00:00.000Z');
    const payload = toSyncPayload(updated);
    const exercises = payload.exercises as Array<Record<string, unknown>>;
    expect(exercises[0]?.day_note).toBe('Molestia leve');
  });
});

describe('setWorkoutNote (D-ideas-10)', () => {
  it('guarda la nota final del entreno y actualiza lastChangedAt', () => {
    const initial = workout();
    const updated = setWorkoutNote(initial, '  Gran entreno  ', '2026-11-20T11:00:00.000Z');
    expect(updated.note).toBe('Gran entreno');
    expect(updated.lastChangedAt).toBe('2026-11-20T11:00:00.000Z');
  });

  it('limita a 500 caracteres y vacío se guarda como null', () => {
    const long = setWorkoutNote(workout(), 'x'.repeat(600), '2026-11-20T11:00:00.000Z');
    expect(long.note).toHaveLength(500);
    const cleared = setWorkoutNote(long, '   ', '2026-11-20T11:05:00.000Z');
    expect(cleared.note).toBeNull();
  });

  it('se serializa en toSyncPayload como note', () => {
    const updated = setWorkoutNote(workout(), 'Energía alta', '2026-11-20T11:00:00.000Z');
    const payload = toSyncPayload(updated);
    expect(payload.note).toBe('Energía alta');
  });
});
