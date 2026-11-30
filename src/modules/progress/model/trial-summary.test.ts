import { describe, expect, it } from 'vitest';

import { buildTrialSummary } from './trial-summary';
import type { TrialSet, TrialSummaryData, TrialWorkout } from './trial-summary-schema';

// Datos inventados: una prueba de 10 días que empieza el lunes 2 de noviembre.
const SQUAT = 'exercise-squat';
const BENCH = 'exercise-bench';

function set(weight: number, reps: number, extra: Partial<TrialSet> = {}): TrialSet {
  return { weight_kg: weight, reps, is_warmup: false, is_done: true, ...extra };
}

function workout(id: string, date: string, entries: [string, TrialSet[]][]): TrialWorkout {
  return {
    id,
    performed_on: date,
    exercises: entries.map(([exerciseId, sets]) => ({
      exercise_id: exerciseId,
      library_key: exerciseId === SQUAT ? 'back_squat' : null,
      name: exerciseId === SQUAT ? null : 'Press banca del coach',
      sets,
    })),
  };
}

function trial(workouts: TrialWorkout[], bodyWeights: [string, number][] = []): TrialSummaryData {
  return {
    tenant_name: 'Iron Lab',
    contact_link: 'https://example.com/iron-lab',
    trial_started_at: '2026-11-02T09:00:00+00:00',
    trial_ends_at: '2026-11-12T09:00:00+00:00',
    purge_at: '2026-11-19T09:00:00+00:00',
    workouts,
    body_weights: bodyWeights.map(([date, kg]) => ({ measured_on: date, weight_kg: kg })),
  };
}

describe('buildTrialSummary', () => {
  it('criterio 1: un solo entreno da resumen y ninguna proyección', () => {
    const summary = buildTrialSummary(
      trial(
        [workout('w1', '2026-11-02', [[SQUAT, [set(100, 5), set(100, 5)]]])],
        [['2026-11-02', 80]],
      ),
    );
    expect(summary.totalVolumeKg).toBe(1000);
    expect(summary.daysTrained).toBe(1);
    expect(summary.exercises).toHaveLength(1);
    expect(summary.exercises[0]?.projection).toBeNull();
    expect(summary.mostImproved).toBeNull();
    expect(summary.bodyWeight).toEqual({ firstKg: 80, lastKg: 80, changeKg: 0, projection: null });
  });

  it('criterio 2: sentadilla 100 → 110 kg en una semana no se proyecta por encima de 110 × 1,10', () => {
    const summary = buildTrialSummary(
      trial([
        workout('w1', '2026-11-02', [[SQUAT, [set(100, 5)]]]),
        workout('w2', '2026-11-09', [[SQUAT, [set(110, 5)]]]),
      ]),
    );
    const squat = summary.exercises.find((e) => e.exerciseId === SQUAT);
    expect(squat?.improvementKg).toBe(10);
    expect(squat?.improvementRatio).toBeCloseTo(0.1);
    expect(squat?.projection?.fromValue).toBe(110);
    expect(squat?.projection?.projectedValue).toBeLessThanOrEqual(110 * 1.1);
    expect(squat?.projection?.projectedValue).toBeCloseTo(121);
    expect(squat?.projection?.isCapped).toBe(true);
    expect(summary.mostImproved?.exerciseId).toBe(SQUAT);
  });

  it('criterio 3: un calentamiento de 140 kg no cambia nada', () => {
    const base = [
      workout('w1', '2026-11-02', [[SQUAT, [set(100, 5)]]]),
      workout('w2', '2026-11-09', [[SQUAT, [set(110, 5)]]]),
    ];
    const withWarmup = [
      workout('w1', '2026-11-02', [[SQUAT, [set(140, 3, { is_warmup: true }), set(100, 5)]]]),
      workout('w2', '2026-11-09', [[SQUAT, [set(110, 5)]]]),
    ];
    expect(buildTrialSummary(trial(withWarmup))).toEqual(buildTrialSummary(trial(base)));
  });

  it('kilos por semana desde el inicio de la prueba, con las semanas vacías', () => {
    const summary = buildTrialSummary(
      trial([
        workout('w1', '2026-11-02', [
          [SQUAT, [set(100, 5)]],
          [BENCH, [set(60, 10)]],
        ]),
        workout('w2', '2026-11-04', [[BENCH, [set(62.5, 8)]]]),
      ]),
    );
    expect(summary.volumeByWeek).toEqual([
      { week: 1, volumeKg: 1600 },
      { week: 2, volumeKg: 0 },
    ]);
    expect(summary.totalVolumeKg).toBe(1600);
    expect(summary.daysTrained).toBe(2);
  });

  it('no cuenta series sin hacer ni días solo con calentamiento', () => {
    const summary = buildTrialSummary(
      trial([
        workout('w1', '2026-11-02', [[SQUAT, [set(100, 5, { is_done: false })]]]),
        workout('w2', '2026-11-03', [[SQUAT, [set(60, 10, { is_warmup: true })]]]),
      ]),
    );
    expect(summary.totalVolumeKg).toBe(0);
    expect(summary.daysTrained).toBe(0);
    expect(summary.exercises).toEqual([]);
  });

  it('el que más mejora es el de más porcentaje; si nadie mejora, ninguno', () => {
    const improving = buildTrialSummary(
      trial([
        workout('w1', '2026-11-02', [
          [SQUAT, [set(100, 5)]],
          [BENCH, [set(50, 5)]],
        ]),
        workout('w2', '2026-11-06', [
          [SQUAT, [set(105, 5)]],
          [BENCH, [set(55, 5)]],
        ]),
      ]),
    );
    expect(improving.mostImproved?.exerciseId).toBe(BENCH);

    const flat = buildTrialSummary(
      trial([
        workout('w1', '2026-11-02', [[SQUAT, [set(100, 5)]]]),
        workout('w2', '2026-11-06', [[SQUAT, [set(95, 5)]]]),
      ]),
    );
    expect(flat.mostImproved).toBeNull();
    expect(flat.exercises[0]?.projection?.projectedValue).toBe(95);
  });

  it('peso corporal con dos registros: proyecta bajadas, con tope del 10 %', () => {
    const summary = buildTrialSummary(
      trial(
        [],
        [
          ['2026-11-02', 90],
          ['2026-11-09', 85],
        ],
      ),
    );
    expect(summary.bodyWeight?.changeKg).toBe(-5);
    expect(summary.bodyWeight?.projection?.projectedValue).toBeCloseTo(76.5);
    expect(summary.daysTrained).toBe(0);
    expect(summary.volumeByWeek).toHaveLength(2);
  });

  it('sin pesos corporales no hay tendencia', () => {
    expect(buildTrialSummary(trial([])).bodyWeight).toBeNull();
  });
});
