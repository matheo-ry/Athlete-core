import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { brandInitials } from '@/core/branding';
import { useFeature } from '@/core/flags';
import { useLanguage } from '@/core/i18n';
import { useTenantMembers } from '@/core/tenancy';
import { Button, Card } from '@/core/ui';

import { useClientPrograms } from '../api/useAssignments';
import { useTrainingDaysByBlock } from '../api/useTrainingDaysByBlock';
import { useWorkoutAlerts } from '../api/useWorkoutAlerts';
import { routinesByClient } from '../model/assignments';
import { useLocalToday } from '../shared/useLocalToday';
import { ALERTS_WINDOW_WEEKS, LOW_COMPLIANCE_WEEKS, coachAlerts } from '../model/coach-alerts';
import type { CoachAlert } from '../model/coach-alerts';
import { shortDate } from '../shared/useProgressText';

/**
 * La tarjeta de avisos del inicio del coach (PR 2.18, D-085, D-128): clientes sin
 * rutina, sin entrenar desde hace 7 días, con 3 cambios del mismo ejercicio,
 * o con la rutina a punto de acabar o ya repitiéndose. Cada línea lleva a la
 * ficha del cliente. Sin clientes todavía, no sale: de eso se ocupan los primeros pasos.
 */
export function CoachAlertsCard() {
  const { t } = useTranslation();
  const language = useLanguage();
  const today = useLocalToday();
  const members = useTenantMembers();
  const programs = useClientPrograms();
  const insights = useFeature('insights');
  const activeClientIds = useMemo(
    () =>
      members.data
        ?.filter((member) => member.role === 'client' && member.status === 'active')
        .map((member) => member.userId),
    [members.data],
  );
  const workoutAlerts = useWorkoutAlerts(today, activeClientIds);
  // Los días de entreno de cada bloque, solo si los avisos nuevos están encendidos.
  const trainingDays = useTrainingDaysByBlock(insights ? programs.data : undefined);

  // Un refetch fallido con datos ya cargados no esconde los avisos que ya se ven.
  const failed = [members, programs, workoutAlerts, ...(insights ? [trainingDays] : [])].filter(
    (query) => query.isError && query.data === undefined,
  );
  if (failed.length > 0) {
    // Con un error, se dice y se puede reintentar: callar escondería los avisos.
    return (
      <Card role="alert" className="flex flex-col items-start gap-2">
        <p className="text-muted">{t('programs.home.alertsLoadError')}</p>
        <Button
          variant="secondary"
          onClick={() => {
            for (const query of failed) {
              void query.refetch();
            }
          }}
        >
          {t('core.ui.retry')}
        </Button>
      </Card>
    );
  }
  if (
    members.data === undefined ||
    programs.data === undefined ||
    workoutAlerts.data === undefined ||
    (insights && trainingDays.data === undefined)
  ) {
    // Cargando: el inicio no se llena de avisos a medias.
    return null;
  }
  const clients = members.data.filter(
    (member) => member.role === 'client' && member.status === 'active',
  );
  if (clients.length === 0) {
    return null;
  }
  const alerts = coachAlerts(
    clients,
    routinesByClient(programs.data, today),
    today,
    workoutAlerts.data,
    { insights, trainingDaysByBlock: trainingDays.data },
  );
  const everyDays = (days: number) => t('programs.home.everyDays', { days, count: days });
  const detail = (alert: CoachAlert) => {
    switch (alert.kind) {
      case 'endsSoon':
        return t('programs.home.endsOn', { date: shortDate(alert.endsOn, language) });
      case 'notTrained':
        return alert.days === null
          ? t('programs.home.notTrainedLong', {
              weeks: ALERTS_WINDOW_WEEKS,
              count: ALERTS_WINDOW_WEEKS,
            })
          : t('programs.home.notTrained', { days: alert.days, count: alert.days });
      case 'lowCompliance':
        return t('programs.home.lowCompliance', {
          percent: alert.percent,
          weeks: LOW_COMPLIANCE_WEEKS,
          count: LOW_COMPLIANCE_WEEKS,
        });
      case 'growingGaps':
        return t('programs.home.growingGaps', {
          recent: everyDays(alert.recentDays),
          previous: everyDays(alert.previousDays),
        });
      case 'exerciseChanged':
        return t('programs.home.exerciseChanged', {
          exerciseName: alert.exerciseName ?? t('programs.home.exerciseFallback'),
          times: alert.times,
          count: alert.times,
        });
      default:
        return t(`programs.home.${alert.kind}`);
    }
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t('programs.home.alertsTitle')}</h2>
      {alerts.length === 0 ? (
        <p className="text-muted">{t('programs.home.allGood')}</p>
      ) : (
        <ul aria-label={t('programs.home.alertsTitle')}>
          {alerts.map((alert) => (
            <li key={alert.clientId}>
              <Link
                to={`/coach/clients/${alert.clientId}`}
                className="focus-ring hover:bg-foreground/5 flex min-h-14 items-center gap-3 rounded-2xl px-2 py-2 transition-colors"
              >
                <span aria-hidden="true" className="relative">
                  <span className="bg-primary-soft text-primary-readable ring-primary/20 flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1">
                    {brandInitials(alert.clientName)}
                  </span>
                  <span className="bg-accent ring-surface absolute -top-0.5 -right-0.5 size-3 rounded-full ring-2" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold break-words">{alert.clientName}</span>
                  <span className="text-muted text-sm">{detail(alert)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
