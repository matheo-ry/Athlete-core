import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { ClientProgramTab } from './ClientProgramTab';

const query = vi.hoisted((): { current: object | null } => ({ current: null }));
vi.mock('../api/useAssignments', () => ({ useProgramsOfClient: () => query.current }));
// Las piezas de dentro no se prueban aquí: solo qué pinta la pestaña según el estado de la consulta.
vi.mock('./ClientProgramActions', () => ({ ClientProgramActions: () => null }));
vi.mock('./CurrentProgramDays', () => ({ CurrentProgramDays: () => null }));
vi.mock('./MissedDayRuleSection', () => ({ MissedDayRuleSection: () => null }));

function renderTab() {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <ClientProgramTab clientId="c-1" clientName="Ana Cliente" isActive={true} />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('ClientProgramTab: errores de carga', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('un refetch fallido con las rutinas ya cargadas no las esconde', () => {
    query.current = { isPending: false, isError: true, data: [], refetch: vi.fn() };
    renderTab();
    expect(screen.getByText("This client doesn't have a program.")).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('sin datos y con error, sale el error con reintento', () => {
    query.current = { isPending: false, isError: true, data: undefined, refetch: vi.fn() };
    renderTab();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});
