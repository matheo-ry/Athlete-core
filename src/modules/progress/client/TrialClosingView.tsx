import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import type { Language } from '@/core/i18n';
import { formatWeight } from '@/core/lib';
import type { WeightUnit } from '@/core/lib';
import { trialStatus } from '@/core/tenancy';
import { buttonClassName, Card } from '@/core/ui';

import type { LibraryNames } from '../api/trial-summary-api';
import type { ExerciseTrialProgress, TrialSummary } from '../model/trial-summary';
import type { TrialSummaryData } from '../model/trial-summary-schema';
import { ProgressStat } from '../shared/ProgressStat';

export interface TrialClosingViewProps {
  coachName: string;
  data: TrialSummaryData;
  summary: TrialSummary;
  libraryNames: LibraryNames;
  unit: WeightUnit;
  language: Language;
  now: number;
}

function exerciseName(
  exercise: ExerciseTrialProgress,
  libraryNames: LibraryNames,
  language: Language,
): string {
  if (exercise.libraryKey !== null) {
    const names = libraryNames.get(exercise.libraryKey);
    if (names !== undefined) {
      return language === 'es' ? names.es : names.en;
    }
  }
  return exercise.name ?? '';
}

/**
 * La pantalla de cierre de la prueba gratuita (D-ideas-9, PR 5.8): solo
 * resúmenes que motivan, proyecciones como estimación (D-fase5-15), el aviso
 * para contratar, el contacto del coach (si lo dejó) y "Tengo el código de mi
 * coach". Con `purge_at` null (borrado apagado o negocio en pausa) no se
 * promete ninguna fecha (D-5.4-6, D-5.5-3).
 */
export function TrialClosingView({
  coachName,
  data,
  summary,
  libraryNames,
  unit,
  language,
  now,
}: TrialClosingViewProps) {
  const { t } = useTranslation();
  const weight = (kg: number) => formatWeight(kg, unit, language);
  const improved = summary.mostImproved;
  const strengthProjection = improved?.projection ?? null;
  const bodyProjection = summary.bodyWeight?.projection ?? null;
  const purge = data.purge_at === null ? null : trialStatus(data.purge_at, now);
  // Pasada la fecha, la tarea diaria todavía no habrá corrido: es "hoy".
  const daysToPurge =
    purge === null || purge.kind === 'none' ? null : purge.kind === 'trial' ? purge.daysLeft : 0;

  return (
    <section className="flex flex-col gap-5" data-testid="trial-closing">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl leading-[1.08] font-semibold">
          {t('progress.trialEnd.title', { coach: coachName })}
        </h1>
        <p className="text-muted">{t('progress.trialEnd.intro')}</p>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <ProgressStat label={t('progress.trialEnd.volume')} testId="trial-volume">
          {weight(summary.totalVolumeKg)}
        </ProgressStat>
        <ProgressStat label={t('progress.trialEnd.daysTrained')} testId="trial-days">
          {summary.daysTrained}
        </ProgressStat>
      </div>

      {summary.daysTrained === 0 ? (
        <p className="text-muted text-sm">{t('progress.trialEnd.noWorkouts')}</p>
      ) : null}

      {improved !== null ? (
        <Card className="flex flex-col gap-1">
          <h2 className="eyebrow text-primary-readable">{t('progress.trialEnd.mostImproved')}</h2>
          <p className="font-semibold">{exerciseName(improved, libraryNames, language)}</p>
          <p className="numeric text-muted text-sm">
            {t('progress.trialEnd.fromTo', {
              from: weight(improved.firstKg),
              to: weight(improved.lastKg),
            })}
          </p>
        </Card>
      ) : null}

      {strengthProjection !== null || bodyProjection !== null ? (
        <Card className="flex flex-col gap-2">
          <h2 className="eyebrow text-primary-readable">{t('progress.trialEnd.estimateTitle')}</h2>
          {strengthProjection !== null && improved !== null ? (
            <p className="text-sm">
              {t('progress.trialEnd.strengthEstimate', {
                exercise: exerciseName(improved, libraryNames, language),
                value: weight(strengthProjection.projectedValue),
              })}
            </p>
          ) : null}
          {bodyProjection !== null ? (
            <p className="text-sm">
              {t('progress.trialEnd.bodyWeightEstimate', {
                value: weight(bodyProjection.projectedValue),
              })}
            </p>
          ) : null}
          <p className="text-muted text-xs">{t('progress.trialEnd.estimateNote')}</p>
        </Card>
      ) : null}

      <Card tone="accent" className="flex flex-col gap-4">
        <p>
          {t('progress.trialEnd.keepGoing')}
          {daysToPurge === null
            ? null
            : ` ${
                daysToPurge === 0
                  ? t('progress.trialEnd.purgeToday')
                  : t('progress.trialEnd.purgeNotice', { count: daysToPurge })
              }`}
        </p>
        <div className="flex flex-wrap gap-2">
          {data.contact_link !== null ? (
            <a
              href={data.contact_link}
              target={data.contact_link.startsWith('https://') ? '_blank' : undefined}
              rel="noopener noreferrer"
              className={buttonClassName('primary')}
            >
              {t('progress.trialEnd.contact', { coach: coachName })}
            </a>
          ) : null}
          <Link to="/join" className={buttonClassName('secondary')}>
            {t('progress.trialEnd.haveCode')}
          </Link>
        </div>
      </Card>
    </section>
  );
}
