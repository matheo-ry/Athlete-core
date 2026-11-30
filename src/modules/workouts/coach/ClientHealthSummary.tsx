import { useTranslation } from 'react-i18next';

import { useProfile } from '@/core/auth';
import { useLanguage } from '@/core/i18n';
import { formatDate, formatWeight } from '@/core/lib';
import { Card, ErrorState, Spinner } from '@/core/ui';

import { useClientHealthData } from '../api/useClientWorkouts';

interface Measurement {
  id: string;
  kind: string;
  side: string | null;
  value_cm: number;
}

/** La medida más reciente de cada tipo y lado (vienen de la más nueva a la más vieja). */
function latestPerKind<T extends Measurement>(measurements: readonly T[]): T[] {
  const seen = new Set<string>();
  return measurements.filter((m) => {
    const key = `${m.kind}:${m.side ?? 'none'}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

/**
 * Peso y medidas del cliente en su ficha (D-126, D-127). Carga por su cuenta:
 * si fallan los datos de salud, solo este bloque dice que hubo un error y la
 * lista de entrenos se sigue viendo.
 */
export function ClientHealthSummary({ clientId }: { clientId: string }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const weightUnit = useProfile().data?.weightUnit ?? 'kg';
  const health = useClientHealthData(clientId);

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{t('workouts.health.title')}</h2>
      {health.isPending ? (
        <Spinner />
      ) : health.isError ? (
        <Card>
          <ErrorState onRetry={() => void health.refetch()} className="py-4" />
        </Card>
      ) : !health.data.hasConsent ? (
        <Card className="border-border/80 bg-surface">
          <p className="text-muted text-sm" data-testid="health-consent-notice">
            {t('workouts.health.consentNotice')}
          </p>
        </Card>
      ) : (
        <Card className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-muted text-sm font-medium">
              {t('workouts.health.weightTitle')}
            </span>
            {health.data.weights[0] === undefined ? (
              <p className="text-muted text-sm">{t('workouts.health.noWeight')}</p>
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-3xl leading-[1.08] font-semibold md:text-4xl">
                  {formatWeight(health.data.weights[0].weight_kg, weightUnit, language)}
                </span>
                <span className="text-muted text-xs">
                  {t('workouts.health.measuredOn', {
                    date: formatDate(health.data.weights[0].measured_on, language),
                  })}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-muted text-sm font-medium">
              {t('workouts.health.measurementsTitle')}
            </span>
            {health.data.measurements.length === 0 ? (
              <p className="text-muted text-sm">{t('workouts.health.noMeasurements')}</p>
            ) : (
              <ul className="divide-border/40 flex flex-col gap-1 divide-y text-sm">
                {latestPerKind(health.data.measurements).map((m) => (
                  <li key={m.id} className="flex justify-between py-1 text-sm">
                    <span>
                      {t(`workouts.measurements.${m.kind}`, m.kind)}
                      {m.side ? ` (${t(`workouts.measurements.${m.side}`, m.side)})` : ''}:
                    </span>
                    <span className="font-medium">
                      {weightUnit === 'lb'
                        ? `${Number((m.value_cm / 2.54).toFixed(1))} in`
                        : `${m.value_cm} cm`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      )}
    </section>
  );
}
