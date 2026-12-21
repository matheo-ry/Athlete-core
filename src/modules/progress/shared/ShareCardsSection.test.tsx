import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_BRAND } from '@/core/branding';
import type { Brand } from '@/core/branding';
import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import type { RawWorkout } from '../model/exercise-history';
import type { ShareCardLayout } from '../model/share-card-layout';
import { ShareCardsSection } from './ShareCardsSection';
import type { ShareCardsSectionProps } from './ShareCardsSection';

const brandMock = vi.hoisted(() => ({ current: null as Brand | null }));
vi.mock('@/core/branding', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useBrand: () => brandMock.current,
}));

const tenancyMock = vi.hoisted(() => ({
  achievementsEnabled: true,
  instagramHandle: null as string | null,
}));
vi.mock('@/core/tenancy', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSharingSettings: () => ({
    data: { friendPassEnabled: false, instagramHandle: tenancyMock.instagramHandle },
  }),
  useTenantSettings: () => ({
    intensityScale: 'rir',
    achievementsEnabled: tenancyMock.achievementsEnabled,
  }),
}));

const native = vi.hoisted(() => ({ shareOrDownloadFile: vi.fn() }));
vi.mock('@/core/native', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...native,
}));

const drawing = vi.hoisted(() => ({
  renderShareCardBlob: vi.fn(),
  loadLogoImage: vi.fn(),
}));
vi.mock('./draw-share-card', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...drawing,
}));

// Datos inventados.
const WORKOUT: RawWorkout = {
  id: 'w-1',
  performed_on: '2026-11-02',
  started_at: '2026-11-02T10:00:00Z',
  closed_at: '2026-11-02T11:00:00Z',
  day_number: 1,
  program_id: null,
  programs: null,
  workout_exercises: [
    {
      id: 'we-1',
      exercise_id: 'ex-bench',
      replaces_exercise_id: null,
      day_note: null,
      is_skipped: false,
      position: 1,
      workout_sets: [
        {
          id: 'ws-1',
          set_number: 1,
          side: 'none',
          weight_kg: 100,
          reps: 5,
          duration_seconds: null,
          distance_meters: null,
          intensity_type: null,
          intensity_value: null,
          is_done: true,
          recorded_at: '2026-11-02T10:10:00Z',
        },
      ],
    },
  ],
};

const OPTIONS = new Map([
  ['ex-bench', { name: 'Bench press', measurement: 'weight_reps', isUnilateral: false }],
]);

const BLOB = new Blob(['png'], { type: 'image/png' });

function renderSection(props: Partial<ShareCardsSectionProps> = {}, brand: Brand = DEFAULT_BRAND) {
  brandMock.current = brand;
  return render(
    <I18nextProvider i18n={i18n}>
      <ShareCardsSection
        rawWorkouts={[WORKOUT]}
        exerciseOptionsById={OPTIONS}
        unit="kg"
        isPending={false}
        isError={false}
        {...props}
      />
    </I18nextProvider>,
  );
}

async function openPreview() {
  fireEvent.click(await screen.findByTestId('share-open-max_weight-ex-bench'));
  await screen.findByTestId('share-preview-image');
}

describe('ShareCardsSection (PR 6.2, D-fase6-6 y D-fase6-7)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    tenancyMock.achievementsEnabled = true;
    tenancyMock.instagramHandle = null;
    await loadAllTranslations();
    await i18n.changeLanguage('en');
    drawing.renderShareCardBlob.mockResolvedValue(BLOB);
    drawing.loadLogoImage.mockResolvedValue(null);
    native.shareOrDownloadFile.mockResolvedValue('downloaded');
    URL.createObjectURL = vi.fn(() => 'blob:card');
    URL.revokeObjectURL = vi.fn();
  });

  it('con la motivación apagada no sale nada', () => {
    tenancyMock.achievementsEnabled = false;
    renderSection();
    expect(screen.queryByTestId('share-cards-section')).not.toBeInTheDocument();
  });

  it('cargando: no enseña tarjetas ni el vacío', () => {
    renderSection({ isPending: true });
    expect(screen.queryByTestId('share-open-max_weight-ex-bench')).not.toBeInTheDocument();
    expect(screen.queryByText('Nothing to share yet')).not.toBeInTheDocument();
  });

  it('error: avisa y deja reintentar', () => {
    const onRetry = vi.fn();
    renderSection({ isError: true, onRetry });
    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('vacío: sin entrenos no hay nada que compartir', () => {
    renderSection({ rawWorkouts: [] });
    expect(screen.getByText('Nothing to share yet')).toBeInTheDocument();
  });

  describe('tarjeta de la racha mientras carga el objetivo semanal (PR 7.6)', () => {
    // Cuatro semanas seguidas con un entreno: racha de 4 solo si la rutina pide 1 por semana.
    const FOUR_WEEKS = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'].map((day, i) => ({
      ...WORKOUT,
      id: `w-${String(i)}`,
      performed_on: day,
    }));
    const streakCard = () => document.querySelector('[data-testid^="share-open-streak"]');

    it('no se puede abrir mientras el objetivo carga', () => {
      renderSection({ rawWorkouts: FOUR_WEEKS, targetDaysPerWeek: 1, isTargetPending: true });
      expect(streakCard()).toBeDisabled();
    });

    it('se puede abrir cuando ya se tiene el objetivo', () => {
      renderSection({ rawWorkouts: FOUR_WEEKS, targetDaysPerWeek: 1, isTargetPending: false });
      expect(streakCard()).toBeEnabled();
    });

    it('el resto de tarjetas no esperan al objetivo', async () => {
      renderSection({ rawWorkouts: FOUR_WEEKS, targetDaysPerWeek: 1, isTargetPending: true });
      expect(await screen.findByTestId('share-open-max_weight-ex-bench')).toBeEnabled();
    });
  });

  it('con datos: lista las tarjetas con el peso en la unidad del cliente', async () => {
    renderSection({ unit: 'lb' });
    const open = await screen.findByTestId('share-open-max_weight-ex-bench');
    expect(open).toHaveAccessibleName(/Bench press · 220\.5 lb/);
  });

  it('la vista previa se dibuja una vez y "Compartir" pasa la imagen a la descarga o al menú del móvil', async () => {
    renderSection();
    await openPreview();
    expect(screen.getByTestId('share-preview-image')).toHaveAttribute('src', 'blob:card');

    fireEvent.click(screen.getByTestId('share-action'));
    await screen.findByText('Image downloaded');
    expect(native.shareOrDownloadFile).toHaveBeenCalledWith(BLOB, 'athlete-core-record.png');
  });

  it('si la persona cierra el menú de compartir no sale ningún aviso', async () => {
    native.shareOrDownloadFile.mockResolvedValue('cancelled');
    renderSection();
    await openPreview();
    fireEvent.click(screen.getByTestId('share-action'));
    await waitFor(() => {
      expect(native.shareOrDownloadFile).toHaveBeenCalled();
    });
    // El botón vuelve a estar habilitado cuando acaba el intento: solo entonces se asierta.
    await waitFor(() => {
      expect(screen.getByTestId('share-action')).toBeEnabled();
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('si compartir falla, lo dice', async () => {
    native.shareOrDownloadFile.mockResolvedValue('failed');
    renderSection();
    await openPreview();
    fireEvent.click(screen.getByTestId('share-action'));
    expect(await screen.findByText('Could not share the image. Try again.')).toBeInTheDocument();
  });

  it('si no se puede crear la imagen, lo dice y no deja compartir', async () => {
    drawing.renderShareCardBlob.mockRejectedValue(new Error('no canvas'));
    renderSection();
    fireEvent.click(await screen.findByTestId('share-open-max_weight-ex-bench'));
    expect(await screen.findByText('Could not create the image. Try again.')).toBeInTheDocument();
    expect(screen.getByTestId('share-action')).toBeDisabled();
  });

  it('sin logo, la tarjeta lleva las iniciales; con logo, el logo', async () => {
    renderSection({}, { ...DEFAULT_BRAND, appName: 'Iron Lab' });
    await openPreview();
    const plain = drawing.renderShareCardBlob.mock.calls[0]?.[0] as ShareCardLayout;
    expect(plain.elements.some((e) => e.type === 'logo')).toBe(false);
    expect(plain.elements.some((e) => e.type === 'text' && e.text === 'IL')).toBe(true);
  });

  it('si el logo no carga, vuelve a las iniciales', async () => {
    drawing.loadLogoImage.mockResolvedValue(null);
    renderSection({}, { ...DEFAULT_BRAND, appName: 'Iron Lab', logoPath: 't/logo.png' });
    await openPreview();
    const layout = drawing.renderShareCardBlob.mock.calls[0]?.[0] as ShareCardLayout;
    expect(layout.elements.some((e) => e.type === 'logo')).toBe(false);
    expect(layout.elements.some((e) => e.type === 'text' && e.text === 'IL')).toBe(true);
  });

  it('si el logo carga, se pinta y no salen las iniciales', async () => {
    const image = {} as HTMLImageElement;
    drawing.loadLogoImage.mockResolvedValue(image);
    renderSection({}, { ...DEFAULT_BRAND, appName: 'Iron Lab', logoPath: 't/logo.png' });
    await openPreview();
    const [layout, , logo] = drawing.renderShareCardBlob.mock.calls[0] as [
      ShareCardLayout,
      unknown,
      unknown,
    ];
    expect(layout.elements.some((e) => e.type === 'logo')).toBe(true);
    expect(layout.elements.some((e) => e.type === 'text' && e.text === 'IL')).toBe(false);
    expect(logo).toBe(image);
  });

  it('el @usuario del coach sale en la tarjeta', async () => {
    tenancyMock.instagramHandle = 'iron.lab';
    renderSection();
    await openPreview();
    const layout = drawing.renderShareCardBlob.mock.calls[0]?.[0] as ShareCardLayout;
    expect(layout.elements.some((e) => e.type === 'text' && e.text.includes('iron.lab'))).toBe(
      true,
    );
  });

  it('en español, los textos de la tarjeta salen en español', async () => {
    await i18n.changeLanguage('es');
    renderSection();
    await openPreview();
    const layout = drawing.renderShareCardBlob.mock.calls[0]?.[0] as ShareCardLayout;
    expect(layout.elements.some((e) => e.type === 'text' && e.text === 'Récord personal')).toBe(
      true,
    );
  });
});
