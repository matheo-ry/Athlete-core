import { z } from 'zod';

// Esquemas de lo que llega de Supabase: se valida en la frontera (AGENTS §4).
export const rawWorkoutSetSchema = z.object({
  id: z.string(),
  set_number: z.number().int(),
  side: z.string(),
  weight_kg: z.number().nullable(),
  reps: z.number().int().nullable(),
  duration_seconds: z.number().int().nullable(),
  distance_meters: z.number().nullable(),
  intensity_type: z.string().nullable(),
  intensity_value: z.number().nullable(),
  is_warmup: z.boolean().optional(),
  is_done: z.boolean(),
  recorded_at: z.string(),
});
export type RawWorkoutSet = z.infer<typeof rawWorkoutSetSchema>;

export const rawWorkoutExerciseSchema = z.object({
  id: z.string(),
  exercise_id: z.string(),
  replaces_exercise_id: z.string().nullable(),
  day_note: z.string().nullable(),
  is_skipped: z.boolean(),
  position: z.number().int(),
  workout_sets: z.array(rawWorkoutSetSchema),
});
export type RawWorkoutExercise = z.infer<typeof rawWorkoutExerciseSchema>;

export const rawWorkoutSchema = z.object({
  id: z.string(),
  performed_on: z.string(),
  started_at: z.string(),
  closed_at: z.string().nullable(),
  day_number: z.number().int(),
  program_id: z.string().nullable(),
  programs: z.object({ id: z.string(), name: z.string() }).nullable().optional(),
  workout_exercises: z.array(rawWorkoutExerciseSchema),
});
export type RawWorkout = z.infer<typeof rawWorkoutSchema>;
