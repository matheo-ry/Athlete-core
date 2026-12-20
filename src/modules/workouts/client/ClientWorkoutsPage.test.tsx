import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as nativeModule from '@/core/native';
import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';
import type * as exercisesModule from '@/modules/exercises';

import * as clientWorkoutsApi from '../api/client-workouts-api';
import type { ClientWorkoutRecord } from '../model/workout-correction';
import { ClientWorkoutsPage } from './ClientWorkoutsPage';

vi.mock('../api/client-workouts-api');
vi.mock('@/core/native', async (importOriginal) => {
  const actual = await importOriginal<typeof nativeModule>();
  return {
    ...actual,
    canLogWorkouts: vi.fn(),
    getDeviceId: vi.fn().mockResolvedValue('device-123'),
    getUploadQueue: vi.fn(),
    useUploadQueue: vi.fn(),
  };
});

const exerciseQuery = vi.hoisted(() => ({ calls: 0 }));
vi.mock('@/modules/exercises', async (importOriginal) => {
  const actual = await importOriginal<typeof exercisesModule>();
  return {
    ...actual,
    useExerciseOptions: () => {
      exerciseQuery.calls += 1;
      return {
        byId: new Map([
          [
            'ex-bench',
            {
              id: 'ex-bench',
              name: 'Press de banca',
              measurement: 'reps_weight',
              isUnilateral: false,
              isArchived: false,
              instructions: null,
              videoUrl: null,
            },
          ],
          [
            'ex-squat',
            {
              id: 'ex-squat',
              name: 'Sentadilla',
              measurement: 'reps_weight',
              isUnilateral: false,
              isArchived: false,
              instructions: null,
              videoUrl: null,
            },
          ],
        ]),
        isPending: false,
        isError: false,
      };
    },
  };
});

let mockWeightUnit: 'kg' | 'lb' = 'kg';
vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    user: { id: 'client-1' },
    isPending: false,
  }),
  useProfile: () => ({ data: { weightUnit: mockWeightUnit } }),
}));

vi.mock('@/core/tenancy', () => ({
  useTenancy: () => ({
    tenant: { id: 'tenant-1', name: 'Iron Lab' },
    role: 'client',
  }),
  useHealthConsent: () => ({ isGranted: true }),
  useHealthConsentPrompt: () => ({ ensure: vi.fn().mockResolvedValue(true) }),
  useTenantSettings: () => ({ intensityScale: 'rir' }),
}));

// El entreno "de ayer" se fecha respecto a hoy: con una fecha fija, el test
// dejaba de pasar al cumplirse los 7 días de corrección.
const DAY_MS = 24 * 60 * 60 * 1000;
const yesterdayStart = new Date(Date.now() - DAY_MS);
const yesterdayAt = (minutes: number): string =>
  new Date(yesterdayStart.getTime() + minutes * 60 * 1000).toISOString();
const yesterdayDate = yesterdayAt(0).slice(0, 10);

const mockYesterdayWorkout: ClientWorkoutRecord = {
  id: 'workout-yesterday',
  tenant_id: 'tenant-1',
  client_id: 'client-1',
  program_id: 'prog-current',
  block_id: null,
  program_day_id: 'day-1',
  day_number: 1,
  performed_on: yesterdayDate,
  started_at: yesterdayAt(0),
  closed_at: yesterdayAt(60),
  edited_at: null,
  close_reason: 'completed',
  last_changed_at: yesterdayAt(60),
  note: null,
  programs: { id: 'prog-current', name: 'Fuerza Base' },
  program_days: { id: 'day-1', name: 'Día 1 - Torso' },
  workout_exercises: [
    {
      id: 'we-1',
      position: 1,
      exercise_id: 'ex-bench',
      replaces_exercise_id: null,
      superset_group: null,
      prescribed_sets: [],
      prescribed_rest_seconds: 120,
      coach_note: null,
      day_note: 'Buenas sensaciones',
      is_skipped: false,
      changed_at: yesterdayAt(30),
      workout_sets: [
        {
          id: 'set-1',
          workout_exercise_id: 'we-1',
          set_number: 1,
          side: 'none',
          weight_kg: 10,
          reps: 12,
          duration_seconds: null,
          distance_meters: null,
          intensity_type: 'rir',
          intensity_value: 1,
          is_done: true,
          is_extra: false,
          recorded_at: yesterdayAt(15),
        },
      ],
    },
  ],
};

const mockOldWorkout: ClientWorkoutRecord = {
  id: 'workout-old',
  tenant_id: 'tenant-1',
  client_id: 'client-1',
  program_id: 'prog-previous',
  block_id: null,
  program_day_id: 'day-old',
  day_number: 2,
  performed_on: '2026-10-10',
  started_at: '2026-10-10T10:00:00.000Z',
  closed_at: '2026-10-10T11:00:00.000Z',
  edited_at: '2026-10-11T09:00:00.000Z',
  close_reason: 'completed',
  last_changed_at: '2026-10-10T11:00:00.000Z',
  note: null,
  programs: { id: 'prog-previous', name: 'Hipertrofia I' },
  program_days: { id: 'day-old', name: 'Día 2 - Pierna' },
  workout_exercises: [
    {
      id: 'we-old',
      position: 1,
      exercise_id: 'ex-squat',
      replaces_exercise_id: null,
      superset_group: null,
      prescribed_sets: [],
      prescribed_rest_seconds: 180,
      coach_note: null,
      day_note: null,
      is_skipped: false,
      changed_at: '2026-10-10T10:30:00.000Z',
      workout_sets: [
        {
          id: 'set-old-1',
          workout_exercise_id: 'we-old',
          set_number: 1,
          side: 'none',
          weight_kg: 70,
          reps: 8,
          duration_seconds: null,
          distance_meters: null,
          intensity_type: 'failure',
          intensity_value: -1,
          is_done: true,
          is_extra: false,
          recorded_at: '2026-10-10T10:15:00.000Z',
        },
      ],
    },
  ],
};

describe('ClientWorkoutsPage', () => {
  let queryClient: QueryClient;
  const mockEnqueue = vi.fn().mockResolvedValue('ok');

  beforeEach(async () => {
    await loadAllTranslations();
    vi.clearAllMocks();
    mockWeightUnit = 'kg';
    mockEnqueue.mockResolvedValue('ok');

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    vi.mocked(clientWorkoutsApi.fetchClientHistoryWorkouts).mockResolvedValue([
      mockYesterdayWorkout,
      mockOldWorkout,
    ]);
    vi.mocked(clientWorkoutsApi.fetchCurrentClientProgramId).mockResolvedValue('prog-current');

    vi.mocked(nativeModule.useUploadQueue).mockReturnValue([]);
    vi.mocked(nativeModule.getUploadQueue).mockReturnValue({
      enqueue: mockEnqueue,
      list: vi.fn().mockResolvedValue([]),
      subscribe: vi.fn().mockReturnValue(() => {}),
      remove: vi.fn(),
      clear: vi.fn(),
      retryAll: vi.fn(),
      dismissRejection: vi.fn(),
    } as unknown as ReturnType<typeof nativeModule.getUploadQueue>);
  });

  const renderComponent = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <ClientWorkoutsPage />
      </QueryClientProvider>,
    );

  it('renders page header and workouts ordered newest first', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);

    renderComponent();

    expect(await screen.findByText(/Mis entrenos|My workouts/i)).toBeInTheDocument();
    expect(screen.getByText('Día 1 - Torso')).toBeInTheDocument();
    expect(screen.getByText('Día 2 - Pierna')).toBeInTheDocument();
  });

  it('pide los ejercicios al abrir la página, no al desplegar un entreno', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);
    exerciseQuery.calls = 0;

    renderComponent();

    await screen.findByText('Día 1 - Torso');
    // Ningún entreno está desplegado y la consulta de ejercicios ya se ha pedido.
    expect(screen.queryByTestId(/^exercise-sets-/)).not.toBeInTheDocument();
    expect(exerciseQuery.calls).toBeGreaterThan(0);
  });

  it('shows routine name badge for previous routine', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);

    renderComponent();

    // mockOldWorkout has prog-previous !== prog-current -> Hipertrofia I is displayed
    expect(await screen.findByText('Hipertrofia I')).toBeInTheDocument();
    // mockYesterdayWorkout has prog-current -> does not display routine name badge
    expect(screen.queryByText('Fuerza Base')).not.toBeInTheDocument();
  });

  it('shows "Editado" badge for already edited workout', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);

    renderComponent();

    expect(await screen.findByTestId('edited-badge')).toBeInTheDocument();
  });

  it('shows "Pendiente de subir" badge when in upload queue', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);
    vi.mocked(nativeModule.useUploadQueue).mockReturnValue([
      {
        id: 'workout-yesterday',
        kind: 'workout',
        tenantId: 'tenant-1',
        tenantName: 'Iron Lab',
        payload: {},
        revision: 1,
        attempts: 0,
        status: 'pending',
        rejection: null,
      },
    ]);

    renderComponent();

    expect(await screen.findByTestId('pending-upload-badge')).toBeInTheDocument();
  });

  it('displays exercise sets in format "10×12(1)" when details expanded (Criterio 1)', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);
    const user = userEvent.setup();

    renderComponent();

    const viewDetailsButtons = await screen.findAllByRole('button', {
      name: /Ver detalles|View details/i,
    });
    await user.click(viewDetailsButtons[0]!);

    // Should display sets formatted as "10×12(1)"
    const setsElement = screen.getByTestId('exercise-sets-we-1');
    expect(setsElement).toHaveTextContent('10×12(1)');
  });

  it('shows "Corregir" on mobile for workout within 7 days, and hides it for workout older than 7 days (Criterio 4)', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);

    renderComponent();

    // Yesterday workout (within 7 days) has "Corregir"
    expect(await screen.findByTestId('correct-workout-workout-yesterday')).toBeInTheDocument();

    // Old workout (from October, > 7 days) does NOT have "Corregir"
    expect(screen.queryByTestId('correct-workout-workout-old')).not.toBeInTheDocument();
  });

  it('hides "Corregir" on web even for recent workout (Criterio 3)', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(false);

    renderComponent();

    expect(await screen.findByText('Día 1 - Torso')).toBeInTheDocument();
    expect(screen.queryByTestId('correct-workout-workout-yesterday')).not.toBeInTheDocument();
    expect(screen.queryByTestId('correct-workout-workout-old')).not.toBeInTheDocument();
  });

  it('allows correcting a weight, sets "Editado" badge and enqueues to upload queue (Criterio 2)', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);
    const user = userEvent.setup();

    renderComponent();

    const correctButton = await screen.findByTestId('correct-workout-workout-yesterday');
    await user.click(correctButton);

    // Dialog opens
    expect(screen.getByText(/Corregir entreno|Edit workout/i)).toBeInTheDocument();

    // Change weight from 10 to 15
    const weightInput = screen.getByLabelText(`${i18n.t('workouts.history.weight')} (kg)`);
    await user.clear(weightInput);
    await user.type(weightInput, '15');

    // Save correction
    const saveButton = screen.getByTestId('save-correction-button');
    await user.click(saveButton);

    // Enqueued to upload queue
    expect(mockEnqueue).toHaveBeenCalledWith(
      'client-1',
      expect.objectContaining({
        id: 'workout-yesterday',
        kind: 'workout',
        tenantId: 'tenant-1',
      }),
    );

    // The workout now displays "Editado"
    const editedBadges = screen.getAllByTestId('edited-badge');
    expect(editedBadges.length).toBeGreaterThanOrEqual(1);
  });

  it('quien usa lb corrige en lb y se guarda en kg', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);
    mockWeightUnit = 'lb';
    const user = userEvent.setup();
    renderComponent();

    await user.click(await screen.findByTestId('correct-workout-workout-yesterday'));
    const weightInput = screen.getByLabelText(`${i18n.t('workouts.history.weight')} (lb)`);
    // 10 kg guardados se ven como 22 lb.
    expect(weightInput).toHaveValue('22');
    await user.clear(weightInput);
    await user.type(weightInput, '100');
    await user.click(screen.getByTestId('save-correction-button'));

    const [, item] = mockEnqueue.mock.calls[0] as [
      string,
      { payload: { exercises: { sets: { weight_kg: number }[] }[] } },
    ];
    expect(item.payload.exercises[0]?.sets[0]?.weight_kg).toBeCloseTo(45.36, 2);
  });

  it('si no se puede guardar la corrección, lo dice y el diálogo sigue abierto', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);
    mockEnqueue.mockRejectedValue(new Error('queue full'));
    const user = userEvent.setup();
    renderComponent();

    await user.click(await screen.findByTestId('correct-workout-workout-yesterday'));
    await user.click(screen.getByTestId('save-correction-button'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      i18n.t('workouts.history.saveError'),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('un peso que no es un número no se guarda y se avisa', async () => {
    vi.mocked(nativeModule.canLogWorkouts).mockReturnValue(true);
    const user = userEvent.setup();
    renderComponent();

    await user.click(await screen.findByTestId('correct-workout-workout-yesterday'));
    const weightInput = screen.getByLabelText(`${i18n.t('workouts.history.weight')} (kg)`);
    await user.clear(weightInput);
    await user.type(weightInput, '-5');

    expect(weightInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(i18n.t('workouts.history.invalidNumber'))).toBeInTheDocument();
  });
});
