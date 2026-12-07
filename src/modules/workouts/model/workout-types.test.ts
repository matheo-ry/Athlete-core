import { describe, expect, it } from 'vitest';

import { workoutSetSchema } from './workout-types';

const UUID = '00000000-0000-4000-8000-000000000001';

const validSet = {
  id: UUID,
  workout_exercise_id: UUID,
  set_number: 1,
  side: 'none',
  weight_kg: 80,
  reps: 8,
  duration_seconds: null,
  distance_meters: null,
  intensity_type: 'rir',
  intensity_value: 1,
  is_done: true,
  is_extra: false,
  recorded_at: '2026-11-17T18:00:00Z',
};

describe('workoutSetSchema (frontera con Supabase)', () => {
  it('acepta una serie válida', () => {
    expect(workoutSetSchema.safeParse(validSet).success).toBe(true);
  });

  it('rechaza un uuid mal formado', () => {
    expect(workoutSetSchema.safeParse({ ...validSet, id: 'no-es-uuid' }).success).toBe(false);
  });

  it('rechaza set_number 0 y un lado desconocido', () => {
    expect(workoutSetSchema.safeParse({ ...validSet, set_number: 0 }).success).toBe(false);
    expect(workoutSetSchema.safeParse({ ...validSet, side: 'centro' }).success).toBe(false);
  });
});
