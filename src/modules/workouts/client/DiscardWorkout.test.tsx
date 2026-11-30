import { fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import type { ActiveWorkout } from '../model/active-workout';
import { DiscardWorkout } from './DiscardWorkout';

const mockDiscard = vi.fn();
vi.mock('../api/useActiveWorkout', () => ({
  useDiscardActiveWorkout: () => ({ mutateAsync: mockDiscard, isPending: false }),
}));

describe('DiscardWorkout', () => {
  it('si no se puede descartar, lo dice en vez de no hacer nada', async () => {
    await loadAllTranslations();
    mockDiscard.mockRejectedValue(new Error('storage error'));
    render(
      <MemoryRouter>
        <I18nextProvider i18n={i18n}>
          <DiscardWorkout workout={{ id: 'w-1' } as ActiveWorkout} />
        </I18nextProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: i18n.t('workouts.discard.button') }));
    fireEvent.click(screen.getByRole('button', { name: i18n.t('workouts.discard.yes') }));

    expect(await screen.findByText(i18n.t('workouts.discard.error'))).toBeInTheDocument();
  });
});
