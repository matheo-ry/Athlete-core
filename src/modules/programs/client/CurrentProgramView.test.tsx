import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { parseClientPrograms } from '../model/assignments';
import { newTemplate } from '../model/program-document';
import { CurrentProgramView } from './CurrentProgramView';

const query = vi.hoisted((): { current: object | null } => ({ current: null }));
vi.mock('../api/useProgram', () => ({ useProgram: () => query.current }));
// Las vistas de dentro no se prueban aquí: solo qué pinta según el estado de la consulta.
vi.mock('./ProgramOverview', () => ({ ProgramOverview: () => <p>resumen de la rutina</p> }));

function renderView() {
  const [program] = parseClientPrograms([
    {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Casa + Gym',
      client_id: 'c-1',
      starts_on: '2026-11-09',
      start_block_id: null,
      mode: 'calendar',
      ended_at: null,
      program_blocks: [{ id: 'b-1', position: 1, cycle_days: 7, laps: 4 }],
    },
  ]);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <CurrentProgramView program={program!} today="2026-11-16" />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('CurrentProgramView: errores de carga', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('un refetch fallido con la rutina ya cargada no la esconde', () => {
    query.current = {
      isPending: false,
      isError: true,
      data: newTemplate('Casa + Gym', 7),
      refetch: vi.fn(),
    };
    renderView();
    expect(screen.getByText('resumen de la rutina')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('sin datos y con error, sale el error con reintento', () => {
    query.current = { isPending: false, isError: true, data: undefined, refetch: vi.fn() };
    renderView();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});
