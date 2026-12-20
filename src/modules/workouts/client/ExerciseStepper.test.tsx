import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { ExerciseStepper } from './ExerciseStepper';

function renderStepper(position: number, count: number) {
  const onGo = vi.fn();
  render(
    <I18nextProvider i18n={i18n}>
      <ExerciseStepper position={position} count={count} onGo={onGo} />
    </I18nextProvider>,
  );
  return onGo;
}

describe('ExerciseStepper', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('en el primero no se puede ir hacia atrás', () => {
    renderStepper(1, 3);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('en el último no se puede ir hacia delante', () => {
    renderStepper(3, 3);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('en medio, cada botón va al vecino', async () => {
    const onGo = renderStepper(2, 3);
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onGo.mock.calls).toEqual([[1], [3]]);
  });

  it('con un solo ejercicio los dos están deshabilitados', () => {
    renderStepper(1, 1);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});
