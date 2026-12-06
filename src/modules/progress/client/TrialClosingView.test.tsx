import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeAll, describe, expect, it } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { buildTrialSummary } from '../model/trial-summary';
import type { TrialSummaryData } from '../model/trial-summary-schema';
import { TrialClosingView } from './TrialClosingView';

// Datos inventados.
const NOW = Date.parse('2026-11-30T12:00:00Z');

function set(weight: number) {
  return { weight_kg: weight, reps: 5, is_warmup: false, is_done: true };
}

const BASE: TrialSummaryData = {
  tenant_name: 'Iron Lab',
  contact_link: null,
  trial_started_at: '2026-11-20T09:00:00+00:00',
  trial_ends_at: '2026-11-27T09:00:00+00:00',
  purge_at: null,
  workouts: [
    {
      id: 'w1',
      performed_on: '2026-11-21',
      exercises: [{ exercise_id: 'e1', library_key: null, name: 'Sentadilla', sets: [set(100)] }],
    },
    {
      id: 'w2',
      performed_on: '2026-11-25',
      exercises: [{ exercise_id: 'e1', library_key: null, name: 'Sentadilla', sets: [set(105)] }],
    },
  ],
  body_weights: [],
};

function renderView(data: TrialSummaryData) {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <TrialClosingView
          coachName="Iron Lab"
          data={data}
          summary={buildTrialSummary(data)}
          libraryNames={new Map()}
          unit="kg"
          language="en"
          now={NOW}
        />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('TrialClosingView (PR 5.8)', () => {
  beforeAll(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('sin contacto del coach no sale el botón de contactar', () => {
    renderView(BASE);

    expect(screen.queryByRole('link', { name: /Contact Iron Lab/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'I have my coach’s code' })).toHaveAttribute(
      'href',
      '/join',
    );
  });

  it('con contacto, el botón lleva a su enlace', () => {
    renderView({ ...BASE, contact_link: 'https://wa.me/34600000000' });

    expect(screen.getByRole('link', { name: 'Contact Iron Lab' })).toHaveAttribute(
      'href',
      'https://wa.me/34600000000',
    );
  });

  it('enseña el resumen y la proyección como estimación, nunca como promesa', () => {
    renderView(BASE);

    expect(
      screen.getByRole('heading', { name: 'Your trial with Iron Lab has ended' }),
    ).toBeVisible();
    expect(screen.getByTestId('trial-days')).toHaveTextContent('2');
    expect(screen.getByText('If you keep going (estimate)')).toBeVisible();
    expect(
      screen.getByText('This is an estimate based on these days, not a promise.'),
    ).toBeVisible();
  });

  it('sin purge_at (no hay borrado automático) no promete ninguna fecha de borrado (D-5.4-6)', () => {
    renderView(BASE);

    expect(
      screen.getByText(
        'To keep going with your plan without losing what you logged, sign up with your coach.',
      ),
    ).toBeVisible();
    expect(screen.queryByText(/deleted/)).toBeNull();
  });

  it('con la fecha de borrado ya pasada (la tarea aún no ha corrido), dice que es hoy', () => {
    renderView({ ...BASE, purge_at: '2026-11-30T09:00:00+00:00' });

    expect(screen.getByText(/Today is the last day; after that it will be deleted/)).toBeVisible();
  });

  it('con purge_at, dice cuántos días quedan antes del borrado (D-ideas-9)', () => {
    renderView({ ...BASE, purge_at: '2026-12-04T09:00:00+00:00' });

    expect(screen.getByText(/You have 4 days; after that it will be deleted/)).toBeVisible();
  });
});
