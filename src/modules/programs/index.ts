// Lo ÚNICO que se puede importar desde fuera del módulo (ARQUITECTURA §5).
export { programsModule } from './manifest';

// Para `workouts` (ARQUITECTURA §6): la rutina vigente del cliente, para
// guardarla en el móvil y entrenar sin conexión (PR 3.4b, D-118).
export { loadCurrentClientProgram } from './api/current-client-program';
export type { CurrentClientProgram } from './api/current-client-program';
export { localToday } from './model/calendar';
export { clientProgramSchema } from './model/assignments';
export type { ClientProgram } from './model/assignments';
export { programDocumentSchema } from './model/program-document';
export type { ProgramDocument } from './model/program-document';

// Para la tarjeta "Hoy toca" de `workouts` (PR 3.5, D-119).
export { useClientToday, useDaySummary, useDayTitle } from './shared/useClientToday';
export type { ClientToday } from './shared/useClientToday';
export { useLocalToday } from './shared/useLocalToday';
export { shortDate } from './shared/useProgressText';
export type { ProgramBlock, ProgramDay, ProgramDayExercise } from './model/program-document';

// Para `insights` y `progress` (Fase 7, D-fase7-6): cuántos entrenos pide la rutina cada
// semana y cuánto se cumple.
export { compliance, mondayOf, trainingGaps, weeklyTarget } from './model/training-target';
export type {
  Compliance,
  ComplianceWeek,
  TargetOptions,
  TargetProgram,
} from './model/training-target';

// Para `insights` (D-fase7-14): leer una consulta por páginas, porque la API corta en 1000 filas.
export { fetchAllPages } from './api/fetch-all-pages';
