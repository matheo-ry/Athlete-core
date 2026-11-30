import { describe, expect, it } from 'vitest';

import { daysBetween, projectFourWeeks } from './trial-projection';

describe('daysBetween', () => {
  it('cuenta días entre fechas, también al cambiar de mes', () => {
    expect(daysBetween('2026-11-02', '2026-11-09')).toBe(7);
    expect(daysBetween('2026-10-30', '2026-11-02')).toBe(3);
    expect(daysBetween('2026-11-02', '2026-11-02')).toBe(0);
  });
});

describe('projectFourWeeks (D-fase5-15)', () => {
  it('sin 2 puntos o en el mismo día no hay proyección', () => {
    expect(projectFourWeeks([], { allowDecline: false })).toBeNull();
    expect(projectFourWeeks([{ date: '2026-11-02', value: 100 }], { allowDecline: false })).toBe(
      null,
    );
    expect(
      projectFourWeeks(
        [
          { date: '2026-11-02', value: 100 },
          { date: '2026-11-02', value: 105 },
        ],
        { allowDecline: false },
      ),
    ).toBeNull();
  });

  it('un progreso lento se extiende sin tope', () => {
    // +1 kg por semana → +4 kg en 4 semanas (menos del 10 %).
    const projection = projectFourWeeks(
      [
        { date: '2026-11-09', value: 101 },
        { date: '2026-11-02', value: 100 },
      ],
      { allowDecline: false },
    );
    expect(projection).toEqual({ fromValue: 101, projectedValue: 105, isCapped: false });
  });

  it('un progreso rápido se recorta al 10 % del último valor', () => {
    const projection = projectFourWeeks(
      [
        { date: '2026-11-02', value: 100 },
        { date: '2026-11-05', value: 110 },
      ],
      { allowDecline: false },
    );
    expect(projection?.projectedValue).toBeCloseTo(121);
    expect(projection?.isCapped).toBe(true);
  });

  it('las bajadas solo se proyectan si se permiten, y con tope', () => {
    const points = [
      { date: '2026-11-02', value: 100 },
      { date: '2026-11-09', value: 90 },
    ];
    expect(projectFourWeeks(points, { allowDecline: false })?.projectedValue).toBe(90);
    expect(projectFourWeeks(points, { allowDecline: true })?.projectedValue).toBeCloseTo(81);
  });
});
