import { z } from 'zod';

import type { CalendarBlock, MissedDayRecord, MissedDayRuleHistory } from './calendar';

// Los datos de las rutinas de los clientes: su forma y la lectura desde la base
// de datos (Zod en la frontera). La lógica que los usa vive en `assignments.ts`.

export const PROGRAM_MODES = ['calendar', 'list'] as const;
export type ProgramMode = (typeof PROGRAM_MODES)[number];

export interface ClientProgramWorkout {
  id?: string;
  programDayId?: string | null;
  dayNumber?: number;
  performedOn?: string;
  closedAt?: string | null;
}

export interface ClientProgram {
  id: string;
  name: string;
  clientId: string;
  startsOn: string;
  startBlockId: string | null;
  mode: ProgramMode;
  /** La terminó el coach o se sustituyó: está en "Anteriores" (D-081). */
  endedAt: string | null;
  blocks: CalendarBlock[];
  missedDayRules?: MissedDayRuleHistory[];
  missedDays?: MissedDayRecord[];
  workouts?: ClientProgramWorkout[];
  completedWorkoutsCount?: number;
}

const rowSchema = z.object({
  id: z.string(),
  name: z.string(),
  client_id: z.string(),
  starts_on: z.string(),
  start_block_id: z.string().nullable(),
  mode: z.enum(PROGRAM_MODES),
  // Las rutinas abiertas se piden sin esta columna.
  ended_at: z.string().nullable().optional(),
  program_blocks: z.array(
    z.object({
      id: z.string(),
      position: z.number().int(),
      cycle_days: z.number().int(),
      laps: z.number().int().nullable(),
    }),
  ),
  program_missed_day_rules: z
    .array(
      z.object({
        rule: z.enum(['lose', 'recover', 'shift']),
        starts_on: z.string(),
      }),
    )
    .optional()
    .nullable(),
  program_missed_days: z
    .array(
      z.object({
        id: z.string().optional(),
        block_id: z.string().nullable().optional(),
        program_day_id: z.string().nullable().optional(),
        day_number: z.number().int(),
        missed_on: z.string(),
      }),
    )
    .optional()
    .nullable(),
  workouts: z
    .array(
      z.object({
        id: z.string().optional(),
        program_day_id: z.string().nullable().optional(),
        day_number: z.number().optional(),
        performed_on: z.string().optional(),
        closed_at: z.string().nullable().optional(),
      }),
    )
    .optional()
    .nullable(),
});

/** Una rutina ya leída, tal como se guarda en el móvil para entrenar sin conexión (D-118). */
export const clientProgramSchema: z.ZodType<ClientProgram> = z.object({
  id: z.string(),
  name: z.string(),
  clientId: z.string(),
  startsOn: z.string(),
  startBlockId: z.string().nullable(),
  mode: z.enum(PROGRAM_MODES),
  endedAt: z.string().nullable(),
  blocks: z.array(
    z.object({
      id: z.string().nullable(),
      cycleDays: z.number().int(),
      laps: z.number().int().nullable(),
      trainingDaysCount: z.number().int().optional(),
    }),
  ),
  missedDayRules: z
    .array(
      z.object({
        rule: z.enum(['lose', 'recover', 'shift']),
        startsOn: z.string(),
      }),
    )
    .optional(),
  missedDays: z
    .array(
      z.object({
        id: z.string().optional(),
        blockId: z.string().nullable().optional(),
        programDayId: z.string().nullable().optional(),
        dayNumber: z.number().int(),
        missedOn: z.string(),
      }),
    )
    .optional(),
  workouts: z
    .array(
      z.object({
        id: z.string().optional(),
        programDayId: z.string().nullable().optional(),
        dayNumber: z.number().optional(),
        performedOn: z.string().optional(),
        closedAt: z.string().nullable().optional(),
      }),
    )
    .optional(),
  completedWorkoutsCount: z.number().int().optional(),
});

export function parseClientPrograms(rows: unknown): ClientProgram[] {
  return z
    .array(rowSchema)
    .parse(rows)
    .map((row) => {
      const missedDayRules = (row.program_missed_day_rules ?? []).map((r) => ({
        rule: r.rule,
        startsOn: r.starts_on,
      }));
      const missedDays = (row.program_missed_days ?? []).map((m) => ({
        id: m.id,
        blockId: m.block_id ?? null,
        programDayId: m.program_day_id ?? null,
        dayNumber: m.day_number,
        missedOn: m.missed_on,
      }));
      const workouts = (row.workouts ?? [])
        .filter(
          (w) =>
            w.closed_at !== null &&
            w.closed_at !== undefined &&
            (w.performed_on === undefined || w.performed_on >= row.starts_on),
        )
        .map((w) => ({
          programDayId: w.program_day_id ?? null,
          performedOn: w.performed_on,
          closedAt: w.closed_at ?? null,
        }));
      const completedWorkoutsCount = workouts.length;

      return {
        id: row.id,
        name: row.name,
        clientId: row.client_id,
        startsOn: row.starts_on,
        startBlockId: row.start_block_id,
        mode: row.mode,
        endedAt: row.ended_at ?? null,
        blocks: [...row.program_blocks]
          .sort((a, b) => a.position - b.position)
          .map((block) => ({ id: block.id, cycleDays: block.cycle_days, laps: block.laps })),
        missedDayRules,
        missedDays,
        workouts,
        completedWorkoutsCount,
      };
    });
}
