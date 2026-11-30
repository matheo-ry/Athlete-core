import { z } from 'zod';

// Lo que devuelve `get_trial_summary(p_tenant_id)` (PR 5.4) como jsonb: los datos de
// quien está o estuvo en prueba, solo los suyos (D-fase5-12). El 5.4 todavía no existe:
// esta forma es el contrato que debe seguir (D-5.6-1). Llega de Supabase, así que se
// valida siempre antes de usarla. Pesos en kg (AGENTS §4).

// D-fase5-13: el contacto del coach empieza por https://, tel: o mailto:.
const contactLinkSchema = z
  .string()
  .max(200)
  .regex(/^(https:\/\/|tel:|mailto:)/u);

export const trialSetSchema = z.object({
  weight_kg: z.number().nonnegative().nullable(),
  reps: z.number().int().nonnegative().nullable(),
  is_warmup: z.boolean(),
  is_done: z.boolean(),
});

export const trialExerciseSchema = z.object({
  exercise_id: z.string().min(1),
  /** Ejercicio de la biblioteca: la pantalla traduce su nombre. */
  library_key: z.string().nullable(),
  /** Ejercicio propio del coach: su nombre tal cual. */
  name: z.string().nullable(),
  sets: z.array(trialSetSchema),
});

export const trialWorkoutSchema = z.object({
  id: z.string().min(1),
  performed_on: z.iso.date(),
  exercises: z.array(trialExerciseSchema),
});

export const trialBodyWeightSchema = z.object({
  measured_on: z.iso.date(),
  weight_kg: z.number().positive(),
});

export const trialSummarySchema = z.object({
  tenant_name: z.string().min(1),
  contact_link: contactLinkSchema.nullable(),
  trial_started_at: z.iso.datetime({ offset: true }),
  trial_ends_at: z.iso.datetime({ offset: true }),
  /**
   * Cuándo se borran sus datos si no contrata. null mientras no exista el borrado
   * automático (5.5): entonces no se promete ninguna fecha (D-5.4-6).
   */
  purge_at: z.iso.datetime({ offset: true }).nullable(),
  workouts: z.array(trialWorkoutSchema),
  body_weights: z.array(trialBodyWeightSchema),
});

export type TrialSet = z.infer<typeof trialSetSchema>;

export type TrialExercise = z.infer<typeof trialExerciseSchema>;

export type TrialWorkout = z.infer<typeof trialWorkoutSchema>;

export type TrialBodyWeight = z.infer<typeof trialBodyWeightSchema>;

export type TrialSummaryData = z.infer<typeof trialSummarySchema>;

/** Valida la respuesta de `get_trial_summary`; lanza un ZodError si no encaja. */
export function parseTrialSummary(raw: unknown): TrialSummaryData {
  return trialSummarySchema.parse(raw);
}
