// De una tarjeta a los textos que lleva la imagen (D-fase6-6). Los textos salen de i18n
// y los pesos, en la unidad del cliente; el modelo de la imagen (`share-card-layout`)
// solo coloca lo que le llega aquí.

import type { WeightUnit } from '@/core/lib';
import { formatDate, formatWeight } from '@/core/lib';

import type { ShareCard } from './share-card';
import type { ShareCardContent } from './share-card-layout';

type Translate = (key: string, options?: Record<string, unknown>) => string;

export interface ShareCardTextOptions {
  t: Translate;
  unit: WeightUnit;
  locale: string;
}

/** Claves de i18n de una tarjeta; sirve también como identificador en la lista. */
export function shareCardKey(card: ShareCard): string {
  switch (card.kind) {
    case 'streak':
      return `streak-${String(card.weeks)}`;
    case 'workouts':
      return `workouts-${String(card.count)}`;
    default:
      return `${card.kind}-${card.exerciseId}`;
  }
}

/** Las fechas del modelo son días (YYYY-MM-DD): se muestran en UTC para no correrlas. */
function formatDay(day: string, locale: string): string {
  return formatDate(`${day}T00:00:00Z`, locale, 'UTC');
}

export function shareCardContent(card: ShareCard, options: ShareCardTextOptions): ShareCardContent {
  const { t, unit, locale } = options;
  switch (card.kind) {
    case 'max_weight':
      return {
        headline: t('progress.share.headline.record'),
        title: card.exerciseName,
        value: formatWeight(card.weightKg, unit, locale),
        detail: t('progress.share.reps', { count: card.reps }),
        date: formatDay(card.performedOn, locale),
      };
    case 'estimated_rm':
      return {
        headline: t('progress.share.headline.estimatedRm'),
        title: card.exerciseName,
        value: formatWeight(card.rmKg, unit, locale),
        detail: t('progress.share.estimate'),
        date: formatDay(card.performedOn, locale),
      };
    case 'bodyweight':
      return {
        headline: t('progress.share.headline.record'),
        title: card.exerciseName,
        // Solo el lastre y las repeticiones: nada con lo que deducir el peso corporal.
        value:
          card.addedWeightKg === null
            ? t('progress.share.reps', { count: card.reps })
            : `+${formatWeight(card.addedWeightKg, unit, locale)}`,
        detail: card.addedWeightKg === null ? null : t('progress.share.reps', { count: card.reps }),
        date: formatDay(card.performedOn, locale),
      };
    case 'streak':
      return {
        headline: t('progress.share.headline.streak'),
        title: null,
        value: String(card.weeks),
        detail: t('progress.share.weeksInARow', { count: card.weeks }),
        date: null,
      };
    case 'workouts':
      return {
        headline: t('progress.share.headline.workouts'),
        title: null,
        value: String(card.count),
        detail: t('progress.share.workoutsDone', { count: card.count }),
        date: null,
      };
  }
}
