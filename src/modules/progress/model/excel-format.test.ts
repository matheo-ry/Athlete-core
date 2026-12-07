import { describe, expect, it } from 'vitest';

import { buildExcelFileName, formatSetTextForExcel } from './excel-format';
import type { ExcelTranslations } from './excel-format';
import type { RawWorkoutSet } from './exercise-history';

const T = {
  sideRight: 'D: ',
  sideLeft: 'I: ',
  fileName: 'entrenos',
} as unknown as ExcelTranslations;

function set(partial: Partial<RawWorkoutSet>): RawWorkoutSet {
  return {
    id: 's',
    set_number: 1,
    side: 'none',
    weight_kg: 40,
    reps: 8,
    duration_seconds: null,
    distance_meters: null,
    intensity_type: null,
    intensity_value: null,
    is_done: true,
    recorded_at: '2026-10-06T18:00:00Z',
    ...partial,
  };
}

describe('formatSetTextForExcel: intensidad', () => {
  it.each([
    ['rpe', 8, '40X8(2)'],
    ['rpe', 10, '40X8(0)'],
    ['rpe', 11, '40X8(0)'],
    ['rir', null, '40X8'],
    ['otro', 3, '40X8(3)'],
    ['failure', null, '40X8(F)'],
  ] as const)('%s con valor %s → %s', (type, value, expected) => {
    const text = formatSetTextForExcel(
      set({ intensity_type: type, intensity_value: value }),
      'weight_reps',
      false,
      T,
    );

    expect(text).toBe(expected);
  });

  it('sin peso ni repeticiones, 0X0', () => {
    expect(
      formatSetTextForExcel(set({ weight_kg: null, reps: null }), 'weight_reps', false, T),
    ).toBe('0X0');
  });
});

describe('buildExcelFileName: nombre sin letras latinas', () => {
  it('no deja el doble guion cuando el nombre no tiene letras latinas', () => {
    expect(buildExcelFileName('Ли Лэй', T, '2026-10-06')).toBe('entrenos-2026-10-06.xlsx');
  });
});
