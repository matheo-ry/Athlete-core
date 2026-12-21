import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { WeightUnit } from '@/core/lib';
import { useSharingSettings, useTenantSettings } from '@/core/tenancy';
import { shareOrDownloadFile } from '@/core/native';
import type { FileShareOutcome } from '@/core/native';
import { Button, Card, EmptyState, ErrorState, Icon, SkeletonCard, Spinner } from '@/core/ui';

import type { ExerciseInfo, RawWorkout } from '../model/exercise-history';
import { calculateMotivation } from '../model/motivation';
import type { ShareCard } from '../model/share-card';
import { buildShareCards } from '../model/share-card';
import { shareCardContent, shareCardKey } from '../model/share-card-content';
import { useShareCardImage } from './useShareCardImage';

/** Nombre neutro: no lleva ids ni nombres del ejercicio. */
const SHARE_FILE_NAME = 'athlete-core-record.png';

export interface ShareCardsSectionProps {
  rawWorkouts: RawWorkout[];
  exerciseOptionsById: Map<string, { name: string; measurement: string; isUnilateral: boolean }>;
  unit: WeightUnit;
  isPending: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Entrenos por semana que pide la rutina (D-130); sin él, el valor por defecto de la racha. */
  targetDaysPerWeek?: number | undefined;
  /**
   * El objetivo semanal aún carga: la racha se calcularía con el 4 provisional, así que
   * su tarjeta no se puede abrir (ni compartir) hasta tenerlo (PR 7.6).
   */
  isTargetPending?: boolean;
}

/**
 * "Compartir" (PR 6.2, D-fase6-6 y D-fase6-7): las tarjetas de récords, racha y entrenos
 * que el cliente puede enseñar fuera de la app. Solo está en la pestaña de logros, así
 * que respeta el interruptor de motivación del dueño (D-130).
 */
export function ShareCardsSection({
  rawWorkouts,
  exerciseOptionsById,
  unit,
  isPending,
  isError,
  onRetry,
  targetDaysPerWeek,
  isTargetPending = false,
}: ShareCardsSectionProps) {
  const { t, i18n } = useTranslation();
  const { achievementsEnabled } = useTenantSettings();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const cards = useMemo(() => {
    // Con la motivación apagada (D-130) no se calcula nada.
    if (!achievementsEnabled) return [];
    const exercises = new Map<string, ExerciseInfo>();
    for (const [id, option] of exerciseOptionsById) exercises.set(id, { id, ...option });
    const { maxStreak, totalWorkouts } = calculateMotivation({ rawWorkouts, targetDaysPerWeek });
    return buildShareCards({ workouts: rawWorkouts, exercises, maxStreak, totalWorkouts });
  }, [achievementsEnabled, rawWorkouts, exerciseOptionsById, targetDaysPerWeek]);

  const textOptions = useMemo(
    () => ({
      t: (key: string, options?: Record<string, unknown>) => t(key, { ...options }),
      unit,
      locale: i18n.language,
    }),
    [t, unit, i18n.language],
  );

  if (!achievementsEnabled) return null;

  const selected = cards.find((card) => shareCardKey(card) === selectedKey) ?? null;

  return (
    <section className="flex flex-col gap-4" data-testid="share-cards-section">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-semibold">{t('progress.share.title')}</h3>
        <p className="text-muted text-sm">{t('progress.share.description')}</p>
      </div>

      {isPending ? (
        <SkeletonCard />
      ) : isError ? (
        <ErrorState onRetry={onRetry} />
      ) : cards.length === 0 ? (
        <EmptyState
          title={t('progress.share.empty.title')}
          description={t('progress.share.empty.description')}
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {cards.map((card) => {
            const key = shareCardKey(card);
            const content = shareCardContent(card, textOptions);
            const label = [content.title, content.value, content.detail]
              .filter((part): part is string => part !== null)
              .join(' · ');
            return (
              <li key={key}>
                <Card className="flex items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 flex-col">
                    <span className="eyebrow">{content.headline}</span>
                    <span className="text-sm font-semibold break-words">{label}</span>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={card.kind === 'streak' && isTargetPending}
                    onClick={() => {
                      setSelectedKey(key);
                    }}
                    aria-label={t('progress.share.open', { label })}
                    data-testid={`share-open-${key}`}
                  >
                    <Icon name="download" className="size-4" />
                    <span>{t('progress.share.preview')}</span>
                  </Button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {selected !== null ? (
        <SharePreview
          key={shareCardKey(selected)}
          card={selected}
          textOptions={textOptions}
          onClose={() => {
            setSelectedKey(null);
          }}
        />
      ) : null}
    </section>
  );
}

interface SharePreviewProps {
  card: ShareCard;
  textOptions: Parameters<typeof shareCardContent>[1];
  onClose: () => void;
}

function SharePreview({ card, textOptions, onClose }: SharePreviewProps) {
  const { t } = useTranslation();
  const content = useMemo(() => shareCardContent(card, textOptions), [card, textOptions]);
  // El @usuario del coach (PR 6.5): sale en la tarjeta si lo ha puesto.
  const sharing = useSharingSettings();
  const image = useShareCardImage(content, sharing.data?.instagramHandle ?? null);
  const [outcome, setOutcome] = useState<FileShareOutcome | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const handleShare = () => {
    if (image.status !== 'ready') return;
    setIsSharing(true);
    setOutcome(null);
    void shareOrDownloadFile(image.blob, SHARE_FILE_NAME).then((result) => {
      setOutcome(result);
      setIsSharing(false);
    });
  };

  return (
    <Card className="flex flex-col items-center gap-4 p-4" data-testid="share-preview">
      {image.status === 'loading' ? (
        <div className="flex aspect-[9/16] w-full max-w-60 items-center justify-center">
          <Spinner />
        </div>
      ) : image.status === 'error' ? (
        <p role="alert" className="text-danger text-sm font-medium">
          {t('progress.share.error')}
        </p>
      ) : (
        <img
          src={image.previewUrl}
          alt={t('progress.share.imageAlt')}
          className="aspect-[9/16] w-full max-w-60 rounded-2xl shadow-md"
          data-testid="share-preview-image"
        />
      )}

      <div className="flex flex-wrap justify-center gap-2">
        <Button
          type="button"
          onClick={handleShare}
          disabled={image.status !== 'ready' || isSharing}
          data-testid="share-action"
        >
          <Icon name="download" className="size-4" />
          <span>{t('progress.share.action')}</span>
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          {t('progress.share.close')}
        </Button>
      </div>

      {outcome === 'downloaded' || outcome === 'shared' ? (
        <p role="status" className="text-sm font-medium">
          {t(outcome === 'shared' ? 'progress.share.shared' : 'progress.share.downloaded')}
        </p>
      ) : outcome === 'failed' ? (
        <p role="alert" className="text-danger text-sm font-medium">
          {t('progress.share.failed')}
        </p>
      ) : null}
    </Card>
  );
}
