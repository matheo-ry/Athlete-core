import type { ClientProfileTabProps } from '@/core/modules';
import { useProfile } from '@/core/auth';

import { useClientSummary } from '../api/useClientSummary';
import { ComplianceSection } from './ComplianceSection';
import { LastWorkoutSection } from './LastWorkoutSection';
import { NotesSection } from './NotesSection';
import { RecordsSection } from './RecordsSection';
import { StreakSection } from './StreakSection';
import { WeightSection } from './WeightSection';

/**
 * Pestaña "Resumen" de la ficha del cliente (Fase 7, D-fase7-10): lo que el coach quiere
 * saber de un vistazo, calculado con lo que ya lee con su sesión. Solo lectura: un cliente
 * dado de baja se ve igual, sin acciones (D-083).
 */
export function ClientSummaryTab({ clientId }: ClientProfileTabProps) {
  const unit = useProfile().data?.weightUnit ?? 'kg';
  const { summary, weight, workouts, program, health } = useClientSummary(clientId);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ComplianceSection summary={summary} workouts={workouts} program={program} />
      <LastWorkoutSection summary={summary} workouts={workouts} />
      <StreakSection summary={summary} workouts={workouts} program={program} />
      <WeightSection weight={weight} health={health} unit={unit} />
      <RecordsSection summary={summary} workouts={workouts} unit={unit} />
      <NotesSection summary={summary} workouts={workouts} />
    </div>
  );
}
