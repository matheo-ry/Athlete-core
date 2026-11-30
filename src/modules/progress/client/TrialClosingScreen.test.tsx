import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Membership } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

import type { TrialSummaryData } from '../model/trial-summary-schema';

const api = vi.hoisted(() => ({
  fetchTrialSummary: vi.fn<(tenantId: string) => Promise<TrialSummaryData>>(),
  fetchLibraryNames: vi.fn(() => Promise.resolve(new Map())),
}));
vi.mock('../api/trial-summary-api', () => api);

const DAY_MS = 24 * 60 * 60 * 1000;

function renderClientWithTrial(trialEndsAt: string, path = '/client') {
  const auth = createFakeAuthService({ signedInAs: 'client@example.test' });
  const membership: Membership = {
    tenantId: TEST_TENANTS.iron.id,
    role: 'client',
    status: 'active',
    joinedAt: '2026-11-20T10:00:00Z',
    tenantName: TEST_TENANTS.iron.name,
    tenant: TEST_TENANTS.iron,
    trialEndsAt,
  };
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: { 'client@example.test': [membership] },
  });
  return renderApp(path, { auth, tenancy });
}

describe('carcasa del cliente en prueba (PR 5.8)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchTrialSummary.mockResolvedValue({
      tenant_name: 'Iron Lab',
      contact_link: null,
      trial_started_at: '2026-11-20T10:00:00+00:00',
      trial_ends_at: '2026-11-27T10:00:00+00:00',
      purge_at: null,
      workouts: [],
      body_weights: [],
    });
  });

  it('durante la prueba, el inicio dice cuántos días quedan', async () => {
    await renderClientWithTrial(new Date(Date.now() + 5 * DAY_MS).toISOString());

    expect(await screen.findByText('Trial with Iron Lab · 5 days left')).toBeVisible();
    expect(api.fetchTrialSummary).not.toHaveBeenCalled();
  });

  it('con la prueba caducada, sale la pantalla de cierre y "Training" no se abre', async () => {
    await renderClientWithTrial(new Date(Date.now() - DAY_MS).toISOString());

    expect(
      await screen.findByRole('heading', { name: 'Your trial with Iron Lab has ended' }),
    ).toBeVisible();
    expect(api.fetchTrialSummary).toHaveBeenCalledWith(TEST_TENANTS.iron.id);
    const training = screen.getByRole('link', { name: 'Training' });
    expect(training).toHaveAttribute('aria-disabled', 'true');
    expect(training).not.toHaveAttribute('href');
  });

  it('con la prueba caducada, ir a una pantalla de entreno también lleva al cierre', async () => {
    await renderClientWithTrial(new Date(Date.now() - DAY_MS).toISOString(), '/client/program');

    expect(
      await screen.findByRole('heading', { name: 'Your trial with Iron Lab has ended' }),
    ).toBeVisible();
  });

  it('con la prueba caducada, el perfil sí se abre (cuenta, datos y salir)', async () => {
    await renderClientWithTrial(new Date(Date.now() - DAY_MS).toISOString(), '/client/profile');

    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeVisible();
    expect(screen.queryByTestId('trial-closing')).toBeNull();
  });
});
