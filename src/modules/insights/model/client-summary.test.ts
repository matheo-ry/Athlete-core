import { describe, expect, it } from 'vitest';

import type { TargetProgram } from '@/modules/programs';

import { buildClientSummary } from './client-summary';
import type { ClientSummaryInput } from './client-summary';
import type { SummaryExercise, SummaryWorkout } from './summary-types';

// Datos inventados. Hoy es jueves 2026-12-10; la semana en curso empieza el lunes 7.
const TODAY = '2026-12-10';

const EXERCISES = new Map<string, SummaryExercise>([
  ['bench', { name: 'Press banca', measurement: 'weight_reps' }],
  ['pullup', { name: 'Dominadas', measurement: 'bodyweight_reps' }],
]);

function set(
  n: number,
  weightKg: number | null,
  reps: number,
  extra: { isWarmup?: boolean; isDone?: boolean } = {},
) {
  return {
    id: `s${String(n)}`,
    set_number: n,
    side: 'none',
    weight_kg: weightKg,
    reps,
    duration_seconds: null,
    distance_meters: null,
    intensity_type: null,
    intensity_value: null,
    is_warmup: extra.isWarmup ?? false,
    is_done: extra.isDone ?? true,
    recorded_at: '2026-12-01T10:00:00Z',
  };
}

function workout(
  id: string,
  performedOn: string,
  options: {
    closed?: boolean;
    exerciseId?: string;
    sets?: ReturnType<typeof set>[];
    dayNote?: string | null;
    note?: string | null;
  } = {},
): SummaryWorkout {
  const closed = options.closed ?? true;
  return {
    id,
    performed_on: performedOn,
    started_at: `${performedOn}T10:00:00Z`,
    closed_at: closed ? `${performedOn}T11:00:00Z` : null,
    day_number: 1,
    program_id: 'p1',
    note: options.note ?? null,
    workout_exercises: [
      {
        id: `we-${id}`,
        exercise_id: options.exerciseId ?? 'bench',
        replaces_exercise_id: null,
        day_note: options.dayNote ?? null,
        is_skipped: false,
        position: 1,
        workout_sets: options.sets ?? [set(1, 60, 8)],
      },
    ],
  };
}

const PROGRAM: TargetProgram = {
  startsOn: '2026-11-02',
  startBlockId: null,
  mode: 'calendar',
  endedAt: null,
  blocks: [{ id: 'b1', cycleDays: 7, laps: null }],
};

function build(overrides: Partial<ClientSummaryInput> = {}) {
  return buildClientSummary({
    workouts: [],
    program: PROGRAM,
    trainingDaysPerBlock: [3],
    exercises: EXERCISES,
    health: { hasConsent: true, weights: [] },
    today: TODAY,
    ...overrides,
  });
}

describe('buildClientSummary', () => {
  it('sin entrenos, cada pieza queda vacía y sin NaN', () => {
    const summary = build();
    expect(summary.lastWorkout).toBeNull();
    expect(summary.records).toEqual([]);
    expect(summary.notes).toEqual([]);
    expect(summary.frequency).toEqual({ recentAverageGap: null, previousAverageGap: null });
    expect(summary.streak).toEqual({ current: 0, max: 0, targetDays: 3 });
    expect(summary.currentWeek).toEqual({ done: 0, target: 3 });
    expect(summary.compliance).toMatchObject({ done: 0, target: 12, percent: 0 });
    expect(summary.weight).toEqual({ hasConsent: true, latest: null, changeKg: null });
    expect(JSON.stringify(summary)).not.toContain('NaN');
  });

  it('sin rutina: sin cumplimiento ni objetivo, y la racha pide 4', () => {
    const summary = build({ program: null });
    expect(summary.compliance).toBeNull();
    expect(summary.currentWeek.target).toBeNull();
    expect(summary.streak.targetDays).toBe(4);
  });

  it('el último entreno y los días desde él', () => {
    const summary = build({
      workouts: [workout('a', '2026-12-01'), workout('b', '2026-12-07')],
    });
    expect(summary.lastWorkout).toEqual({ performedOn: '2026-12-07', daysAgo: 3 });
    expect(summary.currentWeek.done).toBe(1);
  });

  it('un entreno sin cerrar no cuenta para cumplimiento, frecuencia ni último entreno', () => {
    const summary = build({
      workouts: [
        workout('a', '2026-12-01', { closed: false }),
        workout('b', '2026-12-02', { closed: false }),
        workout('c', '2026-12-08', { closed: false }),
      ],
    });
    expect(summary.compliance?.done).toBe(0);
    expect(summary.frequency.recentAverageGap).toBeNull();
    expect(summary.lastWorkout).toBeNull();
    expect(summary.currentWeek.done).toBe(0);
  });

  it('cumplimiento: semanas completas con su objetivo', () => {
    // Semanas 2026-11-16, 23 y 30 y 12-07 (en curso). Objetivo 3 por semana.
    const workouts = [
      workout('a', '2026-11-16'),
      workout('b', '2026-11-17'),
      workout('c', '2026-11-23'),
      workout('d', '2026-12-01'),
      workout('e', '2026-12-02'),
      workout('f', '2026-12-03'),
    ];
    const summary = build({ workouts });
    expect(summary.compliance).toMatchObject({ done: 6, target: 12, percent: 50 });
  });

  it('frecuencia: media de días entre entrenos, ahora y antes', () => {
    const workouts = [
      // 4 semanas anteriores (2026-10-14 a 2026-11-12): cada 4 días.
      workout('p1', '2026-10-20'),
      workout('p2', '2026-10-24'),
      workout('p3', '2026-10-28'),
      // 4 últimas semanas (2026-11-13 a 2026-12-10): cada 6 días.
      workout('r1', '2026-11-20'),
      workout('r2', '2026-11-26'),
      workout('r3', '2026-12-02'),
    ];
    expect(build({ workouts }).frequency).toEqual({
      recentAverageGap: 6,
      previousAverageGap: 4,
    });
  });

  describe('récords', () => {
    it('da los de las últimas 4 semanas, el más nuevo primero, y no más de 5', () => {
      const workouts = Array.from({ length: 7 }, (_, i) =>
        workout(
          `w${String(i)}`,
          new Date(Date.UTC(2026, 10, 15 + i * 3)).toISOString().slice(0, 10),
          {
            sets: [set(1, 50 + i * 5, 5)],
          },
        ),
      );
      const records = build({ workouts }).records;
      expect(records).toHaveLength(5);
      expect(records[0]?.performedOn).toBe('2026-12-03');
      expect(records.every((r) => r.performedOn >= '2026-11-13')).toBe(true);
    });

    it('un récord viejo (antes de 4 semanas) no sale', () => {
      expect(build({ workouts: [workout('old', '2026-10-01')] }).records).toEqual([]);
    });

    it('los calentamientos y las series sin hacer no dan récord', () => {
      const workouts = [
        workout('a', '2026-12-02', {
          sets: [set(1, 200, 5, { isWarmup: true }), set(2, 300, 5, { isDone: false })],
        }),
      ];
      expect(build({ workouts }).records).toEqual([]);
    });

    it('la primera vez que se hace un ejercicio no es récord', () => {
      const workouts = [workout('a', '2026-12-02', { sets: [set(1, 100, 5), set(2, 120, 5)] })];
      expect(build({ workouts }).records).toEqual([]);
    });

    it('un entreno sin cerrar no da récords ni sirve de base', () => {
      const workouts = [
        workout('open', '2026-11-20', { closed: false, sets: [set(1, 200, 5)] }),
        workout('a', '2026-12-02', { sets: [set(1, 100, 5)] }),
        workout('b', '2026-12-04', { closed: false, sets: [set(1, 150, 5)] }),
      ];
      // Cerrados solo está 'a': es la primera vez, sin récord. 'b' sin cerrar no cuenta.
      expect(build({ workouts }).records).toEqual([]);
    });

    it('solo cuenta lo que supera lo anterior', () => {
      const workouts = [
        workout('a', '2026-11-20', { sets: [set(1, 80, 5)] }),
        workout('b', '2026-11-25', { sets: [set(1, 70, 5)] }),
        workout('c', '2026-12-02', { sets: [set(1, 90, 5)] }),
      ];
      const records = build({ workouts }).records;
      expect(records.length).toBeGreaterThan(0);
      expect(records.every((r) => r.workoutId === 'c')).toBe(true);
    });

    it('en peso corporal no se estima el RM, solo la carga añadida', () => {
      const workouts = [
        workout('p', '2026-11-20', { exerciseId: 'pullup', sets: [set(1, 5, 5)] }),
        workout('a', '2026-12-02', { exerciseId: 'pullup', sets: [set(1, 10, 5)] }),
      ];
      const records = build({ workouts }).records;
      expect(records.map((r) => [r.workoutId, r.kind])).toEqual([['a', 'maxWeight']]);
      expect(records[0]).toMatchObject({ exerciseName: 'Dominadas', valueKg: 10 });
    });

    it('con carga normal salen el peso máximo y el RM estimado', () => {
      const workouts = [
        workout('p', '2026-11-20', { sets: [set(1, 50, 5)] }),
        workout('a', '2026-12-02', { sets: [set(1, 100, 5)] }),
      ];
      const kinds = build({ workouts }).records.map((r) => r.kind);
      expect(kinds.sort()).toEqual(['estimatedRm', 'maxWeight']);
    });
  });

  describe('peso corporal', () => {
    const weights = [
      { measured_on: '2026-11-05', weight_kg: 82 },
      { measured_on: '2026-11-25', weight_kg: 80.5 },
      { measured_on: '2026-12-08', weight_kg: 79.8 },
    ];

    it('el último y su cambio en 4 semanas', () => {
      const summary = build({ health: { hasConsent: true, weights } });
      expect(summary.weight).toEqual({
        hasConsent: true,
        latest: { measuredOn: '2026-12-08', weightKg: 79.8 },
        changeKg: -2.2,
      });
    });

    it('sin consentimiento, ningún dato de peso', () => {
      const summary = build({ health: { hasConsent: false, weights } });
      expect(summary.weight).toEqual({ hasConsent: false });
      expect(JSON.stringify(summary)).not.toContain('79.8');
    });

    it('sin poder leerlo, se trata como sin consentimiento', () => {
      expect(build({ health: null }).weight).toEqual({ hasConsent: false });
    });

    it('con un solo peso, sin cambio', () => {
      const summary = build({
        health: { hasConsent: true, weights: [{ measured_on: '2026-12-08', weight_kg: 80 }] },
      });
      expect(summary.weight).toMatchObject({ latest: { weightKg: 80 }, changeKg: null });
    });
  });

  describe('notas', () => {
    it('las 5 más recientes, de entreno y del día, con su enlace al entreno', () => {
      const workouts = [
        workout('a', '2026-12-01', { note: 'Buen día', dayNote: 'Subí 2 kg' }),
        workout('b', '2026-12-03', { dayNote: 'Hombro molesto', exerciseId: 'pullup' }),
        workout('c', '2026-12-05', { note: '   ' }),
        workout('d', '2026-12-08', { note: 'Cansado' }),
        workout('e', '2026-11-20', { note: 'Vieja 1' }),
        workout('f', '2026-11-21', { note: 'Vieja 2' }),
      ];
      const notes = build({ workouts }).notes;
      expect(notes).toHaveLength(5);
      expect(notes[0]).toMatchObject({ kind: 'workout', workoutId: 'd', text: 'Cansado' });
      expect(notes[1]).toMatchObject({
        kind: 'day',
        workoutId: 'b',
        exerciseName: 'Dominadas',
        text: 'Hombro molesto',
      });
      expect(notes.some((n) => n.text.trim() === '')).toBe(false);
    });
  });

  it('las notas de un entreno sin cerrar no salen', () => {
    const workouts = [
      workout('a', '2026-12-02', { note: 'Cerrado', dayNote: 'Del día' }),
      workout('b', '2026-12-04', { closed: false, note: 'Sin cerrar', dayNote: 'Abierto' }),
    ];
    expect(
      build({ workouts })
        .notes.map((n) => n.text)
        .sort(),
    ).toEqual(['Cerrado', 'Del día']);
  });

  it('la racha usa el objetivo de la rutina', () => {
    const workouts = [
      workout('a', '2026-12-07'),
      workout('b', '2026-12-08'),
      workout('c', '2026-12-09'),
    ];
    expect(build({ workouts }).streak).toMatchObject({ current: 1, targetDays: 3 });
    expect(build({ workouts, program: null }).streak).toMatchObject({ current: 0, targetDays: 4 });
  });
});
