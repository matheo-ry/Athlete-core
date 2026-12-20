import type { Measurement } from '@/modules/exercises';
import type { ProgramBlock, ProgramDay } from '@/modules/programs';

import type { ActiveWorkout } from './active-workout-schema';
import { MAX_WARMUP_SETS, emptySet, emptySets } from './active-workout-sets';

export interface ExerciseInfo {
  measurement: Measurement;
  isUnilateral: boolean;
}

export interface StartInput {
  tenantId: string;
  programId: string;
  block: ProgramBlock;
  day: ProgramDay;
  exerciseInfo: (exerciseId: string) => ExerciseInfo;
  previousWarmupCount?: (exerciseId: string) => number;
  now: string;
  newId: () => string;
}
/** Un entreno nuevo del día, con sus series prescritas vacías (D-119). */
export function startWorkout(input: StartInput): ActiveWorkout {
  const { day, now, newId } = input;
  return {
    id: newId(),
    tenantId: input.tenantId,
    programId: input.programId,
    blockId: input.block.id,
    programDayId: day.id,
    dayNumber: day.dayNumber,
    startedAt: now,
    lastChangedAt: now,
    closedAt: null,
    closeReason: null,
    deviceSince: null,
    lastExercise: 1,
    note: null,
    exercises: day.exercises.map((item, index) => {
      const info = input.exerciseInfo(item.exerciseId);
      const warmupCount = Math.min(
        MAX_WARMUP_SETS,
        Math.max(0, input.previousWarmupCount?.(item.exerciseId) ?? 0),
      );
      const warmups = Array.from({ length: warmupCount }, (_, wIndex) =>
        emptySet(newId(), wIndex + 1, false, 'none', true),
      );
      return {
        id: newId(),
        position: index + 1,
        exerciseId: item.exerciseId,
        programDayExerciseId: item.id,
        ...info,
        supersetGroup: item.supersetGroup,
        restSeconds: item.restSeconds,
        coachNote: item.note,
        dayNote: null,
        prescribedSets: item.sets,
        isSkipped: false,
        replacesExerciseId: null,
        changedAt: now,
        sets: [...warmups, ...emptySets(info.isUnilateral, item.sets.length, newId)],
      };
    }),
  };
}
