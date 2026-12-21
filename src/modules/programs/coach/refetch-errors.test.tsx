import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { AssignForm } from './AssignForm';
import { AssignedList } from './AssignedList';
import { CoachAlertsCard } from './CoachAlertsCard';
import { ProgramEditorPage } from './ProgramEditorPage';
import { TemplateListPage } from './TemplateListPage';

// Un refetch fallido con datos ya cargados no esconde lo que se está viendo
// (D-pulido-error-1): cada pantalla se prueba con la consulta simulada.
interface FakeQuery {
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
  data: unknown;
  refetch: () => void;
}
const q = vi.hoisted(
  (): Record<'members' | 'programs' | 'program' | 'templates' | 'alerts', FakeQuery | null> => ({
    members: null,
    programs: null,
    program: null,
    templates: null,
    alerts: null,
  }),
);
vi.mock('@/core/tenancy', () => ({ useTenantMembers: () => q.members }));
vi.mock('../api/useAssignments', () => ({
  useClientPrograms: () => q.programs,
  useAssignProgram: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('../api/useProgram', () => ({ useProgram: () => q.program }));
vi.mock('../api/useTemplates', () => ({ useTemplates: () => q.templates }));
vi.mock('../api/useWorkoutAlerts', () => ({ useWorkoutAlerts: () => q.alerts }));
// Con el flag `insights` apagado, la tarjeta no pide los días de entreno de los bloques.
vi.mock('@/core/flags', () => ({ useFeature: () => false }));
vi.mock('../api/useTrainingDaysByBlock', () => ({
  useTrainingDaysByBlock: () => ({ isPending: false, isError: false, data: undefined }),
}));
// Las piezas de dentro no se prueban aquí.
vi.mock('./ProgramEditor', () => ({ ProgramEditor: () => <p>editor</p> }));
vi.mock('./AssignSummary', () => ({ AssignSummary: () => null }));

/** Con datos y el último refetch fallido. */
function stale(data: unknown): FakeQuery {
  return { isPending: false, isError: true, isSuccess: false, data, refetch: vi.fn() };
}
/** Sin datos y fallido. */
function failed(): FakeQuery {
  return stale(undefined);
}

const ANA = [{ userId: 'u-1', displayName: 'Ana Cliente', role: 'client', status: 'active' }];

const SCREENS: readonly [string, () => React.ReactElement, (query: FakeQuery) => void, string][] = [
  [
    'ProgramEditorPage',
    () => <ProgramEditorPage />,
    (query) => {
      q.members = { ...stale(ANA), isError: false };
      q.program = query;
    },
    'editor',
  ],
  [
    'TemplateListPage',
    () => <TemplateListPage />,
    (query) => {
      q.templates = query;
    },
    "You don't have any templates yet",
  ],
  [
    'AssignedList',
    () => <AssignedList />,
    (query) => {
      q.members = { ...stale([]), isError: false };
      q.programs = query;
    },
    "You don't have any clients yet",
  ],
  [
    'AssignForm',
    () => (
      <AssignForm template={{ id: 't-1', name: 'Plan' }} onCancel={vi.fn()} onAssigned={vi.fn()} />
    ),
    (query) => {
      q.members = { ...stale([]), isError: false };
      q.programs = { ...stale([]), isError: false };
      q.program = query;
    },
    "You don't have any clients yet. Share your code from Clients.",
  ],
  [
    'CoachAlertsCard',
    () => <CoachAlertsCard />,
    (query) => {
      q.members = { ...stale(ANA), isError: false };
      q.programs = { ...stale([]), isError: false };
      q.alerts = query;
    },
    'Ana Cliente',
  ],
];

describe('pantallas del módulo programs: error de carga solo sin datos', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
    for (const key of Object.keys(q) as (keyof typeof q)[]) {
      q[key] = null;
    }
  });

  function renderScreen(ui: () => React.ReactElement) {
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>{ui()}</MemoryRouter>
      </I18nextProvider>,
    );
  }

  const PROGRAM_DOC = { name: 'Plan', updatedAt: 'x', clientId: null, blocks: [] };
  function dataFor(name: string): unknown {
    if (name === 'ProgramEditorPage' || name === 'AssignForm') {
      return PROGRAM_DOC;
    }
    if (name === 'CoachAlertsCard') {
      return new Map();
    }
    return [];
  }

  it.each(SCREENS)(
    '%s: con datos y un refetch fallido sigue enseñándolos',
    (name, ui, set, text) => {
      set(stale(dataFor(name)));
      renderScreen(ui);
      expect(screen.getByText(text)).toBeVisible();
      // El editor avisa con un aviso pequeño (con reintento) sin esconder la rutina.
      if (name === 'ProgramEditorPage') {
        expect(screen.getByText('Could not update the program.')).toBeVisible();
      } else {
        expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
      }
    },
  );

  it.each(SCREENS)('%s: sin datos y con error, sale el error con reintento', (_name, ui, set) => {
    set(failed());
    renderScreen(ui);
    expect(
      screen.queryByRole('button', { name: 'Try again' }) ??
        screen.queryByText('Could not load the alerts.'),
    ).not.toBeNull();
  });
});
