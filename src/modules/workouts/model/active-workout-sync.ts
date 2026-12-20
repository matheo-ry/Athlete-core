import { localToday } from '@/modules/programs';

import type { ActiveExercise, ActiveSet, ActiveWorkout, JsonValue } from './active-workout-schema';

/** Lo que espera `sync_workout` (migración 18). */
export function toSyncPayload(
  workout: ActiveWorkout,
  deviceId: string | null = null,
): { [key: string]: JsonValue } {
  return {
    id: workout.id,
    program_id: workout.programId,
    block_id: workout.blockId,
    program_day_id: workout.programDayId,
    day_number: workout.dayNumber,
    // La fecha del entreno es la del último dato cambiado, en la zona del móvil (D-119).
    performed_on: localToday(new Date(workout.lastChangedAt)),
    started_at: workout.startedAt,
    last_changed_at: workout.lastChangedAt,
    closed_at: workout.closedAt,
    close_reason: workout.closedAt === null ? null : (workout.closeReason ?? 'manual'),
    device_id: deviceId,
    device_since: workout.deviceSince ?? workout.startedAt,
    note: workout.note,
    exercises: workout.exercises.map((exercise) => ({
      id: exercise.id,
      position: exercise.position,
      exercise_id: exercise.exerciseId,
      program_day_exercise_id: exercise.programDayExerciseId,
      superset_group: exercise.supersetGroup,
      prescribed_sets: exercise.prescribedSets,
      prescribed_rest_seconds: exercise.restSeconds,
      coach_note: exercise.coachNote,
      day_note: exercise.dayNote,
      is_skipped: exercise.isSkipped,
      replaces_exercise_id: exercise.replacesExerciseId,
      changed_at: exercise.changedAt,
      // Un ejercicio saltado no sube series; al deshacerlo, vuelven con su fecha.
      sets: exercise.isSkipped
        ? []
        : exercise.sets
            .filter((set) => set.recordedAt !== null)
            .map((set) => setPayload(exercise, set)),
    })),
  };
}

function setPayload(exercise: ActiveExercise, set: ActiveSet): { [key: string]: JsonValue } {
  const byWeight =
    exercise.measurement === 'weight_reps' || exercise.measurement === 'bodyweight_reps';
  return {
    id: set.id,
    set_number: set.setNumber,
    side: set.isWarmup ? 'none' : set.side,
    // Solo lo que casa con la forma de medir (D-072): la base de datos rechaza el resto.
    weight_kg: byWeight ? set.weightKg : null,
    reps: byWeight ? set.reps : null,
    duration_seconds: exercise.measurement === 'time' ? set.durationSeconds : null,
    distance_meters: exercise.measurement === 'distance' ? set.distanceMeters : null,
    intensity_type: set.isWarmup ? null : set.intensityType,
    intensity_value: set.isWarmup || set.intensityType === 'failure' ? null : set.intensityValue,
    is_extra: set.isWarmup ? false : set.isExtra,
    is_warmup: Boolean(set.isWarmup),
    is_done: set.isDone,
    recorded_at: set.recordedAt,
  };
}
