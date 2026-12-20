import type { ClientProgram } from './assignment-schema';
import { addDays, daysBetween, weekdayIndex } from './calendar-dates';
import { listPosition } from './calendar-rules';
import { calendarPosition } from './calendar-position';

// Cuántos entrenos pide una rutina cada semana y cuánto se cumple (D-130,
// D-fase7-6, D-fase7-7). Lo comparten el resumen del cliente, el radar de
// abandono y la racha: una sola regla, para que coach y cliente vean lo mismo.

/** Lo que estas funciones necesitan de una rutina asignada. */
export type TargetProgram = Pick<
  ClientProgram,
  'blocks' | 'startsOn' | 'startBlockId' | 'mode' | 'endedAt' | 'missedDayRules' | 'missedDays'
> & { workouts?: ClientProgram['workouts'] };

export interface TargetOptions {
  /**
   * Días de entreno de cada bloque, si el bloque no trae `trainingDaysCount`. Salen del
   * documento de la rutina (los días `training`), igual que en `clientBlock`.
   */
  trainingDaysPerBlock?: readonly number[];
}

export interface ComplianceWeek {
  /** El lunes de esa semana ISO. */
  monday: string;
  target: number;
  done: number;
}

export interface Compliance {
  done: number;
  target: number;
  /** Porcentaje entero. */
  percent: number;
  weeks: ComplianceWeek[];
}

const WEEK_DAYS = 7;

/** El lunes de la semana ISO de una fecha "AAAA-MM-DD". */
export function mondayOf(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

/**
 * Entrenos que pide la rutina en la semana ISO que empieza ese lunes:
 * `round(días de entreno × 7 ÷ días del ciclo)` del bloque en curso el lunes, entre 1 y 7.
 * `null` si no hay rutina en curso (aún no empezó o la dieron por terminada) o el bloque
 * no dice cuántos días de entreno tiene. Una semana que empieza antes que la rutina no
 * cuenta, aunque la rutina empiece a mitad de ella.
 */
export function weeklyTarget(
  program: TargetProgram,
  mondayIso: string,
  options: TargetOptions = {},
): number | null {
  if (program.blocks.length === 0 || daysBetween(program.startsOn, mondayIso) < 0) {
    return null;
  }
  // Una rutina terminada por el coach o sustituida no pide nada después de su final.
  if (program.endedAt !== null && daysBetween(program.endedAt.slice(0, 10), mondayIso) > 0) {
    return null;
  }
  const blockIndex = blockIndexOn(program, mondayIso, options);
  const block = program.blocks[blockIndex];
  const trainingDays = block?.trainingDaysCount ?? options.trainingDaysPerBlock?.[blockIndex];
  if (block === undefined || trainingDays === undefined || trainingDays <= 0) {
    return null;
  }
  const target = Math.round((trainingDays * WEEK_DAYS) / Math.max(1, block.cycleDays));
  return Math.min(WEEK_DAYS, Math.max(1, target));
}

function blockIndexOn(program: TargetProgram, date: string, options: TargetOptions): number {
  if (program.mode === 'list') {
    // En modo lista el bloque avanza por entrenos hechos (D-125), no por fechas.
    const completed = (program.workouts ?? []).filter(
      (workout) => workout.performedOn !== undefined && workout.performedOn < date,
    ).length;
    const perBlock = program.blocks.map(
      (block, index) => block.trainingDaysCount ?? options.trainingDaysPerBlock?.[index],
    );
    const known = perBlock.every((count) => count !== undefined);
    return listPosition(program.blocks, completed, known ? perBlock : undefined).blockIndex;
  }
  const position = calendarPosition(program.blocks, program.startsOn, date, program.startBlockId, {
    rules: program.missedDayRules,
    missedDays: program.missedDays,
  });
  return position.status === 'running' ? position.blockIndex : 0;
}

/**
 * Cumplimiento de las últimas `weeks` semanas completas (la semana en curso no cuenta).
 * Por semana con objetivo: días distintos con entreno, sin pasar del objetivo. Un día
 * "Faltado" no es un entreno, así que no suma. `null` si ninguna de esas semanas tiene
 * objetivo.
 */
export function compliance(
  workoutDates: readonly string[],
  program: TargetProgram,
  today: string,
  weeks = 4,
  options: TargetOptions = {},
): Compliance | null {
  const days = new Set(workoutDates);
  const currentMonday = mondayOf(today);
  const result: ComplianceWeek[] = [];
  for (let back = weeks; back >= 1; back -= 1) {
    const monday = addDays(currentMonday, -back * WEEK_DAYS);
    const target = weeklyTarget(program, monday, options);
    if (target === null) {
      continue;
    }
    let trained = 0;
    for (let offset = 0; offset < WEEK_DAYS; offset += 1) {
      if (days.has(addDays(monday, offset))) {
        trained += 1;
      }
    }
    result.push({ monday, target, done: Math.min(trained, target) });
  }
  if (result.length === 0) {
    return null;
  }
  const done = result.reduce((sum, week) => sum + week.done, 0);
  const target = result.reduce((sum, week) => sum + week.target, 0);
  return { done, target, percent: Math.round((done / target) * 100), weeks: result };
}

/**
 * Los huecos, en días, entre días de entreno distintos, del más viejo al más nuevo. El
 * último es el de hoy desde el último entreno. Vacío si no hay entrenos.
 */
export function trainingGaps(workoutDates: readonly string[], today: string): number[] {
  const days = [...new Set(workoutDates)].sort();
  if (days.length === 0) {
    return [];
  }
  const gaps: number[] = [];
  for (let index = 1; index < days.length; index += 1) {
    gaps.push(daysBetween(days[index - 1] ?? '', days[index] ?? ''));
  }
  gaps.push(daysBetween(days.at(-1) ?? today, today));
  return gaps;
}
