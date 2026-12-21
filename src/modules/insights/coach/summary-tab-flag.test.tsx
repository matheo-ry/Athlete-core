import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeAuthService } from '@/test/fake-auth-service';
import { createFakeFlagsSource } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

// La pestaña "Resumen" solo existe con el flag `insights` (D-fase7-4) y es la primera.
vi.mock('../api/useClientSummary', () => ({
  useClientSummary: () => {
    const ok = { isPending: true, isError: false, retry: vi.fn() };
    return { summary: null, workouts: ok, program: ok, health: ok };
  },
}));
vi.mock('@/modules/programs/api/assignments-api', () => ({
  fetchClientPrograms: () => Promise.resolve([]),
  fetchProgramsOfClient: () => Promise.resolve([]),
  assignProgram: vi.fn(),
  setMissedDayRule: vi.fn(),
}));

async function anaUserId(): Promise<string> {
  const members = await createFakeTenancySource().listMembers(TEST_TENANTS.iron.id);
  return members.find((member) => member.displayName === 'Ana Cliente')?.userId ?? '';
}

const tabLabels = () =>
  within(screen.getByRole('group', { name: 'Client sections' }))
    .getAllByRole('button')
    .map((button) => button.textContent);

const auth = () => createFakeAuthService({ signedInAs: 'coach@example.test' });

describe('pestaña "Resumen": el flag insights', () => {
  beforeEach(() => vi.clearAllMocks());

  it('con el flag encendido, "Resumen" es la primera pestaña y la abierta', async () => {
    const ana = await anaUserId();
    await renderApp(`/coach/clients/${ana}`, { auth: auth() });

    const summary = await screen.findByRole('button', { name: 'Summary' });
    expect(summary).toHaveAttribute('aria-pressed', 'true');
    expect(tabLabels().slice(0, 2)).toEqual(['Summary', 'Program']);
  });

  it('con el flag apagado no hay pestaña "Resumen" y la primera es "Program"', async () => {
    const ana = await anaUserId();
    await renderApp(`/coach/clients/${ana}`, {
      auth: auth(),
      flags: createFakeFlagsSource({
        [TEST_TENANTS.iron.id]: ['clients', 'exercises', 'programs', 'progress', 'workouts'],
      }),
    });

    const program = await screen.findByRole('button', { name: 'Program' });
    expect(screen.queryByRole('button', { name: 'Summary' })).not.toBeInTheDocument();
    expect(tabLabels()[0]).toBe('Program');
    expect(tabLabels()).not.toContain('Summary');
    expect(program).toHaveAttribute('aria-pressed', 'true');
  });
});
