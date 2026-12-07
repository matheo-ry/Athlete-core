import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { parseClientPrograms } from '../model/assignments';
import { editCycle } from '../model/cycle-editor';
import { newTemplate } from '../model/program-document';
import { CurrentProgramDays } from './CurrentProgramDays';

const query = vi.hoisted((): { current: object | null } => ({ current: null }));
vi.mock('../api/useProgram', () => ({ useProgram: () => query.current }));

const PROGRAM_ID = '00000000-0000-4000-8000-000000000001';

function programDocument() {
  const base = { ...newTemplate('Casa + Gym', 7), id: PROGRAM_ID, updatedAt: 'x', clientId: 'c-1' };
  return editCycle(base, { type: 'setDayKind', dayNumber: 1, kind: 'training' });
}

function renderDays() {
  const [program] = parseClientPrograms([
    {
      id: PROGRAM_ID,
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
        <CurrentProgramDays program={program!} today="2026-11-16" />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('CurrentProgramDays: errores de carga', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('un refetch fallido con los días ya cargados no los esconde', () => {
    query.current = {
      isPending: false,
      isError: true,
      data: programDocument(),
      refetch: vi.fn(),
    };
    renderDays();
    expect(screen.getByRole('list', { name: 'Days of the current block' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('sin datos y con error, sale el error con reintento', () => {
    query.current = { isPending: false, isError: true, data: undefined, refetch: vi.fn() };
    renderDays();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});
