// Lo ÚNICO que se puede importar desde fuera del módulo (ARQUITECTURA §5).
export { progressModule } from './manifest';
export { useClientProgress } from './api/useClientProgress';
// Para la carcasa del cliente (PR 5.8): con la prueba caducada no hay flags ni
// rutas de módulos, así que la pinta la carcasa directamente (D-5.8-1).
export { TrialClosingScreen } from './client/TrialClosingScreen';
export type {
  ExerciseProgressItem,
  ExerciseSessionHistory,
  ProgramProgressGroup,
} from './model/exercise-history';

// Para `insights` (Fase 7, D-fase7-14): el entreno tal como llega de la base de datos y la
// racha semanal, para que el resumen cuente igual que el cliente.
export { calculateStreakAndTracker } from './model/motivation';
export type { RawWorkout } from './model/exercise-history';
export { rawWorkoutSchema } from './model/raw-workout-schema';
