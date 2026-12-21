import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeFlagsSource } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { renderApp, renderAppAs } from '@/test/render-app';

import type { ClientProgram } from '../model/assignments';
import type { ClientWorkoutAlerts } from '../model/coach-alerts';

const assignmentsApi = vi.hoisted(() => ({
  fetchClientPrograms: vi.fn<() => Promise<ClientProgram[]>>(),
  fetchProgramsOfClient: vi.fn(),
  assignProgram: vi.fn(),
}));
vi.mock('../api/assignments-api', () => assignmentsApi);

const workoutAlerts = vi.hoisted(() => ({
  useWorkoutAlerts: vi.fn(),
}));
vi.mock('../api/useWorkoutAlerts', () => workoutAlerts);

// Los días de entreno de cada bloque (Fase 7): la lectura de rutinas no los trae.
const trainingDays = vi.hoisted(() => ({
  useTrainingDaysByBlock: vi.fn(),
}));
vi.mock('../api/useTrainingDaysByBlock', () => trainingDays);

async function anaUserId(): Promise<string> {
  const members = await createFakeTenancySource().listMembers(TEST_TENANTS.iron.id);
  return members.find((member) => member.displayName === 'Ana Cliente')?.userId ?? '';
}

function activeProgramRow(clientId: string): ClientProgram {
  return {
    id: 'prog-1',
    name: 'Fuerza base',
    clientId,
    startsOn: '2026-11-01',
    endedAt: null,
    mode: 'calendar',
    startBlockId: null,
    blocks: [{ id: 'b1', cycleDays: 7, laps: 4 }],
  };
}

describe('módulo programs: tarjeta de avisos del coach (PR 2.18, PR 3.14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    trainingDays.useTrainingDaysByBlock.mockReturnValue({
      isSuccess: true,
      data: new Map<string, number>(),
    });
  });

  it('muestra aviso de cliente sin entrenar desde hace 7 días', async () => {
    const anaId = await anaUserId();
    assignmentsApi.fetchClientPrograms.mockResolvedValue([activeProgramRow(anaId)]);

    const alertsMap = new Map<string, ClientWorkoutAlerts>();
    alertsMap.set(anaId, {
      daysSinceLastWorkout: 7,
      exerciseReplacement: null,
    });
    workoutAlerts.useWorkoutAlerts.mockReturnValue({ isSuccess: true, data: alertsMap });

    await renderAppAs('coach@example.test', '/coach');

    expect(await screen.findByRole('heading', { name: 'Programs to look at' })).toBeVisible();
    expect(screen.getByText('Ana Cliente')).toBeVisible();
    expect(screen.getByText('Has not trained for 7 days')).toBeVisible();

    const link = screen.getByRole('link', { name: /Ana Cliente/ });
    expect(link).toHaveAttribute('href', `/coach/clients/${anaId}`);
  });

  it('muestra aviso de ejercicio cambiado 3 veces en 4 semanas', async () => {
    const anaId = await anaUserId();
    assignmentsApi.fetchClientPrograms.mockResolvedValue([activeProgramRow(anaId)]);

    const alertsMap = new Map<string, ClientWorkoutAlerts>();
    alertsMap.set(anaId, {
      daysSinceLastWorkout: 2,
      exerciseReplacement: {
        exerciseName: 'Press horizontal',
        times: 3,
      },
    });
    workoutAlerts.useWorkoutAlerts.mockReturnValue({ isSuccess: true, data: alertsMap });

    await renderAppAs('coach@example.test', '/coach');

    expect(await screen.findByRole('heading', { name: 'Programs to look at' })).toBeVisible();
    expect(screen.getByText('Ana Cliente')).toBeVisible();
    expect(screen.getByText('Changed Press horizontal 3 times in 4 weeks')).toBeVisible();
  });

  it('si los avisos fallan, lo dice y deja reintentar', async () => {
    const anaId = await anaUserId();
    assignmentsApi.fetchClientPrograms.mockResolvedValue([activeProgramRow(anaId)]);
    const refetch = vi.fn();
    workoutAlerts.useWorkoutAlerts.mockReturnValue({ isSuccess: false, isError: true, refetch });

    const { user } = await renderAppAs('coach@example.test', '/coach');

    expect(await screen.findByText('Could not load the alerts.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  describe('avisos nuevos del radar (Fase 7)', () => {
    // Una rutina semanal que pide 4 entrenos desde hace semanas, y 1 solo entreno reciente.
    function lowComplianceSetup(anaId: string) {
      assignmentsApi.fetchClientPrograms.mockResolvedValue([
        {
          ...activeProgramRow(anaId),
          startsOn: '2026-01-05',
          blocks: [{ id: 'b1', cycleDays: 7, laps: null }],
        },
      ]);
      trainingDays.useTrainingDaysByBlock.mockReturnValue({
        isSuccess: true,
        data: new Map([['b1', 4]]),
      });
      workoutAlerts.useWorkoutAlerts.mockReturnValue({
        isSuccess: true,
        data: new Map<string, ClientWorkoutAlerts>([
          [anaId, { daysSinceLastWorkout: 2, workoutDates: [] }],
        ]),
      });
    }

    it('con el flag encendido, avisa de que cumple poco su rutina', async () => {
      const anaId = await anaUserId();
      lowComplianceSetup(anaId);

      await renderAppAs('coach@example.test', '/coach');

      expect(await screen.findByRole('heading', { name: 'Programs to look at' })).toBeVisible();
      expect(screen.getByText('Meeting 0% of their program (last 2 weeks)')).toBeVisible();
    });

    it('con el flag apagado, los avisos son los de siempre', async () => {
      const anaId = await anaUserId();
      lowComplianceSetup(anaId);

      await renderApp('/coach', {
        auth: createFakeAuthService({ signedInAs: 'coach@example.test' }),
        flags: createFakeFlagsSource({ [TEST_TENANTS.iron.id]: ['programs'] }),
      });

      expect(await screen.findByRole('heading', { name: 'Programs to look at' })).toBeVisible();
      expect(screen.queryByText(/Meeting/)).not.toBeInTheDocument();
      expect(screen.getByText('All your clients have a program.')).toBeVisible();
    });

    it('quien dejó de entrenar hace más de 12 semanas lo dice', async () => {
      const anaId = await anaUserId();
      assignmentsApi.fetchClientPrograms.mockResolvedValue([activeProgramRow(anaId)]);
      workoutAlerts.useWorkoutAlerts.mockReturnValue({
        isSuccess: true,
        data: new Map<string, ClientWorkoutAlerts>([
          [anaId, { daysSinceLastWorkout: null, trainedBefore: true }],
        ]),
      });

      await renderAppAs('coach@example.test', '/coach');

      expect(await screen.findByText('Has not trained for over 12 weeks')).toBeVisible();
    });

    it('un error en los días de entreno se dice y deja reintentar', async () => {
      const anaId = await anaUserId();
      assignmentsApi.fetchClientPrograms.mockResolvedValue([activeProgramRow(anaId)]);
      workoutAlerts.useWorkoutAlerts.mockReturnValue({ isSuccess: true, data: new Map() });
      trainingDays.useTrainingDaysByBlock.mockReturnValue({
        isSuccess: false,
        isError: true,
        refetch: vi.fn(),
      });

      await renderAppAs('coach@example.test', '/coach');

      expect(await screen.findByText('Could not load the alerts.')).toBeVisible();
    });
  });
});
