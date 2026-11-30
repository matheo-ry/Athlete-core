import { describe, expect, it } from 'vitest';

import { trialStatus } from './trial-status';

describe('trialStatus (PR 5.7 y 5.8)', () => {
  it('sin prueba, none', () => {
    expect(trialStatus(null, Date.parse('2026-11-30T12:00:00Z'), 'UTC')).toEqual({ kind: 'none' });
  });

  it('recién empezada una prueba de 7 días: quedan 7', () => {
    const now = Date.parse('2026-11-30T12:00:00Z');
    const ends = new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
    expect(trialStatus(ends, now, 'Europe/Madrid')).toEqual({ kind: 'trial', daysLeft: 7 });
  });

  it('cuenta días del calendario: el número no cambia a lo largo del día', () => {
    const ends = '2026-12-07T12:00:00Z';
    expect(trialStatus(ends, Date.parse('2026-11-30T00:30:00Z'), 'UTC')).toEqual({
      kind: 'trial',
      daysLeft: 7,
    });
    expect(trialStatus(ends, Date.parse('2026-11-30T23:30:00Z'), 'UTC')).toEqual({
      kind: 'trial',
      daysLeft: 7,
    });
  });

  it('los días son los de la zona del usuario, no los de UTC', () => {
    // Acaba el 7 a las 23:30 UTC: en Madrid ya es el día 8; en Nueva York, el 7.
    const ends = '2026-12-07T23:30:00Z';
    const now = Date.parse('2026-11-30T12:00:00Z');
    expect(trialStatus(ends, now, 'Europe/Madrid')).toEqual({ kind: 'trial', daysLeft: 8 });
    expect(trialStatus(ends, now, 'America/New_York')).toEqual({ kind: 'trial', daysLeft: 7 });
  });

  it('el último día, quedan 0', () => {
    expect(trialStatus('2026-11-30T20:00:00Z', Date.parse('2026-11-30T08:00:00Z'), 'UTC')).toEqual({
      kind: 'trial',
      daysLeft: 0,
    });
  });

  it('acabada (o justo en el instante del fin), ended', () => {
    const now = Date.parse('2026-11-30T12:00:00Z');
    expect(trialStatus('2026-11-29T12:00:00Z', now, 'UTC')).toEqual({ kind: 'ended' });
    expect(trialStatus('2026-11-30T12:00:00Z', now, 'UTC')).toEqual({ kind: 'ended' });
  });
});
