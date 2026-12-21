import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { useAuth, useProfile } from '@/core/auth';
import { errorName, logger } from '@/core/lib';
import { useTenancy } from '@/core/tenancy';
import { loadExerciseMeasures, useExerciseOptions } from '@/modules/exercises';
import type { ProgramBlock, ProgramDay } from '@/modules/programs';

import { startWorkout } from '../model/active-workout';
import type { ActiveWorkout, ExerciseInfo } from '../model/active-workout';
import type { OfflineSnapshot } from '../model/offline-snapshot';
import { previousFor } from '../model/offline-snapshot';
import { snapshotQueryKey } from './offline-snapshot-api';
import { useActiveWorkout, useSaveActiveWorkout } from './useActiveWorkout';

/** No se puede empezar: falta saber cómo se mide algún ejercicio del día. */
export class MissingExerciseInfoError extends Error {
  constructor() {
    super('Missing exercise measurement info');
    this.name = 'MissingExerciseInfoError';
  }
}

/**
 * Cómo se mide cada ejercicio: de la lista de ejercicios del negocio y, si todavía no
 * ha llegado (sin conexión), de la copia guardada con la rutina.
 */
export function useExerciseInfo() {
  const options = useExerciseOptions();
  const { user } = useAuth();
  const { tenant } = useTenancy();
  const queryClient = useQueryClient();
  const snapshot =
    user === null || tenant === null
      ? undefined
      : queryClient.getQueryData<OfflineSnapshot>(snapshotQueryKey(user.id, tenant.id));
  const known = (exerciseId: string): ExerciseInfo | null => {
    const option = options.byId.get(exerciseId);
    if (option !== undefined) {
      return { measurement: option.measurement, isUnilateral: option.isUnilateral };
    }
    const saved = snapshot?.exercises.find((exercise) => exercise.exerciseId === exerciseId);
    return saved === undefined
      ? null
      : { measurement: saved.measurement, isUnilateral: saved.isUnilateral };
  };
  return {
    // Sin conexión la lista no llega: con la copia guardada no hace falta esperarla.
    isPending: options.isPending && (snapshot?.exercises.length ?? 0) === 0,
    isError: options.isError,
    /** Si no se conoce (no debería pasar al empezar), el valor por defecto de siempre. */
    exerciseInfo: (exerciseId: string): ExerciseInfo =>
      known(exerciseId) ?? { measurement: 'weight_reps', isUnilateral: false },
    /** Lo que se sabe de un ejercicio, o `null` si falta. */
    knownInfo: known,
  };
}

/** Una petición que no responde no deja el botón esperando para siempre. */
function withTimeout<T>(promise: Promise<T>, ms = 8_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('timeout'));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error('failed'));
      },
    );
  });
}

/**
 * Empieza el entreno de un día (D-119). Si ya hay uno abierto, no empieza
 * otro: devuelve el abierto (un solo entreno a la vez).
 */
export function useStartWorkout() {
  const { user } = useAuth();
  const profile = useProfile().data;
  const { tenant } = useTenancy();
  const queryClient = useQueryClient();
  const active = useActiveWorkout();
  const save = useSaveActiveWorkout();
  const { exerciseInfo, knownInfo, isPending: infoPending } = useExerciseInfo();
  // Un solo "empezar" a la vez: un segundo toque mientras tanto no monta otro entreno.
  const starting = useRef(false);
  const [isStarting, setIsStarting] = useState(false);

  const start = async (
    programId: string,
    block: ProgramBlock,
    day: ProgramDay,
  ): Promise<ActiveWorkout | null> => {
    if (starting.current) {
      return null;
    }
    starting.current = true;
    setIsStarting(true);
    try {
      return await startOnce(programId, block, day);
    } finally {
      starting.current = false;
      setIsStarting(false);
    }
  };

  const startOnce = async (
    programId: string,
    block: ProgramBlock,
    day: ProgramDay,
  ): Promise<ActiveWorkout | null> => {
    if (tenant === null) {
      return null;
    }
    if (active.data) {
      return active.data;
    }
    // Si de algún ejercicio del día no se sabe cómo se mide, se intenta traer ahora (con red);
    // si sigue faltando, no se empieza: un ejercicio por tiempo o unilateral montado como
    // "peso y repeticiones" haría que el servidor rechazase el entreno entero.
    const fetched = new Map<string, ExerciseInfo>();
    const infoOf = (exerciseId: string) => knownInfo(exerciseId) ?? fetched.get(exerciseId) ?? null;
    // Sin red no se intenta: la consulta se quedaría en pausa sin fallar ni avisar.
    if (
      onlineManager.isOnline() &&
      day.exercises.some((exercise) => infoOf(exercise.exerciseId) === null)
    ) {
      try {
        for (const measure of await withTimeout(loadExerciseMeasures(queryClient, tenant.id))) {
          fetched.set(measure.exerciseId, {
            measurement: measure.measurement,
            isUnilateral: measure.isUnilateral,
          });
        }
      } catch (error) {
        logger.warn('Could not load the exercise measures', { errorName: errorName(error) });
      }
    }
    if (day.exercises.some((exercise) => infoOf(exercise.exerciseId) === null)) {
      throw new MissingExerciseInfoError();
    }
    const snapshot =
      user === null
        ? undefined
        : queryClient.getQueryData<OfflineSnapshot>(snapshotQueryKey(user.id, tenant.id));
    const warmupEnabled = profile?.warmupSetsEnabled ?? false;
    const workout = startWorkout({
      tenantId: tenant.id,
      programId,
      block,
      day,
      exerciseInfo: (exerciseId) => infoOf(exerciseId) ?? exerciseInfo(exerciseId),
      previousWarmupCount: (exerciseId) => {
        if (!warmupEnabled || snapshot === undefined) {
          return 0;
        }
        const prev = previousFor(snapshot, exerciseId, day.dayNumber);
        if (prev === null || prev.dayNumber !== day.dayNumber) {
          return 0;
        }
        return prev.sets.filter((s) => s.isWarmup).length;
      },
      now: new Date().toISOString(),
      newId: () => crypto.randomUUID(),
    });
    await save.mutateAsync(workout);
    return workout;
  };

  return {
    start,
    isReady: active.isSuccess && !infoPending,
    isPending: save.isPending || isStarting,
  };
}
