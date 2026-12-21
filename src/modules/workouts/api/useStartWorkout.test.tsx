import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { block, day } from '../model/active-workout-test-data';
import type { OfflineSnapshot } from '../model/offline-snapshot';
import { snapshotQueryKey } from './offline-snapshot-api';
import { MissingExerciseInfoError, useStartWorkout } from './useStartWorkout';

// Empezar un entreno necesita saber cómo se mide cada ejercicio: si falta (sin conexión y sin
// copia), no se empieza en vez de montarlo como "peso y repeticiones".

const mocks = vi.hoisted(() => ({
  options: new Map<string, { measurement: string; isUnilateral: boolean }>(),
  loadMeasures: vi.fn(),
  save: vi.fn(),
}));

vi.mock('@/core/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' } }),
  useProfile: () => ({ data: { warmupSetsEnabled: false } }),
}));
vi.mock('@/core/tenancy', () => ({
  useTenancy: () => ({ tenant: { id: 'tenant-1', name: 'Iron' } }),
}));
vi.mock('@/modules/exercises', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useExerciseOptions: () => ({ byId: mocks.options, isPending: false, isError: false }),
  loadExerciseMeasures: mocks.loadMeasures,
}));
vi.mock('./useActiveWorkout', () => ({
  useActiveWorkout: () => ({ data: null, isSuccess: true }),
  useSaveActiveWorkout: () => ({
    mutateAsync: mocks.save,
    isPending: false,
  }),
}));

const SNAPSHOT: OfflineSnapshot = {
  tenantId: 'tenant-1',
  savedAt: '2026-11-17T08:00:00Z',
  current: null,
  previous: [],
  exercises: [
    { exerciseId: 'ex-bench', measurement: 'weight_reps', isUnilateral: false },
    { exerciseId: 'ex-plank', measurement: 'time', isUnilateral: false },
    { exerciseId: 'ex-lunge', measurement: 'weight_reps', isUnilateral: true },
  ],
};

function setup(snapshot?: OfflineSnapshot) {
  const client = new QueryClient();
  if (snapshot !== undefined) {
    client.setQueryData(snapshotQueryKey('u1', 'tenant-1'), snapshot);
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useStartWorkout(), { wrapper }).result;
}

describe('useStartWorkout · cómo se mide cada ejercicio', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    vi.clearAllMocks();
    mocks.options.clear();
    mocks.save.mockResolvedValue(undefined);
    mocks.loadMeasures.mockRejectedValue(new Error('offline'));
  });

  it('sin conexión y sin copia con ese ejercicio, no empieza (no lo monta como peso y repeticiones)', async () => {
    const result = setup();
    await expect(result.current.start('program-1', block, day)).rejects.toBeInstanceOf(
      MissingExerciseInfoError,
    );
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it('con la copia guardada, el ejercicio por tiempo y el unilateral salen bien', async () => {
    const result = setup(SNAPSHOT);
    await result.current.start('program-1', block, day);

    const started = mocks.save.mock.calls[0]?.[0] as {
      exercises: { exerciseId: string; measurement: string; isUnilateral: boolean }[];
    };
    const byId = new Map(started.exercises.map((exercise) => [exercise.exerciseId, exercise]));
    expect(byId.get('ex-plank')).toMatchObject({ measurement: 'time' });
    expect(byId.get('ex-lunge')).toMatchObject({ isUnilateral: true });
  });

  it('sin red, no espera a una consulta en pausa: avisa al momento y no llama', async () => {
    onlineManager.setOnline(false);
    // Con TanStack sin red la consulta ni falla ni responde: se queda en pausa.
    mocks.loadMeasures.mockReturnValue(new Promise(() => undefined));
    const result = setup();

    await expect(result.current.start('program-1', block, day)).rejects.toBeInstanceOf(
      MissingExerciseInfoError,
    );

    expect(mocks.loadMeasures).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it('un segundo toque mientras se empieza no monta otro entreno', async () => {
    let release: (value: unknown) => void = () => undefined;
    mocks.loadMeasures.mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const result = setup();

    const first = result.current.start('program-1', block, day);
    const second = result.current.start('program-1', block, day);
    release(SNAPSHOT.exercises);

    expect(await second).toBeNull();
    expect(await first).not.toBeNull();
    expect(mocks.save).toHaveBeenCalledTimes(1);
  });

  it('con conexión, trae lo que falta y empieza', async () => {
    mocks.loadMeasures.mockResolvedValue(SNAPSHOT.exercises);
    const result = setup();
    await result.current.start('program-1', block, day);

    expect(mocks.loadMeasures).toHaveBeenCalledTimes(1);
    expect(mocks.save).toHaveBeenCalledTimes(1);
  });
});
