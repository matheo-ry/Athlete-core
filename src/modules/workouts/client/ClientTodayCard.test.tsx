import { fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import type { ClientToday, ProgramBlock, ProgramDay } from '@/modules/programs';
import type * as ProgramsModule from '@/modules/programs';
import { loadAllTranslations } from '@/test/load-translations';

import { ClientTodayCard } from './ClientTodayCard';

const DAY = {
  dayNumber: 1,
  name: 'Empuje',
  kind: 'training',
  exercises: [],
} as unknown as ProgramDay;
const BLOCK = { id: 'b-1', days: [DAY] } as unknown as ProgramBlock;

let mockToday: ClientToday;
vi.mock('@/modules/programs', async (importOriginal) => ({
  ...(await importOriginal<typeof ProgramsModule>()),
  useClientToday: () => mockToday,
  useDaySummary: () => () => '',
  useDayTitle: () => () => 'Día 1',
  shortDate: () => '',
}));

vi.mock('@/core/native', () => ({ canLogWorkouts: () => true }));

vi.mock('../api/useActiveWorkout', () => ({
  useActiveWorkout: () => ({ data: null, isSuccess: true }),
}));
vi.mock('../api/useWorkoutOwnership', () => ({
  useWorkoutOwnership: () => ({ kind: 'free' }),
}));

const mockStart = vi.fn();
vi.mock('../api/useStartWorkout', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useStartWorkout: () => ({ start: mockStart, isReady: true, isPending: false }),
}));

async function renderCard() {
  await loadAllTranslations();
  return render(
    <MemoryRouter>
      <I18nextProvider i18n={i18n}>
        <ClientTodayCard />
      </I18nextProvider>
    </MemoryRouter>,
  );
}

describe('ClientTodayCard', () => {
  beforeEach(() => {
    mockStart.mockReset();
  });

  it('si no se pudo cargar la rutina, lo dice y deja reintentar', async () => {
    const retry = vi.fn();
    mockToday = { status: 'error', retry };
    await renderCard();

    expect(screen.getByText(i18n.t('workouts.today.loadError'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('core.ui.retry') }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('si no se puede iniciar el entreno, avisa en vez de no hacer nada', async () => {
    mockToday = {
      status: 'ready',
      program: { id: 'p-1' } as never,
      document: {} as never,
      block: BLOCK,
      today: DAY,
    };
    mockStart.mockRejectedValue(new Error('storage full'));
    await renderCard();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('workouts.today.start') }));

    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('workouts.today.startError'));
  });
});
