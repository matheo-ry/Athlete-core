import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLocalToday } from './useLocalToday';

// "Hoy" no se queda con el día en que se abrió la pantalla: se recalcula al pasar la
// medianoche y al volver a la app.

describe('useLocalToday', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('da la fecha de hoy', () => {
    vi.setSystemTime(new Date(2026, 11, 10, 9, 0, 0));
    const { result } = renderHook(() => useLocalToday());
    expect(result.current).toBe('2026-12-10');
  });

  it('cambia de día al pasar la medianoche con la app a la vista', () => {
    vi.setSystemTime(new Date(2026, 11, 10, 23, 59, 0));
    const { result } = renderHook(() => useLocalToday());
    expect(result.current).toBe('2026-12-10');

    act(() => {
      vi.advanceTimersByTime(2 * 60_000);
    });

    expect(result.current).toBe('2026-12-11');
  });

  it('al volver a la app por la mañana, usa el día de hoy y no el de ayer', () => {
    vi.setSystemTime(new Date(2026, 11, 10, 22, 0, 0));
    const { result } = renderHook(() => useLocalToday());

    // El teléfono estuvo suspendido: los temporizadores no corrieron, pero el reloj sí.
    vi.setSystemTime(new Date(2026, 11, 11, 7, 30, 0));
    act(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current).toBe('2026-12-11');
  });
});
