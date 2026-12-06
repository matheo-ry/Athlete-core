import { describe, expect, it } from 'vitest';

import type { ShareCard } from './share-card';
import { shareCardContent, shareCardKey } from './share-card-content';

// Traductor de mentira: devuelve la clave y, si hay `count`, el número.
const t = (key: string, options?: Record<string, unknown>) =>
  options && 'count' in options ? `${key}:${String(options.count)}` : key;
const base = { t, unit: 'kg' as const, locale: 'en' };

const BENCH = { exerciseId: 'ex-1', exerciseName: 'Bench press', performedOn: '2026-11-02' };

describe('shareCardContent', () => {
  it('récord de peso: ejercicio, peso en la unidad pedida y repeticiones', () => {
    const card: ShareCard = { kind: 'max_weight', ...BENCH, weightKg: 100, reps: 5 };
    expect(shareCardContent(card, base)).toEqual({
      headline: 'progress.share.headline.record',
      title: 'Bench press',
      value: '100 kg',
      detail: 'progress.share.reps:5',
      date: 'Nov 2, 2026',
    });
    expect(shareCardContent(card, { ...base, unit: 'lb' }).value).toBe('220.5 lb');
  });

  it('la fecha no se corre un día por la zona horaria', () => {
    const card: ShareCard = {
      kind: 'max_weight',
      ...BENCH,
      performedOn: '2026-01-01',
      weightKg: 50,
      reps: 1,
    };
    expect(shareCardContent(card, base).date).toBe('Jan 1, 2026');
  });

  it('RM estimado: lo marca como estimación', () => {
    const card: ShareCard = { kind: 'estimated_rm', ...BENCH, rmKg: 116.7 };
    const content = shareCardContent(card, base);
    expect(content.value).toBe('116.7 kg');
    expect(content.detail).toBe('progress.share.estimate');
  });

  it('peso corporal: solo lastre y repeticiones, o solo repeticiones sin lastre', () => {
    const withLoad = shareCardContent(
      { kind: 'bodyweight', ...BENCH, addedWeightKg: 10, reps: 8 },
      base,
    );
    expect(withLoad.value).toBe('+10 kg');
    expect(withLoad.detail).toBe('progress.share.reps:8');

    const bare = shareCardContent(
      { kind: 'bodyweight', ...BENCH, addedWeightKg: null, reps: 12 },
      base,
    );
    expect(bare.value).toBe('progress.share.reps:12');
    expect(bare.detail).toBeNull();
  });

  it('racha y entrenos: sin ejercicio ni fecha', () => {
    expect(shareCardContent({ kind: 'streak', weeks: 12 }, base)).toEqual({
      headline: 'progress.share.headline.streak',
      title: null,
      value: '12',
      detail: 'progress.share.weeksInARow:12',
      date: null,
    });
    expect(shareCardContent({ kind: 'workouts', count: 50 }, base)).toMatchObject({
      value: '50',
      title: null,
      date: null,
    });
  });
});

describe('shareCardKey', () => {
  it('es distinta para cada tarjeta', () => {
    const keys = [
      shareCardKey({ kind: 'max_weight', ...BENCH, weightKg: 1, reps: 1 }),
      shareCardKey({ kind: 'estimated_rm', ...BENCH, rmKg: 1 }),
      shareCardKey({ kind: 'streak', weeks: 4 }),
      shareCardKey({ kind: 'streak', weeks: 12 }),
      shareCardKey({ kind: 'workouts', count: 10 }),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });
});
