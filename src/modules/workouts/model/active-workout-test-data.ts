import type { ProgramBlock, ProgramDay } from '@/modules/programs';

import { startWorkout } from './active-workout';

// Datos inventados que comparten los tests del entreno abierto.

const prescribed = {
  id: null,
  repsMin: 8,
  repsMax: 12,
  durationSeconds: null,
  distanceMeters: null,
  intensityType: 'rir' as const,
  intensityValue: 1,
  targetLoadKg: 40,
};

export const day: ProgramDay = {
  id: '00000000-0000-4000-8000-000000000010',
  dayNumber: 1,
  kind: 'training',
  name: 'Empuje',
  subtitle: null,
  place: null,
  exercises: [
    {
      id: '00000000-0000-4000-8000-000000000011',
      exerciseId: 'ex-bench',
      supersetGroup: null,
      restSeconds: 120,
      note: null,
      sets: [prescribed, prescribed, prescribed],
    },
    {
      id: '00000000-0000-4000-8000-000000000012',
      exerciseId: 'ex-plank',
      supersetGroup: null,
      restSeconds: null,
      note: 'Sin arquear',
      sets: [{ ...prescribed, repsMin: null, repsMax: null, durationSeconds: 45 }],
    },
    {
      id: null,
      exerciseId: 'ex-lunge',
      supersetGroup: null,
      restSeconds: null,
      note: null,
      sets: [prescribed],
    },
  ],
};

export const block: ProgramBlock = {
  id: 'block-1',
  name: null,
  cycleDays: 7,
  laps: null,
  days: [day],
};

export function workout() {
  let next = 0;
  return startWorkout({
    tenantId: 'tenant-1',
    programId: 'program-1',
    block,
    day,
    exerciseInfo: (id) => ({
      measurement: id === 'ex-plank' ? 'time' : 'weight_reps',
      isUnilateral: id === 'ex-lunge',
    }),
    now: '2026-11-16T08:00:00.000Z',
    newId: () => `id-${String((next += 1))}`,
  });
}
