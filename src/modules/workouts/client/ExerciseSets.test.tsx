import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { MAX_SETS } from '../model/active-workout';
import { ExerciseSets } from './ExerciseSets';
import { makeExercise, makeSet } from './fixtures-exercise';

// El editor de cada serie tiene sus propios tests: aquí solo se cuenta cuántos hay.
vi.mock('./SetEditor', () => ({ SetEditor: () => <li data-testid="set-editor" /> }));

function renderSets(count: number) {
  const onAdd = vi.fn();
  const sets = Array.from({ length: count }, (_, index) => makeSet(index + 1));
  render(
    <I18nextProvider i18n={i18n}>
      <ExerciseSets
        exercise={makeExercise(1, { sets })}
        previous={null}
        sameButton="previous"
        onCopy={vi.fn()}
        onUnmark={vi.fn()}
        onChange={vi.fn()}
        onAdd={onAdd}
      />
    </I18nextProvider>,
  );
  return onAdd;
}

describe('ExerciseSets', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('una tarjeta por serie y "Añadir serie" al final', async () => {
    const onAdd = renderSets(3);
    expect(screen.getAllByTestId('set-editor')).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: '+ Set' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('con una serie menos del máximo todavía deja añadir', () => {
    renderSets(MAX_SETS - 1);
    expect(screen.getByRole('button', { name: '+ Set' })).toBeVisible();
  });

  it('en el máximo de series ya no se puede añadir otra', () => {
    renderSets(MAX_SETS);
    expect(screen.getAllByTestId('set-editor')).toHaveLength(MAX_SETS);
    expect(screen.queryByRole('button', { name: '+ Set' })).toBeNull();
  });
});
