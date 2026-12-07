import { afterEach, describe, expect, it, vi } from 'vitest';

import { daysAgo } from './useWorkoutAlerts';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv('TZ', 'Europe/Madrid');
});

describe('daysAgo', () => {
  it.each(['Europe/Madrid', 'America/New_York', 'Pacific/Auckland'])(
    'resta días de calendario en %s sin correrse un día',
    (zone) => {
      vi.stubEnv('TZ', zone);

      expect(daysAgo('2026-12-07', 28)).toBe('2026-11-09');
      expect(daysAgo('2026-03-02', 2)).toBe('2026-02-28');
    },
  );
});
