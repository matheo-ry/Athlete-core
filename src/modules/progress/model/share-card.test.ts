import { describe, expect, it } from 'vitest';

import type { ExerciseInfo, RawWorkout, RawWorkoutSet } from './exercise-history';
import { buildShareCards } from './share-card';

// Datos inventados.
function set(weightKg: number | null, reps: number, extra: Partial<RawWorkoutSet> = {}) {
  return {
    id: 's',
    set_number: 1,
    side: 'none',
    weight_kg: weightKg,
    reps,
    duration_seconds: null,
    distance_meters: null,
    intensity_type: null,
    intensity_value: null,
    is_done: true,
    recorded_at: '2026-11-02T10:00:00Z',
    ...extra,
  };
}

function workout(date: string, exerciseId: string, sets: RawWorkoutSet[], isSkipped = false) {
  return {
    id: `w-${date}`,
    performed_on: date,
    started_at: `${date}T10:00:00Z`,
    closed_at: `${date}T11:00:00Z`,
    day_number: 1,
    program_id: null,
    workout_exercises: [
      {
        id: 'we',
        exercise_id: exerciseId,
        replaces_exercise_id: null,
        day_note: 'me duele el hombro',
        is_skipped: isSkipped,
        position: 1,
        workout_sets: sets,
      },
    ],
  } satisfies RawWorkout;
}

const info = (id: string, name: string, measurement: string): [string, ExerciseInfo] => [
  id,
  { id, name, measurement, isUnilateral: false },
];
const exercises = new Map([
  info('squat', 'Sentadilla', 'weight_reps'),
  info('pullup', 'Dominadas', 'bodyweight_reps'),
  info('plank', 'Plancha', 'time'),
]);

const build = (workouts: RawWorkout[], maxStreak = 0, totalWorkouts = 0) =>
  buildShareCards({ workouts, exercises, maxStreak, totalWorkouts });

describe('buildShareCards', () => {
  it('da el récord de peso y el de RM estimado, con la primera fecha en que se logró', () => {
    const cards = build([
      workout('2026-11-09', 'squat', [set(100, 3), set(90, 10)]),
      workout('2026-11-02', 'squat', [set(100, 3)]),
    ]);
    expect(cards).toEqual([
      expect.objectContaining({
        kind: 'max_weight',
        weightKg: 100,
        reps: 3,
        performedOn: '2026-11-02',
      }),
      expect.objectContaining({ kind: 'estimated_rm', rmKg: 120, performedOn: '2026-11-09' }),
    ]);
  });

  it('ni calentamientos, ni series sin hacer, ni ejercicios saltados dan tarjeta', () => {
    expect(
      build([
        workout('2026-11-02', 'squat', [
          set(200, 5, { is_warmup: true }),
          set(200, 5, { is_done: false }),
        ]),
        workout('2026-11-03', 'squat', [set(200, 5)], true),
      ]),
    ).toEqual([]);
  });

  it('en peso corporal solo da lastre y repeticiones: ni RM ni total', () => {
    const cards = build([workout('2026-11-02', 'pullup', [set(null, 12), set(10, 5)])]);
    expect(cards).toEqual([
      {
        kind: 'bodyweight',
        exerciseId: 'pullup',
        exerciseName: 'Dominadas',
        performedOn: '2026-11-02',
        addedWeightKg: 10,
        reps: 5,
      },
    ]);
    expect(build([workout('2026-11-02', 'pullup', [set(0, 8)])])[0]).toMatchObject({
      addedWeightKg: null,
      reps: 8,
    });
  });

  it('no lleva notas ni nada que no sea de la marca', () => {
    const cards = build([workout('2026-11-02', 'squat', [set(100, 3)])]);
    expect(JSON.stringify(cards)).not.toContain('hombro');
  });

  it('tiempo y ejercicios sin ficha no dan tarjeta', () => {
    expect(
      build([
        workout('2026-11-02', 'plank', [set(null, 1)]),
        workout('2026-11-03', 'unknown', [set(100, 5)]),
      ]),
    ).toEqual([]);
  });

  it('da los hitos de racha y de entrenos alcanzados', () => {
    expect(build([], 5, 26)).toEqual([
      { kind: 'streak', weeks: 4 },
      { kind: 'workouts', count: 10 },
      { kind: 'workouts', count: 25 },
    ]);
    expect(build([], 3, 9)).toEqual([]);
  });

  it('en un empate gana la fecha más antigua, también en RM estimado y peso corporal', () => {
    const squat = build([
      workout('2026-11-09', 'squat', [set(100, 3)]),
      workout('2026-11-02', 'squat', [set(100, 3)]),
    ]);
    expect(squat.map((c) => c.kind === 'estimated_rm' && c.performedOn)).toContain('2026-11-02');
    expect(squat.every((c) => 'performedOn' in c && c.performedOn === '2026-11-02')).toBe(true);
    const pullup = build([
      workout('2026-11-09', 'pullup', [set(10, 8)]),
      workout('2026-11-02', 'pullup', [set(10, 8)]),
    ]);
    expect(pullup[0]).toMatchObject({ kind: 'bodyweight', performedOn: '2026-11-02' });
  });

  it('con el mismo peso, gana la serie con más repeticiones y su fecha es la de esa serie', () => {
    const cards = build([
      workout('2026-11-02', 'squat', [set(100, 3)]),
      workout('2026-11-09', 'squat', [set(100, 5)]),
    ]);
    expect(cards[0]).toMatchObject({
      kind: 'max_weight',
      weightKg: 100,
      reps: 5,
      performedOn: '2026-11-09',
    });
  });

  it('el RM estimado usa la intensidad: el RIR suma repeticiones y más de 12 efectivas no dan RM', () => {
    const withRir = build([
      workout('2026-11-02', 'squat', [set(100, 5, { intensity_type: 'rir', intensity_value: 2 })]),
    ]);
    expect(withRir.find((c) => c.kind === 'estimated_rm')).toMatchObject({ rmKg: 123.3 });

    const tooMany = build([
      workout('2026-11-02', 'squat', [set(100, 11, { intensity_type: 'rir', intensity_value: 2 })]),
    ]);
    expect(tooMany.map((c) => c.kind)).toEqual(['max_weight']);
  });

  it('un peso negativo en peso corporal cuenta como sin lastre', () => {
    expect(build([workout('2026-11-02', 'pullup', [set(-5, 8)])])[0]).toMatchObject({
      addedWeightKg: null,
      reps: 8,
    });
  });

  it('privacidad: cada tarjeta lleva solo los campos de una lista cerrada', () => {
    const cards = build(
      [
        workout('2026-11-02', 'squat', [set(100, 3)]),
        workout('2026-11-03', 'pullup', [set(10, 8)]),
      ],
      12,
      100,
    );
    const allowed: Record<string, string[]> = {
      max_weight: ['exerciseId', 'exerciseName', 'kind', 'performedOn', 'reps', 'weightKg'],
      estimated_rm: ['exerciseId', 'exerciseName', 'kind', 'performedOn', 'rmKg'],
      bodyweight: ['addedWeightKg', 'exerciseId', 'exerciseName', 'kind', 'performedOn', 'reps'],
      streak: ['kind', 'weeks'],
      workouts: ['count', 'kind'],
    };
    expect(new Set(cards.map((c) => c.kind))).toEqual(new Set(Object.keys(allowed)));
    for (const card of cards) {
      expect(Object.keys(card).sort()).toEqual(allowed[card.kind]);
    }
  });
});
