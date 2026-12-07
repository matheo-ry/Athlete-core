import { act, renderHook } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import type { ActiveWorkout } from '../model/active-workout';
import { REMINDER_AFTER_MS, TIMEOUT_AFTER_MS, reminderId } from '../model/workout-timers';
import { useWorkoutLifecycle } from './useWorkoutLifecycle';

const NOW = Date.parse('2026-11-20T12:00:00Z');
const TENANT_ID = 'tenant-1';

interface Mocks {
  workout: ActiveWorkout | null;
  ownership: { kind: string };
  openIds: ReadonlySet<string> | null;
  queue: { id: string }[];
  queueList: ReturnType<typeof vi.fn>;
  isWorkoutOpen: ReturnType<typeof vi.fn>;
  save: ReturnType<typeof vi.fn>;
  setNotice: ReturnType<typeof vi.fn>;
  forget: ReturnType<typeof vi.fn>;
  refresh: ReturnType<typeof vi.fn>;
  schedule: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
  resumeCallbacks: (() => void)[];
}

const mocks = vi.hoisted((): Mocks => ({
  workout: null,
  ownership: { kind: 'mine' },
  openIds: null as ReadonlySet<string> | null,
  queue: [] as { id: string }[],
  queueList: vi.fn(),
  isWorkoutOpen: vi.fn(),
  save: vi.fn(),
  setNotice: vi.fn(),
  forget: vi.fn(),
  refresh: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
  resumeCallbacks: [],
}));

vi.mock('@/core/native', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  cancelLocalNotification: mocks.cancel,
  scheduleLocalNotification: mocks.schedule,
  getUploadQueue: () => ({ list: mocks.queueList }),
  useUploadQueue: () => mocks.queue,
  onAppResume: (callback: () => void) => {
    mocks.resumeCallbacks.push(callback);
    return () => undefined;
  },
}));
vi.mock('@/core/tenancy', () => ({ useTenancy: () => ({ tenant: { id: TENANT_ID } }) }));
vi.mock('../api/remote-workout-api', () => ({ isWorkoutOpen: mocks.isWorkoutOpen }));
vi.mock('../api/useActiveWorkout', () => ({
  useActiveWorkout: () => ({ data: mocks.workout }),
  useSaveActiveWorkout: () => ({ mutate: mocks.save }),
  useForgetActiveWorkout: () => ({ mutate: mocks.forget }),
}));
vi.mock('../api/useTimedOutNotice', () => ({
  useSetTimedOutNotice: () => ({ mutate: mocks.setNotice }),
}));
vi.mock('../api/useWorkoutOwnership', () => ({
  useWorkoutOwnership: () => mocks.ownership,
  useKnownOpenWorkoutIds: () => mocks.openIds,
  useRefreshOpenWorkouts: () => mocks.refresh,
}));

function workout(lastChangedAt: string, done = false): ActiveWorkout {
  return {
    id: 'w-1',
    tenantId: TENANT_ID,
    programId: 'p-1',
    blockId: 'b-1',
    programDayId: 'd-1',
    dayNumber: 1,
    startedAt: lastChangedAt,
    lastChangedAt,
    closedAt: null,
    closeReason: null,
    deviceSince: null,
    lastExercise: 1,
    note: null,
    exercises: [
      {
        id: 'we-1',
        position: 1,
        exerciseId: 'ex-1',
        programDayExerciseId: null,
        measurement: 'weight_reps',
        isUnilateral: false,
        supersetGroup: null,
        restSeconds: null,
        coachNote: null,
        dayNote: null,
        prescribedSets: [],
        isSkipped: false,
        replacesExerciseId: null,
        changedAt: lastChangedAt,
        sets: [
          {
            id: 's-1',
            setNumber: 1,
            side: 'none',
            weightKg: done ? 60 : null,
            reps: done ? 8 : null,
            durationSeconds: null,
            distanceMeters: null,
            intensityType: null,
            intensityValue: null,
            isDone: done,
            isExtra: false,
            recordedAt: done ? lastChangedAt : null,
          },
        ],
      },
    ],
  };
}

function ago(ms: number): string {
  return new Date(NOW - ms).toISOString();
}

function wrapper({ children }: { children: ReactNode }) {
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

/** Deja pasar los `await` pendientes del hook antes de comprobar que algo NO ocurrió. */
async function settle() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) {
      await Promise.resolve();
    }
  });
}

function mount() {
  return renderHook(
    () => {
      useWorkoutLifecycle('user-1');
    },
    { wrapper },
  );
}

let onLine: { mockRestore: () => void } | null = null;

function setOnLine(value: boolean) {
  onLine?.mockRestore();
  onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value);
}

describe('useWorkoutLifecycle: lo que le pasa al entreno abierto (D-119, D-124, D-151, D-152)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);
    await loadAllTranslations();
    await i18n.changeLanguage('en');
    mocks.workout = null;
    mocks.ownership = { kind: 'mine' };
    mocks.openIds = null;
    mocks.queue = [];
    mocks.queueList.mockResolvedValue([]);
    mocks.isWorkoutOpen.mockResolvedValue(true);
    mocks.resumeCallbacks.length = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
    onLine?.mockRestore();
    onLine = null;
  });

  describe('recordatorio de las 6 horas', () => {
    it('programa el aviso 6 horas después del último cambio', () => {
      mocks.workout = workout(ago(60_000));
      mount();
      expect(mocks.schedule).toHaveBeenCalledWith(
        expect.objectContaining({
          id: reminderId(TENANT_ID),
          at: new Date(NOW - 60_000 + REMINDER_AFTER_MS),
        }),
      );
    });

    it('sin entreno, o con el entreno en otro móvil, cancela el aviso', () => {
      mount();
      expect(mocks.cancel).toHaveBeenCalledWith(reminderId(TENANT_ID));

      vi.clearAllMocks();
      mocks.workout = workout(ago(60_000));
      mocks.ownership = { kind: 'taken' };
      mount();
      expect(mocks.cancel).toHaveBeenCalledWith(reminderId(TENANT_ID));
      expect(mocks.schedule).not.toHaveBeenCalled();
    });
  });

  describe('cierre a las 12 horas', () => {
    it('si ya pasaron, lo cierra por tiempo y avisa si había series hechas', () => {
      mocks.workout = workout(ago(TIMEOUT_AFTER_MS + 1000), true);
      mount();
      expect(mocks.save).toHaveBeenCalledTimes(1);
      expect(mocks.save.mock.calls[0]?.[0]).toMatchObject({ closeReason: 'timeout' });
      expect(mocks.setNotice).toHaveBeenCalledWith(ago(TIMEOUT_AFTER_MS + 1000));
    });

    it('sin series hechas lo cierra pero no deja aviso', () => {
      mocks.workout = workout(ago(TIMEOUT_AFTER_MS + 1000), false);
      mount();
      expect(mocks.save).toHaveBeenCalledTimes(1);
      expect(mocks.setNotice).not.toHaveBeenCalled();
    });

    it('si falta poco, lo cierra cuando llega la hora, una sola vez', () => {
      mocks.workout = workout(ago(TIMEOUT_AFTER_MS - 5_000), true);
      mount();
      expect(mocks.save).not.toHaveBeenCalled();

      act(() => {
        vi.setSystemTime(NOW + 6_000);
        vi.advanceTimersByTime(6_000);
      });
      expect(mocks.save).toHaveBeenCalledTimes(1);

      act(() => {
        mocks.resumeCallbacks.forEach((callback) => {
          callback();
        });
      });
      expect(mocks.save).toHaveBeenCalledTimes(1);
    });

    it('al desmontar se cancela el temporizador y ya no lo cierra', () => {
      mocks.workout = workout(ago(TIMEOUT_AFTER_MS - 5_000), true);
      const { unmount } = mount();
      unmount();

      act(() => {
        vi.setSystemTime(NOW + 6_000);
        vi.advanceTimersByTime(6_000);
      });

      expect(mocks.save).not.toHaveBeenCalled();
    });

    it('al volver a la app con las 12 horas vencidas, lo cierra', () => {
      mocks.workout = workout(ago(TIMEOUT_AFTER_MS - 5_000), true);
      mount();
      expect(mocks.save).not.toHaveBeenCalled();

      act(() => {
        vi.setSystemTime(NOW + 6_000);
        mocks.resumeCallbacks.forEach((callback) => {
          callback();
        });
      });

      expect(mocks.save).toHaveBeenCalledTimes(1);
    });

    it('si lo tiene otro móvil, este no lo cierra', () => {
      mocks.workout = workout(ago(TIMEOUT_AFTER_MS + 1000), true);
      mocks.ownership = { kind: 'taken' };
      mount();
      expect(mocks.save).not.toHaveBeenCalled();
    });
  });

  describe('olvidar un entreno que se cerró en otro móvil', () => {
    function readyToForget() {
      mocks.workout = workout(ago(5 * 60_000));
      mocks.openIds = new Set<string>();
      setOnLine(true);
    }

    it('con la cola vacía y la nube diciendo que ya no está abierto, lo olvida', async () => {
      readyToForget();
      mocks.isWorkoutOpen.mockResolvedValue(false);
      mount();
      await act(async () => {
        await vi.waitFor(() => {
          expect(mocks.forget).toHaveBeenCalledTimes(1);
        });
      });
    });

    it('si la nube dice que sigue abierto, no lo olvida', async () => {
      readyToForget();
      mocks.isWorkoutOpen.mockResolvedValue(true);
      mount();
      await act(async () => {
        await vi.waitFor(() => {
          expect(mocks.isWorkoutOpen).toHaveBeenCalled();
        });
      });
      expect(mocks.forget).not.toHaveBeenCalled();
    });

    // Las guardas se comprueban con "la cola ni siquiera se consulta" (se consulta
    // en cuanto una guarda deja pasar) y, tras dejar correr los await, con "la nube
    // tampoco": un test síncrono daría verde aunque se quitara la guarda.
    it('si aún está en la cola de subida, no consulta nada ni lo olvida', async () => {
      readyToForget();
      mocks.queue = [{ id: 'w-1' }];
      mount();
      await settle();
      expect(mocks.queueList).not.toHaveBeenCalled();
      expect(mocks.isWorkoutOpen).not.toHaveBeenCalled();
      expect(mocks.forget).not.toHaveBeenCalled();
    });

    it('si es muy reciente, espera: aún puede no haber llegado a la cola', async () => {
      readyToForget();
      mocks.workout = workout(ago(5_000));
      mount();
      await settle();
      expect(mocks.queueList).not.toHaveBeenCalled();
      expect(mocks.isWorkoutOpen).not.toHaveBeenCalled();
      expect(mocks.forget).not.toHaveBeenCalled();
    });

    it('si no se sabe qué entrenos hay abiertos (sin leer), no hace nada', async () => {
      readyToForget();
      mocks.openIds = null;
      mount();
      await settle();
      expect(mocks.queueList).not.toHaveBeenCalled();
      expect(mocks.isWorkoutOpen).not.toHaveBeenCalled();
    });

    it('si el entreno sigue en la lista de abiertos de la nube, no pregunta', async () => {
      readyToForget();
      mocks.openIds = new Set(['w-1']);
      mount();
      await settle();
      expect(mocks.queueList).not.toHaveBeenCalled();
      expect(mocks.forget).not.toHaveBeenCalled();
    });

    it('sin conexión no pregunta a la nube ni lo olvida', async () => {
      readyToForget();
      setOnLine(false);
      mount();
      await settle();
      expect(mocks.queueList).not.toHaveBeenCalled();
      expect(mocks.isWorkoutOpen).not.toHaveBeenCalled();
      expect(mocks.forget).not.toHaveBeenCalled();
    });

    it('si la cola de verdad lo tiene al confirmar, no lo olvida', async () => {
      readyToForget();
      mocks.queueList.mockResolvedValue([{ id: 'w-1' }]);
      mocks.isWorkoutOpen.mockResolvedValue(false);
      mount();
      await act(async () => {
        await vi.waitFor(() => {
          expect(mocks.queueList).toHaveBeenCalled();
        });
      });
      expect(mocks.forget).not.toHaveBeenCalled();
    });
  });

  it('al volver a la app se vuelve a mirar qué entrenos hay abiertos', () => {
    mount();
    act(() => {
      mocks.resumeCallbacks.forEach((callback) => {
        callback();
      });
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });
});
