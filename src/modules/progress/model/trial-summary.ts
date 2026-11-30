// Resumen de la prueba gratuita para la pantalla de cierre (5.8): kilos levantados,
// días entrenados, el ejercicio que más mejoró y las proyecciones prudentes
// (D-ideas-9, D-fase5-15). Funciones puras, sin React ni i18n. Pesos en kg: la
// pantalla convierte con core/lib/units.

import { daysBetween, projectFourWeeks } from './trial-projection';
import type { DatedValue, Projection } from './trial-projection';
import type { TrialExercise, TrialSet, TrialSummaryData } from './trial-summary-schema';

const DAYS_PER_WEEK = 7;

export interface WeekVolume {
  /** 1 = la primera semana de la prueba. */
  week: number;
  volumeKg: number;
}

export interface ExerciseTrialProgress {
  exerciseId: string;
  libraryKey: string | null;
  name: string | null;
  /** Mejor peso (kg) de cada día que se hizo, en orden. */
  sessions: DatedValue[];
  firstKg: number;
  lastKg: number;
  improvementKg: number;
  /** Mejora en tanto por uno (0,1 = 10 %); 0 si solo hay un día. */
  improvementRatio: number;
  projection: Projection | null;
}

export interface BodyWeightTrend {
  firstKg: number;
  lastKg: number;
  changeKg: number;
  projection: Projection | null;
}

export interface TrialSummary {
  totalVolumeKg: number;
  volumeByWeek: WeekVolume[];
  daysTrained: number;
  exercises: ExerciseTrialProgress[];
  /** El ejercicio con más mejora (en %), o null si ninguno mejoró. */
  mostImproved: ExerciseTrialProgress | null;
  /** null si hay menos de un registro de peso corporal. */
  bodyWeight: BodyWeightTrend | null;
}

/** Series que cuentan: hechas y que no son de calentamiento (D-ideas-2). */
function workingSets(exercise: TrialExercise): TrialSet[] {
  return exercise.sets.filter((set) => set.is_done && !set.is_warmup);
}

function setVolumeKg(set: TrialSet): number {
  return (set.weight_kg ?? 0) * (set.reps ?? 0);
}

// Evita arrastrar errores de coma flotante al sumar pesos con decimales.
function roundKg(value: number): number {
  return Math.round(value * 100) / 100;
}

function isoDate(datetime: string): string {
  return datetime.slice(0, 10);
}

function weekCount(data: TrialSummaryData): number {
  const days = daysBetween(isoDate(data.trial_started_at), isoDate(data.trial_ends_at));
  return Math.max(1, Math.ceil(days / DAYS_PER_WEEK));
}

function computeVolumeByWeek(data: TrialSummaryData): WeekVolume[] {
  const start = isoDate(data.trial_started_at);
  const weeks = Array.from({ length: weekCount(data) }, (_, i) => ({ week: i + 1, volumeKg: 0 }));
  for (const workout of data.workouts) {
    const index = Math.max(0, Math.floor(daysBetween(start, workout.performed_on) / DAYS_PER_WEEK));
    while (weeks.length <= index) weeks.push({ week: weeks.length + 1, volumeKg: 0 });
    const bucket = weeks[index];
    if (!bucket) continue;
    for (const exercise of workout.exercises) {
      for (const set of workingSets(exercise)) bucket.volumeKg += setVolumeKg(set);
    }
  }
  return weeks.map((w) => ({ ...w, volumeKg: roundKg(w.volumeKg) }));
}

function computeDaysTrained(data: TrialSummaryData): number {
  const days = new Set<string>();
  for (const workout of data.workouts) {
    if (workout.exercises.some((exercise) => workingSets(exercise).length > 0)) {
      days.add(workout.performed_on);
    }
  }
  return days.size;
}

/** Mejor peso de cada día por ejercicio, solo con series con peso y repeticiones. */
function collectSessions(data: TrialSummaryData): Map<string, ExerciseTrialProgress> {
  const byExercise = new Map<string, ExerciseTrialProgress>();
  const ordered = [...data.workouts].sort((a, b) => a.performed_on.localeCompare(b.performed_on));
  for (const workout of ordered) {
    for (const exercise of workout.exercises) {
      const weights = workingSets(exercise)
        .filter((set) => (set.weight_kg ?? 0) > 0 && (set.reps ?? 0) > 0)
        .map((set) => set.weight_kg ?? 0);
      if (weights.length === 0) continue;
      const best = Math.max(...weights);
      const entry = byExercise.get(exercise.exercise_id) ?? emptyProgress(exercise);
      const sameDay = entry.sessions.find((s) => s.date === workout.performed_on);
      if (sameDay) {
        sameDay.value = Math.max(sameDay.value, best);
      } else {
        entry.sessions.push({ date: workout.performed_on, value: best });
      }
      byExercise.set(exercise.exercise_id, entry);
    }
  }
  return byExercise;
}

function emptyProgress(exercise: TrialExercise): ExerciseTrialProgress {
  return {
    exerciseId: exercise.exercise_id,
    libraryKey: exercise.library_key,
    name: exercise.name,
    sessions: [],
    firstKg: 0,
    lastKg: 0,
    improvementKg: 0,
    improvementRatio: 0,
    projection: null,
  };
}

function withTrend(entry: ExerciseTrialProgress): ExerciseTrialProgress {
  const firstKg = entry.sessions[0]?.value ?? 0;
  const lastKg = entry.sessions[entry.sessions.length - 1]?.value ?? 0;
  const improvementKg = roundKg(lastKg - firstKg);
  return {
    ...entry,
    firstKg,
    lastKg,
    improvementKg,
    improvementRatio: firstKg > 0 ? improvementKg / firstKg : 0,
    projection: projectFourWeeks(entry.sessions, { allowDecline: false }),
  };
}

function pickMostImproved(
  exercises: readonly ExerciseTrialProgress[],
): ExerciseTrialProgress | null {
  let best: ExerciseTrialProgress | null = null;
  for (const exercise of exercises) {
    if (exercise.improvementKg <= 0) continue;
    if (!best || exercise.improvementRatio > best.improvementRatio) best = exercise;
  }
  return best;
}

function computeBodyWeight(data: TrialSummaryData): BodyWeightTrend | null {
  const points = data.body_weights
    .map((w) => ({ date: w.measured_on, value: w.weight_kg }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;
  return {
    firstKg: first.value,
    lastKg: last.value,
    changeKg: roundKg(last.value - first.value),
    projection: projectFourWeeks(points, { allowDecline: true }),
  };
}

export function buildTrialSummary(data: TrialSummaryData): TrialSummary {
  const volumeByWeek = computeVolumeByWeek(data);
  const exercises = [...collectSessions(data).values()].map(withTrend);
  return {
    totalVolumeKg: roundKg(volumeByWeek.reduce((sum, w) => sum + w.volumeKg, 0)),
    volumeByWeek,
    daysTrained: computeDaysTrained(data),
    exercises,
    mostImproved: pickMostImproved(exercises),
    bodyWeight: computeBodyWeight(data),
  };
}
