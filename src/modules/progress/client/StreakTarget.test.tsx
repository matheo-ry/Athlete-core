import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '@/core/auth';
import { i18n } from '@/core/i18n';
import { TenancyProvider } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { loadAllTranslations } from '@/test/load-translations';

import type { RawWorkout } from '../model/exercise-history';
import { StreakCard } from './StreakCard';

// La racha pide los días de entreno de la rutina, no siempre 4 (D-130, D-fase7-6, PR 7.6).

const progressApi = vi.hoisted(() => ({
  fetchClientWorkouts: vi.fn<(tenantId: string, clientId: string) => Promise<RawWorkout[]>>(),
  fetchCurrentClientProgramId:
    vi.fn<(tenantId: string, clientId: string) => Promise<string | null>>(),
}));
vi.mock('../api/progress-api', () => progressApi);

const targetApi = vi.hoisted(() => ({
  fetchWeeklyTarget: vi.fn<() => Promise<number | null>>(),
}));
vi.mock('../api/weekly-target-api', () => targetApi);

const exercisesApi = vi.hoisted(() => ({ fetchExercises: vi.fn().mockResolvedValue([]) }));
vi.mock('@/modules/exercises/api/exercises-api', () => exercisesApi);

function workout(id: string, performedOn: string): RawWorkout {
  return {
    id,
    performed_on: performedOn,
    started_at: `${performedOn}T10:00:00Z`,
    closed_at: `${performedOn}T10:45:00Z`,
    day_number: 1,
    program_id: 'prog-1',
    programs: { id: 'prog-1', name: 'Rutina de 3 días' },
    workout_exercises: [],
  };
}

// Viernes 2026-11-27; la semana empieza el lunes 23. Tres entrenos esta semana.
const THREE_THIS_WEEK = [
  workout('w-1', '2026-11-23'),
  workout('w-2', '2026-11-24'),
  workout('w-3', '2026-11-25'),
];

async function renderCard() {
  await loadAllTranslations();
  const email = 'client@example.test';
  const auth = createFakeAuthService({ signedInAs: email });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    initialSettings: {
      [TEST_TENANTS.iron.id]: { intensityScale: 'rir', achievementsEnabled: true },
    },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <AuthProvider service={auth}>
          <TenancyProvider source={tenancy}>
            <MemoryRouter>
              <StreakCard />
            </MemoryRouter>
          </TenancyProvider>
        </AuthProvider>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe('StreakCard con el objetivo de la rutina (PR 7.6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 27, 12, 0));
    progressApi.fetchCurrentClientProgramId.mockResolvedValue('prog-1');
    progressApi.fetchClientWorkouts.mockResolvedValue(THREE_THIS_WEEK);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('con una rutina de 3 días, tres entrenos completan la semana', async () => {
    targetApi.fetchWeeklyTarget.mockResolvedValue(3);

    await renderCard();

    await screen.findByTestId('week-tracker');
    expect(screen.getByTestId('streak-count')).toHaveTextContent('1');
    expect(screen.getByTestId('streak-subtitle')).toHaveTextContent('3');
  });

  it('sin rutina en curso la racha sigue pidiendo 4: tres entrenos no bastan', async () => {
    targetApi.fetchWeeklyTarget.mockResolvedValue(null);

    await renderCard();

    await screen.findByTestId('week-tracker');
    expect(screen.getByTestId('streak-count')).toHaveTextContent('0');
  });

  it('si no se puede leer la rutina, la racha no se esconde y pide 4', async () => {
    targetApi.fetchWeeklyTarget.mockRejectedValue(new Error('offline'));

    await renderCard();

    await screen.findByTestId('week-tracker');
    expect(screen.getByTestId('streak-count')).toHaveTextContent('0');
  });
});
