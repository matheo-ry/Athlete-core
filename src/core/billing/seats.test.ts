import { describe, expect, it } from 'vitest';

import { canAddClient, canReactivateClient, seatUsage } from './seats';

describe('seatUsage', () => {
  it('con plazas libres', () => {
    const usage = seatUsage({ active: 7, max: 10 });
    expect(usage).toEqual({
      used: 7,
      max: 10,
      free: 3,
      isFull: false,
      isOverLimit: false,
      excess: 0,
    });
    expect(canAddClient(usage)).toBe(true);
    expect(canReactivateClient(usage)).toBe(true);
  });

  it('justo en el límite: lleno pero sin pasarse', () => {
    const usage = seatUsage({ active: 30, max: 30 });
    expect(usage.free).toBe(0);
    expect(usage.isFull).toBe(true);
    expect(usage.isOverLimit).toBe(false);
    expect(canAddClient(usage)).toBe(false);
  });

  it('por encima del límite (D-fase5-10): no se añade ni se reactiva, y dice cuántos sobran', () => {
    const usage = seatUsage({ active: 31, max: 30 });
    expect(usage.isOverLimit).toBe(true);
    expect(usage.isFull).toBe(true);
    expect(usage.free).toBe(0);
    expect(usage.excess).toBe(1);
    expect(canAddClient(usage)).toBe(false);
    expect(canReactivateClient(usage)).toBe(false);
  });

  it('sin límite (max null)', () => {
    const usage = seatUsage({ active: 500, max: null });
    expect(usage).toEqual({
      used: 500,
      max: null,
      free: null,
      isFull: false,
      isOverLimit: false,
      excess: 0,
    });
    expect(canAddClient(usage)).toBe(true);
  });
});
