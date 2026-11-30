import { describe, expect, it } from 'vitest';

import { parseTrialSummary, trialSummarySchema } from './trial-summary-schema';

// Datos inventados.
const valid = {
  tenant_name: 'Iron Lab',
  contact_link: 'mailto:coach@example.com',
  trial_started_at: '2026-11-02T09:00:00.123456+00:00',
  trial_ends_at: '2026-11-12T09:00:00+00:00',
  purge_at: '2026-11-19T09:00:00+00:00',
  workouts: [
    {
      id: 'w1',
      performed_on: '2026-11-02',
      exercises: [
        {
          exercise_id: 'e1',
          library_key: 'back_squat',
          name: null,
          sets: [{ weight_kg: 100, reps: 5, is_warmup: false, is_done: true }],
        },
      ],
    },
  ],
  body_weights: [{ measured_on: '2026-11-02', weight_kg: 80.5 }],
};

describe('trialSummarySchema', () => {
  it('acepta la respuesta de get_trial_summary', () => {
    expect(parseTrialSummary(valid)).toEqual(valid);
    expect(trialSummarySchema.safeParse({ ...valid, contact_link: null }).success).toBe(true);
  });

  it('acepta purge_at null: sin el borrado automático (5.5) no hay fecha de borrado (D-5.4-6)', () => {
    expect(parseTrialSummary({ ...valid, purge_at: null }).purge_at).toBeNull();
  });

  it('rechaza un contacto que no es https, tel o mailto (D-fase5-13)', () => {
    for (const link of ['http://example.com', 'javascript:alert(1)', 'example.com']) {
      expect(trialSummarySchema.safeParse({ ...valid, contact_link: link }).success).toBe(false);
    }
  });

  it('rechaza fechas y pesos que no encajan', () => {
    expect(
      trialSummarySchema.safeParse({
        ...valid,
        body_weights: [{ measured_on: '02/11/2026', weight_kg: 80 }],
      }).success,
    ).toBe(false);
    expect(
      trialSummarySchema.safeParse({
        ...valid,
        body_weights: [{ measured_on: '2026-11-02', weight_kg: -1 }],
      }).success,
    ).toBe(false);
    expect(() => parseTrialSummary({})).toThrow();
  });
});
