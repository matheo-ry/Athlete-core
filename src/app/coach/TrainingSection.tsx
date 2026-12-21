import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { logger, errorName } from '@/core/lib';
import { INTENSITY_SCALES, useSaveTenantSettings, useTenantSettingsState } from '@/core/tenancy';
import type { IntensityScale } from '@/core/tenancy';
import {
  Card,
  Checkbox,
  ErrorState,
  segmentClassName,
  SEGMENTED_GROUP_CLASS,
  Spinner,
} from '@/core/ui';

/**
 * "Entrenamiento", en los Ajustes del coach, solo para el dueño: con qué
 * escala de intensidad trabaja, RIR o RPE (D-076), y el interruptor de
 * logros y motivación (D-130, D-141). Se guarda al elegir.
 */
export function TrainingSection() {
  const { t } = useTranslation();
  const { settings, isPending, isError, retry } = useTenantSettingsState();
  const save = useSaveTenantSettings();
  const [failure, setFailure] = useState<string | null>(null);

  const choose = (intensityScale: IntensityScale) => {
    setFailure(null);
    save
      .mutateAsync({ intensityScale })
      .then((result) => {
        if (result !== 'ok') {
          setFailure(t(result === 'offline' ? 'core.errors.offline' : 'core.errors.unexpected'));
        }
      })
      .catch((error: unknown) => {
        logger.error('Could not save tenant settings', {
          errorName: errorName(error),
        });
        setFailure(t('core.errors.unexpected'));
      });
  };

  const toggleAchievements = (enabled: boolean) => {
    setFailure(null);
    save
      .mutateAsync({ achievementsEnabled: enabled })
      .then((result) => {
        if (result !== 'ok') {
          setFailure(t(result === 'offline' ? 'core.errors.offline' : 'core.errors.unexpected'));
        }
      })
      .catch((error: unknown) => {
        logger.error('Could not save tenant settings', {
          errorName: errorName(error),
        });
        setFailure(t('core.errors.unexpected'));
      });
  };

  // Con los valores por defecto el coach vería "RIR" y "logros activados" aunque su negocio
  // tenga otros, y al tocar uno guardaría sobre ellos sin saberlo.
  if (isPending || isError) {
    return (
      <Card className="flex flex-col gap-5">
        <h2 className="text-lg font-semibold">{t('app.coachSettings.training.title')}</h2>
        {isError ? <ErrorState onRetry={retry} /> : <Spinner />}
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-5">
      <h2 className="text-lg font-semibold">{t('app.coachSettings.training.title')}</h2>
      <div
        role="group"
        aria-label={t('app.coachSettings.training.intensityLabel')}
        className="flex flex-col gap-1.5"
      >
        <span className="text-sm font-medium">
          {t('app.coachSettings.training.intensityLabel')}
        </span>
        <div className={SEGMENTED_GROUP_CLASS}>
          {INTENSITY_SCALES.map((scale) => (
            <button
              key={scale}
              type="button"
              aria-pressed={settings.intensityScale === scale}
              disabled={save.isPending}
              onClick={() => choose(scale)}
              className={segmentClassName(settings.intensityScale === scale)}
            >
              {t(`app.coachSettings.training.scales.${scale}`)}
            </button>
          ))}
        </div>
        <p className="text-muted text-sm">{t('app.coachSettings.training.intensityHint')}</p>
      </div>

      <div className="flex flex-col gap-1.5 pt-2 border-t border-border">
        <Checkbox
          label={t('app.coachSettings.training.achievementsLabel')}
          checked={settings.achievementsEnabled}
          disabled={save.isPending}
          onChange={(e) => toggleAchievements(e.target.checked)}
        />
        <p className="text-muted text-sm pl-9">
          {t('app.coachSettings.training.achievementsHint')}
        </p>
      </div>

      {failure !== null ? (
        <p role="alert" className="text-danger text-sm font-medium">
          {failure}
        </p>
      ) : null}
    </Card>
  );
}
