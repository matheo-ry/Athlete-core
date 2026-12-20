import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { REST_NOTIFICATION_ID, restTimerStore, useRestTimer } from './rest-timer-store';

const native = vi.hoisted(() => ({
  scheduleLocalNotification: vi.fn(),
  cancelLocalNotification: vi.fn(),
}));
vi.mock('@/core/native', () => native);

const TEXTS = { title: 'Descanso', body: 'A por la siguiente serie' };
const NOW = 1_000_000;

describe('restTimerStore: el descanso de toda la app (D-123, D-135)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restTimerStore.reset();
  });

  it('empezar un descanso lo publica y programa el aviso del móvil a su hora', () => {
    const { result } = renderHook(() => useRestTimer());
    expect(result.current).toBeNull();

    act(() => {
      restTimerStore.start('w-1', 90, TEXTS, NOW);
    });

    expect(result.current).toMatchObject({ workoutId: 'w-1', endsAtMs: NOW + 90_000 });
    expect(native.scheduleLocalNotification).toHaveBeenCalledWith({
      id: REST_NOTIFICATION_ID,
      title: TEXTS.title,
      body: TEXTS.body,
      at: new Date(NOW + 90_000),
    });
  });

  it('pausar cancela el aviso y reanudar lo programa con lo que quedaba', () => {
    const { result } = renderHook(() => useRestTimer());
    act(() => {
      restTimerStore.start('w-1', 60, TEXTS, NOW);
      restTimerStore.pause(NOW + 20_000);
    });
    expect(result.current?.endsAtMs).toBeNull();
    expect(native.cancelLocalNotification).toHaveBeenCalledWith(REST_NOTIFICATION_ID);

    act(() => {
      restTimerStore.resume(NOW + 50_000);
    });
    expect(result.current?.endsAtMs).toBe(NOW + 50_000 + 40_000);
    expect(native.scheduleLocalNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({ at: new Date(NOW + 90_000) }),
    );
  });

  it('ajustar suma o resta segundos y reprograma el aviso', () => {
    renderHook(() => useRestTimer());
    act(() => {
      restTimerStore.start('w-1', 60, TEXTS, NOW);
      restTimerStore.adjust(15, NOW);
    });
    expect(native.scheduleLocalNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({ at: new Date(NOW + 75_000) }),
    );
  });

  it('parar acaba el descanso y cancela el aviso', () => {
    const { result } = renderHook(() => useRestTimer());
    act(() => {
      restTimerStore.start('w-1', 60, TEXTS, NOW);
      restTimerStore.stop();
    });
    expect(result.current).toBeNull();
    expect(native.cancelLocalNotification).toHaveBeenCalledWith(REST_NOTIFICATION_ID);
  });

  it('sin descanso en marcha, pausar, reanudar, ajustar y atajos no hacen nada', () => {
    const { result } = renderHook(() => useRestTimer());
    act(() => {
      restTimerStore.pause(NOW);
      restTimerStore.resume(NOW);
      restTimerStore.adjust(15, NOW);
      restTimerStore.preset(90, NOW);
    });
    expect(result.current).toBeNull();
    expect(native.scheduleLocalNotification).not.toHaveBeenCalled();
    expect(restTimerStore.manualSecondsFor('w-1')).toBeNull();
  });

  it('un atajo cambia el descanso y se recuerda solo para ese entreno', () => {
    const { result } = renderHook(() => useRestTimer());
    act(() => {
      restTimerStore.start('w-1', 60, TEXTS, NOW);
      restTimerStore.preset(120, NOW);
    });
    expect(result.current?.endsAtMs).toBe(NOW + 120_000);
    expect(restTimerStore.manualSecondsFor('w-1')).toBe(120);
    expect(restTimerStore.manualSecondsFor('w-2')).toBeNull();
    expect(native.scheduleLocalNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({ at: new Date(NOW + 120_000) }),
    );
  });

  it('empezar otro descanso sustituye al anterior', () => {
    const { result } = renderHook(() => useRestTimer());
    act(() => {
      restTimerStore.start('w-1', 60, TEXTS, NOW);
      restTimerStore.start('w-1', 30, TEXTS, NOW + 10_000);
    });
    expect(result.current?.endsAtMs).toBe(NOW + 10_000 + 30_000);
    expect(native.scheduleLocalNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({ at: new Date(NOW + 10_000 + 30_000) }),
    );
  });
});
