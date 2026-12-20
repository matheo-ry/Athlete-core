import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { ClientProgramPage } from './ClientProgramPage';

const query = vi.hoisted((): { current: object | null } => ({ current: null }));
vi.mock('../api/useAssignments', () => ({ useClientPrograms: () => query.current }));
vi.mock('./CurrentProgramView', () => ({ CurrentProgramView: () => null }));

function renderPage() {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <ClientProgramPage />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('ClientProgramPage: errores de carga', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('un refetch fallido con las rutinas ya cargadas no las esconde', () => {
    query.current = {
      isPending: false,
      isError: true,
      isSuccess: false,
      data: [],
      refetch: vi.fn(),
    };
    renderPage();
    expect(screen.getByText("Your coach hasn't assigned you a program yet")).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('sin datos y con error, sale el error con reintento', () => {
    query.current = {
      isPending: false,
      isError: true,
      isSuccess: false,
      data: undefined,
      refetch: vi.fn(),
    };
    renderPage();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});
