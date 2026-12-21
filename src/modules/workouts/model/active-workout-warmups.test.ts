import { describe, expect, it } from 'vitest';

import {
  MAX_WARMUP_SETS,
  addWarmupSet,
  changeWarmupSet,
  previousSet,
  previousWarmupSet,
  removeWarmupSet,
  setCounts,
  toSyncPayload,
  warmupSets,
} from './active-workout';
import { workout } from './active-workout-test-data';

describe('series de calentamiento (PR 3.19, D-ideas-2)', () => {
  it('añade hasta un máximo de 5 series de calentamiento con side=none incluso en unilaterales', () => {
    let current = workout();
    let seq = 1;
    for (let i = 0; i < 7; i += 1) {
      current = addWarmupSet(current, 3, '2026-11-25T10:00:00.000Z', () => `w-${seq++}`);
    }
    const warmups = warmupSets(current.exercises[2]!);
    expect(warmups).toHaveLength(MAX_WARMUP_SETS);
    expect(warmups.map((s) => [s.setNumber, s.side, s.isWarmup])).toEqual([
      [1, 'none', true],
      [2, 'none', true],
      [3, 'none', true],
      [4, 'none', true],
      [5, 'none', true],
    ]);
  });

  it('no cuentan en setCounts, se serializan con is_warmup=true y conviven con las efectivas', () => {
    let current = addWarmupSet(workout(), 1, '2026-11-25T10:00:00.000Z', () => 'w-1');
    current = changeWarmupSet(
      current,
      1,
      1,
      { weightKg: 20, reps: 12 },
      '2026-11-25T10:01:00.000Z',
    );
    // Solo con calentamiento, las series efectivas hechas siguen en 0
    expect(setCounts(current.exercises).done).toBe(0);

    const payload = toSyncPayload(current);
    const exercises = payload.exercises as Array<{ sets: Array<Record<string, unknown>> }>;
    expect(exercises[0]?.sets[0]).toMatchObject({
      set_number: 1,
      side: 'none',
      weight_kg: 20,
      reps: 12,
      is_warmup: true,
      is_extra: false,
      intensity_type: null,
      intensity_value: null,
    });
  });

  it('quita calentamientos no tocados y renumera, o desmarca los ya tocados', () => {
    let current = addWarmupSet(workout(), 1, '2026-11-25T10:00:00.000Z', () => 'w-1');
    current = addWarmupSet(current, 1, '2026-11-25T10:00:00.000Z', () => 'w-2');
    current = removeWarmupSet(current, 1, 1, '2026-11-25T10:01:00.000Z', () => 'new-1');
    expect(warmupSets(current.exercises[0]!)).toHaveLength(1);
    expect(warmupSets(current.exercises[0]!)[0]?.setNumber).toBe(1);

    current = changeWarmupSet(current, 1, 1, { weightKg: 30, reps: 8 }, '2026-11-25T10:02:00.000Z');
    current = removeWarmupSet(current, 1, 1, '2026-11-25T10:03:00.000Z', () => 'new-2');
    expect(warmupSets(current.exercises[0]!)[0]?.isDone).toBe(false);
  });

  it('al quitar el 2 entre el 1 y el 3 apuntados, el 3 pasa a ser el 2 con un id nuevo', () => {
    let current = workout();
    let seq = 1;
    for (let i = 0; i < 3; i += 1) {
      current = addWarmupSet(current, 1, '2026-11-25T10:00:00.000Z', () => `w-${seq++}`);
    }
    current = changeWarmupSet(
      current,
      1,
      1,
      { weightKg: 20, reps: 10 },
      '2026-11-25T10:01:00.000Z',
    );
    current = changeWarmupSet(current, 1, 3, { weightKg: 40, reps: 6 }, '2026-11-25T10:02:00.000Z');
    const before = warmupSets(current.exercises[0]!);
    const idOfThird = before.find((set) => set.setNumber === 3)!.id;
    const idOfFirst = before.find((set) => set.setNumber === 1)!.id;

    current = removeWarmupSet(
      current,
      1,
      2,
      '2026-11-25T10:03:00.000Z',
      (() => {
        let n = 0;
        return () => `fresh-${String(++n)}`;
      })(),
    );

    const after = warmupSets(current.exercises[0]!);
    expect(after.map((set) => set.setNumber)).toEqual([1, 2]);
    // El que no cambia de número conserva su id; el que se renumera estrena uno.
    expect(after.find((set) => set.setNumber === 1)?.id).toBe(idOfFirst);
    const renumbered = after.find((set) => set.setNumber === 2);
    expect(renumbered?.id).toBe('fresh-1');
    expect(renumbered?.id).not.toBe(idOfThird);
    // Conserva lo apuntado.
    expect(renumbered).toMatchObject({ weightKg: 40, reps: 6, isDone: true });
    // Ningún id se repite.
    expect(new Set(after.map((set) => set.id)).size).toBe(after.length);
  });

  it('previousSet ignora calentamientos y previousWarmupSet los recupera por número', () => {
    const prev = {
      sets: [
        {
          setNumber: 1,
          side: 'none',
          isWarmup: true,
          weightKg: 20,
          reps: 10,
          durationSeconds: null,
          distanceMeters: null,
          intensityType: null,
          intensityValue: null,
        },
        {
          setNumber: 1,
          side: 'none',
          isWarmup: false,
          weightKg: 60,
          reps: 8,
          durationSeconds: null,
          distanceMeters: null,
          intensityType: 'rir' as const,
          intensityValue: 2,
        },
      ],
    };
    expect(previousSet(prev, 1, 'none')?.weightKg).toBe(60);
    expect(previousWarmupSet(prev, 1)?.weightKg).toBe(20);
  });
});
