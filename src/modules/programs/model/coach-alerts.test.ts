import { describe, expect, it } from 'vitest';

import { parseClientPrograms, routinesByClient } from './assignments';
import { coachAlerts } from './coach-alerts';

const TODAY = '2026-11-16'; // lunes

function row(id: string, clientId: string, startsOn: string, laps: number | null) {
  return {
    id,
    name: `Rutina ${id}`,
    client_id: clientId,
    starts_on: startsOn,
    start_block_id: null,
    mode: 'calendar',
    program_blocks: [{ id: `${id}-b`, position: 1, cycle_days: 7, laps }],
  };
}

const CLIENTS = ['ana', 'bruno', 'carla', 'diego', 'elena', 'fran'].map((name) => ({
  userId: name,
  displayName: name,
}));

describe('coachAlerts', () => {
  const routines = routinesByClient(
    parseClientPrograms([
      // Ana: sin fecha de fin. No da aviso.
      row('a', 'ana', '2026-11-02', null),
      // Bruno: 2 semanas desde el 9: termina el 22, dentro de 6 días.
      row('b', 'bruno', '2026-11-09', 2),
      // Diego: 1 semana desde el 2: terminó el 8 y se repite.
      row('d', 'diego', '2026-11-02', 1),
      // Elena: 8 semanas: termina lejos.
      row('e', 'elena', '2026-11-09', 8),
      // Fran: se le acaba el 22, pero ya tiene la próxima asignada.
      row('f1', 'fran', '2026-11-09', 2),
      row('f2', 'fran', '2026-11-23', null),
    ]),
    TODAY,
  );

  it('avisa de quien no tiene rutina, de la que se repite y de la que termina en 7 días', () => {
    expect(coachAlerts(CLIENTS, routines, TODAY)).toEqual([
      { kind: 'noProgram', clientId: 'carla', clientName: 'carla' },
      { kind: 'repeating', clientId: 'diego', clientName: 'diego' },
      { kind: 'endsSoon', clientId: 'bruno', clientName: 'bruno', endsOn: '2026-11-22' },
    ]);
  });

  it('sin avisos, la lista queda vacía', () => {
    const [ana] = CLIENTS;
    if (ana === undefined) throw new Error('falta la clienta');
    expect(coachAlerts([ana], routines, TODAY)).toEqual([]);
  });

  it('quien solo tiene una próxima no da aviso: ya está resuelto', () => {
    const upcoming = routinesByClient(
      parseClientPrograms([row('x', 'carla', '2026-11-30', null)]),
      TODAY,
    );
    expect(coachAlerts([{ userId: 'carla', displayName: 'carla' }], upcoming, TODAY)).toEqual([]);
  });

  it('avisa de cliente sin entrenar desde hace 7 días (D-128)', () => {
    const [ana] = CLIENTS;
    if (ana === undefined) throw new Error('falta clienta');
    const workoutAlerts = new Map([
      ['ana', { daysSinceLastWorkout: 7, exerciseReplacement: null }],
    ]);

    expect(coachAlerts([ana], routines, TODAY, workoutAlerts)).toEqual([
      { kind: 'notTrained', clientId: 'ana', clientName: 'ana', days: 7 },
    ]);
  });

  it('avisa de cliente que cambió el mismo ejercicio 3 veces en 4 semanas (D-128)', () => {
    const [ana] = CLIENTS;
    if (ana === undefined) throw new Error('falta clienta');
    const workoutAlerts = new Map([
      [
        'ana',
        {
          daysSinceLastWorkout: 2,
          exerciseReplacement: { exerciseName: 'Press horizontal', times: 3 },
        },
      ],
    ]);

    expect(coachAlerts([ana], routines, TODAY, workoutAlerts)).toEqual([
      {
        kind: 'exerciseChanged',
        clientId: 'ana',
        clientName: 'ana',
        exerciseName: 'Press horizontal',
        times: 3,
      },
    ]);
  });

  describe('avisos nuevos del radar (D-fase7-8, con el flag insights)', () => {
    // Rutinas semanales desde el 5 de octubre (lunes). Las dos últimas semanas completas
    // son del 2 al 8 y del 9 al 15 de noviembre. El objetivo (4 por semana) sale del
    // documento de la rutina, no de la lectura: se pasa aparte, como hace la tarjeta.
    const insightRoutines = routinesByClient(
      parseClientPrograms([
        row('a', 'ana', '2026-10-05', null),
        row('b', 'bruno', '2026-10-05', null),
      ]),
      TODAY,
    );
    const clients = CLIENTS.slice(0, 2);
    const withTarget = {
      insights: true,
      trainingDaysByBlock: new Map([
        ['a-b', 4],
        // Bruno: su bloque no está en el mapa, así que no tiene objetivo.
      ]),
    };
    const alertsOf = (dates: string[]) =>
      new Map([['ana', { daysSinceLastWorkout: 3, workoutDates: dates }]]);

    it('3 entrenos en las 2 últimas semanas con objetivo 4: cumple poco (3 de 8)', () => {
      const [ana] = clients;
      if (ana === undefined) throw new Error('falta clienta');
      const dates = ['2026-11-03', '2026-11-05', '2026-11-10'];
      expect(coachAlerts([ana], insightRoutines, TODAY, alertsOf(dates), withTarget)).toEqual([
        { kind: 'lowCompliance', clientId: 'ana', clientName: 'ana', percent: 38 },
      ]);
    });

    it('con 4 entrenos (50 %) no hay aviso', () => {
      const [ana] = clients;
      if (ana === undefined) throw new Error('falta clienta');
      const dates = ['2026-11-03', '2026-11-05', '2026-11-10', '2026-11-12'];
      expect(coachAlerts([ana], insightRoutines, TODAY, alertsOf(dates), withTarget)).toEqual([]);
    });

    it('sin los días de entreno del documento no hay objetivo y no se avisa', () => {
      const [ana] = clients;
      if (ana === undefined) throw new Error('falta clienta');
      const dates = ['2026-11-03'];
      expect(
        coachAlerts([ana], insightRoutines, TODAY, alertsOf(dates), { insights: true }),
      ).toEqual([]);
    });

    it('huecos 2, 3, 2, 3, 6, 7 y hoy 6: entrena cada vez más espaciado', () => {
      const bruno = clients[1];
      if (bruno === undefined) throw new Error('falta cliente');
      const dates = [
        '2026-10-18',
        '2026-10-20',
        '2026-10-23',
        '2026-10-25',
        '2026-10-28',
        '2026-11-03',
        '2026-11-10',
      ];
      const alerts = new Map([['bruno', { daysSinceLastWorkout: 6, workoutDates: dates }]]);
      expect(coachAlerts([bruno], insightRoutines, TODAY, alerts, withTarget)).toEqual([
        {
          kind: 'growingGaps',
          clientId: 'bruno',
          clientName: 'bruno',
          recentDays: 6,
          previousDays: 3,
        },
      ]);
    });

    it('con 5 entrenos en 12 semanas no se miran los huecos', () => {
      const bruno = clients[1];
      if (bruno === undefined) throw new Error('falta cliente');
      const dates = ['2026-10-18', '2026-10-25', '2026-11-01', '2026-11-08', '2026-11-10'];
      const alerts = new Map([['bruno', { daysSinceLastWorkout: 6, workoutDates: dates }]]);
      expect(coachAlerts([bruno], insightRoutines, TODAY, alerts, withTarget)).toEqual([]);
    });

    it('sin entrenar 8 días da notTrained, no los nuevos', () => {
      const [ana] = clients;
      if (ana === undefined) throw new Error('falta clienta');
      const alerts = new Map([['ana', { daysSinceLastWorkout: 8, workoutDates: ['2026-11-08'] }]]);
      expect(coachAlerts([ana], insightRoutines, TODAY, alerts, withTarget)).toEqual([
        { kind: 'notTrained', clientId: 'ana', clientName: 'ana', days: 8 },
      ]);
    });

    it('quien no entrenó en 12 semanas pero sí antes: "más de 12 semanas"', () => {
      const [ana] = clients;
      if (ana === undefined) throw new Error('falta clienta');
      const alerts = new Map([['ana', { daysSinceLastWorkout: null, trainedBefore: true }]]);
      expect(coachAlerts([ana], insightRoutines, TODAY, alerts)).toEqual([
        { kind: 'notTrained', clientId: 'ana', clientName: 'ana', days: null },
      ]);
    });

    it('quien nunca ha entrenado no da "sin entrenar"; con objetivo, cumple el 0 %', () => {
      const [ana] = clients;
      if (ana === undefined) throw new Error('falta clienta');
      const alerts = new Map([['ana', { daysSinceLastWorkout: null }]]);
      expect(coachAlerts([ana], insightRoutines, TODAY, alerts)).toEqual([]);
      expect(coachAlerts([ana], insightRoutines, TODAY, alerts, withTarget)).toEqual([
        { kind: 'lowCompliance', clientId: 'ana', clientName: 'ana', percent: 0 },
      ]);
    });

    it('con el flag apagado, los mismos avisos de siempre', () => {
      const [ana] = clients;
      if (ana === undefined) throw new Error('falta clienta');
      const dates = ['2026-11-03'];
      expect(
        coachAlerts([ana], insightRoutines, TODAY, alertsOf(dates), {
          ...withTarget,
          insights: false,
        }),
      ).toEqual([]);
    });

    it('el orden: sin rutina, sin entrenar, cumple poco, espaciado, ejercicio, repite, acaba', () => {
      const all = routinesByClient(
        parseClientPrograms([
          row('a', 'ana', '2026-10-05', null),
          row('d', 'diego', '2026-11-02', 1),
          row('b', 'bruno', '2026-11-09', 2),
        ]),
        TODAY,
      );
      const people = ['ana', 'bruno', 'carla', 'diego'].map((name) => ({
        userId: name,
        displayName: name,
      }));
      const alerts = new Map([['ana', { daysSinceLastWorkout: 3, workoutDates: ['2026-11-03'] }]]);
      const kinds = coachAlerts(people, all, TODAY, alerts, withTarget).map((a) => a.kind);
      expect(kinds).toEqual(['noProgram', 'lowCompliance', 'repeating', 'endsSoon']);
    });
  });
});
