import { render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import type { ClientSummaryResult, SectionState } from '../api/useClientSummary';
import type { ClientSummary } from '../model/summary-types';
import { ClientSummaryTab } from './ClientSummaryTab';

// La pestaña "Resumen" (PR 7.5) con el hook de datos sustituido: cada sección se prueba
// con su propio estado y sus datos inventados.
const state = vi.hoisted(() => ({ unit: 'kg', result: {} }));
vi.mock('@/core/auth', () => ({ useProfile: () => ({ data: { weightUnit: state.unit } }) }));
vi.mock('../api/useClientSummary', () => ({ useClientSummary: () => state.result }));

const OK: SectionState = { isPending: false, isError: false, retry: vi.fn() };

const SUMMARY: ClientSummary = {
  compliance: {
    done: 9,
    target: 12,
    percent: 75,
    weeks: [
      { monday: '2026-11-02', target: 4, done: 3 },
      { monday: '2026-11-09', target: 4, done: 3 },
      { monday: '2026-11-16', target: 4, done: 3 },
    ],
  },
  currentWeek: { done: 1, target: 4 },
  lastWorkout: { performedOn: '2026-12-01', daysAgo: 3 },
  frequency: { recentAverageGap: 2.5, previousAverageGap: 2 },
  streak: { current: 2, max: 5, targetDays: 4 },
  records: [
    {
      workoutId: 'w-1',
      performedOn: '2026-11-30',
      exerciseId: 'e-1',
      exerciseName: 'Sentadilla',
      kind: 'maxWeight',
      valueKg: 100,
    },
  ],
  weight: { hasConsent: true, latest: { measuredOn: '2026-12-01', weightKg: 80 }, changeKg: -1.5 },
  notes: [
    { kind: 'workout', workoutId: 'w-7', performedOn: '2026-11-30', text: 'Dormí mal' },
    {
      kind: 'day',
      workoutId: 'w-8',
      performedOn: '2026-11-28',
      exerciseId: 'e-1',
      exerciseName: 'Sentadilla',
      text: 'Rodilla incómoda',
    },
  ],
};

function setResult(overrides: Partial<ClientSummaryResult> = {}, unit = 'kg') {
  state.unit = unit;
  state.result = {
    summary: SUMMARY,
    weight: SUMMARY.weight,
    workouts: OK,
    program: OK,
    health: OK,
    ...overrides,
  };
}

function renderTab() {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <ClientSummaryTab clientId="c-1" clientName="Ana Cliente" isActive />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const section = (name: string) =>
  screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement;

describe('pestaña "Resumen" de la ficha (PR 7.5)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('enseña cada sección con sus datos', () => {
    setResult();
    renderTab();

    expect(within(section('Compliance')).getByText('75%')).toBeVisible();
    expect(
      within(section('Compliance')).getByText('9 of 12 workouts (last 3 weeks)'),
    ).toBeVisible();
    expect(within(section('Compliance')).getByText('This week: 1 of 4')).toBeVisible();
    expect(within(section('Last workout and frequency')).getByText('3 days ago')).toBeVisible();
    expect(within(section('Streak')).getByText('2 weeks in a row')).toBeVisible();
    expect(within(section('Records (last 4 weeks)')).getByText('Sentadilla')).toBeVisible();
    expect(within(section('Body weight')).getByText(/80/)).toBeVisible();
  });

  it('un error en el peso no esconde el cumplimiento ni lo demás', () => {
    setResult({ health: { ...OK, isError: true } });
    renderTab();

    expect(within(section('Body weight')).getByRole('alert')).toBeVisible();
    expect(within(section('Compliance')).getByText('75%')).toBeVisible();
    expect(within(section('Latest notes')).getByText('Dormí mal')).toBeVisible();
  });

  it('un error en los entrenos se dice en sus secciones y deja reintentar, sin tocar el peso', () => {
    const retry = vi.fn();
    setResult({ summary: null, workouts: { ...OK, isError: true, retry } });
    renderTab();

    // El peso ya llegó con permiso: ni el aviso falso de "sin permiso" ni error.
    expect(within(section('Body weight')).queryByTestId('summary-consent-notice')).toBeNull();
    expect(within(section('Body weight')).getByText(/80/)).toBeVisible();

    expect(within(section('Compliance')).getByRole('alert')).toBeVisible();
    expect(within(section('Body weight')).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('con los entrenos cargando y la salud ya lista, el peso se ve sin aviso falso', () => {
    setResult({ summary: null, workouts: { ...OK, isPending: true } });
    renderTab();

    expect(within(section('Body weight')).queryByTestId('summary-consent-notice')).toBeNull();
    expect(within(section('Body weight')).getByText(/80/)).toBeVisible();
  });

  it('con la salud sin llegar no sale el aviso de permiso', () => {
    setResult({ weight: null, health: { ...OK, isPending: true } });
    renderTab();

    expect(within(section('Body weight')).queryByTestId('summary-consent-notice')).toBeNull();
  });

  it('en español, la frecuencia lleva coma decimal y el porcentaje va por i18n', async () => {
    await i18n.changeLanguage('es');
    setResult();
    renderTab();

    expect(screen.getByText(/cada 2,5 días/)).toBeVisible();
    expect(screen.getByText('75 %')).toBeVisible();
  });

  it('sin consentimiento de salud, el aviso y ningún peso', () => {
    setResult({ weight: { hasConsent: false } });
    renderTab();

    expect(within(section('Body weight')).getByTestId('summary-consent-notice')).toBeVisible();
    expect(within(section('Body weight')).queryByText(/80/)).not.toBeInTheDocument();
  });

  it('el peso y los récords salen en la unidad del coach', () => {
    setResult({}, 'lb');
    renderTab();

    expect(within(section('Body weight')).getByText(/176/)).toBeVisible();
    expect(within(section('Records (last 4 weeks)')).getByText(/220/)).toBeVisible();
  });

  it('cada nota lleva al entreno en la pestaña "Entrenos", con una zona táctil de 44 px', () => {
    setResult();
    renderTab();

    const link = within(section('Latest notes')).getByRole('link', { name: /Dormí mal/ });
    expect(link).toHaveAttribute('href', '/?tab=workouts&workout=w-7');
    expect(link).toHaveClass('min-h-11');
  });

  it('sin entrenos, cada sección dice que está vacía', () => {
    setResult({
      weight: { hasConsent: true, latest: null, changeKg: null },
      summary: {
        ...SUMMARY,
        compliance: null,
        lastWorkout: null,
        records: [],
        notes: [],
        weight: { hasConsent: true, latest: null, changeKg: null },
      },
    });
    renderTab();

    expect(screen.getByText('No complete weeks with a program yet')).toBeVisible();
    expect(screen.getByText('No workouts yet')).toBeVisible();
    expect(screen.getByText('No records in the last 4 weeks')).toBeVisible();
    expect(screen.getByText('No weight recorded')).toBeVisible();
    expect(screen.getByText('No notes yet')).toBeVisible();
  });

  it('dos notas del día con el mismo texto en un entreno no repiten la clave de React', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const day = (exerciseId: string, exerciseName: string) => ({
      kind: 'day' as const,
      workoutId: 'w-9',
      performedOn: '2026-11-29',
      exerciseId,
      exerciseName,
      text: 'Muy cansado',
    });
    setResult({
      summary: { ...SUMMARY, notes: [day('e-1', 'Sentadilla'), day('e-2', 'Press banca')] },
    });
    renderTab();

    expect(screen.getAllByText('Muy cansado')).toHaveLength(2);
    // React avisa por consola de las claves repetidas.
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
