import { z } from 'zod';

// El entreno abierto, tal como vive en el móvil mientras se entrena (D-118,
// D-119, D-120). Cada cambio se guarda al instante y va a la cola de subida
// con `sync_workout` (D-138). Lógica pura.

const jsonSchema = z.json();

/** Un valor que se puede pasar a JSON: lo que acepta la cola de subida. */
export type JsonValue = z.infer<typeof jsonSchema>;

/** Los unilaterales se apuntan por lado (D-121); el resto, sin lado. */
export const sideSchema = z.enum(['none', 'right', 'left']);

export type Side = z.infer<typeof sideSchema>;

const activeSetSchema = z.object({
  id: z.string(),
  setNumber: z.number().int().min(1).max(10),
  /** Lo guardado antes del PR 3.8 no trae lado: sin lado. */
  side: sideSchema.default('none'),
  weightKg: z.number().nullable(),
  reps: z.number().int().nullable(),
  durationSeconds: z.number().int().nullable(),
  distanceMeters: z.number().int().nullable(),
  intensityType: z.enum(['rir', 'rpe', 'failure']).nullable(),
  intensityValue: z.number().nullable(),
  isDone: z.boolean(),
  isExtra: z.boolean(),
  isWarmup: z.boolean().optional(),
  /** Vacío = no se ha tocado: no se sube. */
  recordedAt: z.string().nullable(),
});

export type ActiveSet = z.infer<typeof activeSetSchema>;

const activeExerciseSchema = z.object({
  id: z.string(),
  position: z.number().int().min(1),
  exerciseId: z.string(),
  programDayExerciseId: z.string().nullable(),
  measurement: z.enum(['weight_reps', 'bodyweight_reps', 'time', 'distance']),
  isUnilateral: z.boolean(),
  supersetGroup: z.number().int().nullable(),
  restSeconds: z.number().int().nullable(),
  coachNote: z.string().nullable(),
  /** Nota del día que apunta el cliente al entrenar (D-122). */
  dayNote: z.string().nullable().default(null),
  /** Lo prescrito, tal cual, para que el historial no cambie si el coach edita la rutina. */
  prescribedSets: z.array(jsonSchema),
  /** "Saltar ejercicio" (D-122): no cuenta para cerrar el entreno. */
  isSkipped: z.boolean().default(false),
  /** El ejercicio de la rutina, si hoy se hizo otro en su lugar ("Cambiar ejercicio", D-122). */
  replacesExerciseId: z.string().nullable().default(null),
  changedAt: z.string(),
  sets: z.array(activeSetSchema),
});

export type ActiveExercise = z.infer<typeof activeExerciseSchema>;

export const activeWorkoutSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  programId: z.string(),
  blockId: z.string().nullable(),
  programDayId: z.string().nullable(),
  dayNumber: z.number().int().min(1),
  startedAt: z.string(),
  lastChangedAt: z.string(),
  /** Vacío mientras está abierto. */
  closedAt: z.string().nullable(),
  /** Por qué se cerró (D-119); los guardados antes del PR 3.6 no lo traen. */
  closeReason: z.enum(['manual', 'completed', 'timeout']).nullable().default(null),
  /** Desde cuándo lo tiene este móvil, si lo tomó con "Seguir aquí" (D-124). */
  deviceSince: z.string().nullable().default(null),
  /** El último ejercicio que se tocó (D-119). */
  lastExercise: z.number().int().min(1),
  /** Nota final del entreno entero; dato de salud (D-ideas-10, D-126). */
  note: z.string().nullable().default(null),
  exercises: z.array(activeExerciseSchema),
});

export type ActiveWorkout = z.infer<typeof activeWorkoutSchema>;
export type CloseReason = NonNullable<ActiveWorkout['closeReason']>;
