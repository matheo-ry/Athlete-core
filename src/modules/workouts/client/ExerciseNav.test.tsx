import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import type { ActiveWorkout } from '../model/active-workout';
import { ExerciseNav } from './ExerciseNav';
import { makeExercise, makeSet } from './fixtures-exercise';

const WORKOUT = {
  exercises: [
    makeExercise(1, { sets: [makeSet(1, true), makeSet(2, true)] }),
    makeExercise(2),
    makeExercise(3, { isSkipped: true }),
    makeExercise(4, { sets: [makeSet(1, true), makeSet(2)] }),
  ],
} as unknown as ActiveWorkout;

function renderNav(position: number) {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <ExerciseNav workout={WORKOUT} position={position} />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

/** La barrita de color de cada enlace. */
function bar(number: number): Element {
  return screen.getByRole('link', { name: `Go to exercise ${String(number)}` }).firstElementChild!;
}

describe('ExerciseNav', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('un enlace por ejercicio, y solo el actual lleva aria-current', () => {
    renderNav(2);
    expect(screen.getAllByRole('link')).toHaveLength(4);
    expect(screen.getByRole('link', { name: 'Go to exercise 2' })).toHaveAttribute(
      'aria-current',
      'step',
    );
    expect(screen.getByRole('link', { name: 'Go to exercise 1' })).not.toHaveAttribute(
      'aria-current',
    );
    expect(screen.getByRole('link', { name: 'Go to exercise 2' })).toHaveAttribute(
      'href',
      '/?exercise=2',
    );
  });

  it('hecho y saltado se pintan como hechos; el pendiente y el medio hecho, no', () => {
    renderNav(2);
    expect(bar(1)).toHaveClass('bg-primary/45');
    expect(bar(3)).toHaveClass('bg-primary/45');
    expect(bar(4)).toHaveClass('bg-foreground/12');
    expect(bar(2)).toHaveClass('bg-primary');
    expect(bar(2)).not.toHaveClass('bg-primary/45');
  });

  it('el ejercicio actual se pinta como actual aunque ya esté hecho', () => {
    renderNav(1);
    expect(bar(1)).not.toHaveClass('bg-primary/45');
    expect(bar(1)).toHaveClass('bg-primary');
  });
});
