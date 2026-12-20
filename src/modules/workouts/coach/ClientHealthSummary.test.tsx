import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/core/i18n';
import { loadAllTranslations } from '@/test/load-translations';

import { ClientHealthSummary } from './ClientHealthSummary';

const profile = vi.hoisted(() => ({ weightUnit: 'kg' }));
vi.mock('@/core/auth', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useProfile: () => ({ data: { weightUnit: profile.weightUnit } }),
}));

vi.mock('../api/useClientWorkouts', () => ({
  useClientHealthData: () => ({
    isPending: false,
    isError: false,
    data: {
      hasConsent: true,
      weights: [],
      // Datos inventados: 100 cm = 39,4 in.
      measurements: [{ id: 'm-1', kind: 'waist', side: null, value_cm: 100 }],
    },
  }),
}));

function renderSummary() {
  render(
    <I18nextProvider i18n={i18n}>
      <ClientHealthSummary clientId="c-1" />
    </I18nextProvider>,
  );
}

describe('ClientHealthSummary: las medidas en la unidad del cliente', () => {
  beforeEach(async () => {
    await loadAllTranslations();
    await i18n.changeLanguage('en');
  });

  it('en kg, centímetros', () => {
    profile.weightUnit = 'kg';
    renderSummary();
    expect(screen.getByText('100 cm')).toBeVisible();
  });

  it('en lb y en español, pulgadas con coma decimal (formato del idioma)', async () => {
    await i18n.changeLanguage('es');
    profile.weightUnit = 'lb';
    renderSummary();
    expect(screen.getByText('39,4 in')).toBeVisible();
  });

  it('en lb y en inglés, pulgadas (caracterización: el código anterior daba lo mismo)', () => {
    profile.weightUnit = 'lb';
    renderSummary();
    expect(screen.getByText('39.4 in')).toBeVisible();
  });
});
