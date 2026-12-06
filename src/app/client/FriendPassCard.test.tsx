import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CreateFriendPassResult, FriendPass, Membership } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { PRODUCT_FEATURES, createFakeFlagsSource } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

const api = vi.hoisted(() => ({
  fetchMyFriendPass: vi.fn<(tenantId: string) => Promise<FriendPass>>(),
  createFriendPass: vi.fn<(tenantId: string) => Promise<CreateFriendPassResult>>(),
  fetchSharingSettings: vi.fn(),
  saveFriendPassEnabled: vi.fn(),
  saveInstagramHandle: vi.fn(),
  fetchInvitations: vi.fn(),
}));
vi.mock('@/core/tenancy/api/friend-pass-api', () => api);

const membership: Membership = {
  tenantId: TEST_TENANTS.iron.id,
  role: 'client',
  status: 'active',
  joinedAt: '2026-11-01T10:00:00Z',
  tenantName: TEST_TENANTS.iron.name,
  tenant: TEST_TENANTS.iron,
  tenantStatus: 'active',
};

function renderClient(flagOn: boolean) {
  const email = 'client@example.test';
  const auth = createFakeAuthService({ signedInAs: email });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: { [email]: [membership] },
  });
  const flags = createFakeFlagsSource({
    [TEST_TENANTS.iron.id]: flagOn ? [...PRODUCT_FEATURES, 'friend_pass'] : PRODUCT_FEATURES,
  });
  return renderApp('/client', { auth, tenancy, flags });
}

// Datos inventados.
const NO_PASS: FriendPass = { allowed: true, code: null, nextAvailableAt: null };

describe('"Invita a un amigo" (PR 6.7, D-fase6-8)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchMyFriendPass.mockResolvedValue(NO_PASS);
  });

  it('con el flag apagado no sale nada ni se pide nada', async () => {
    await renderClient(false);
    await screen.findByRole('heading', { name: 'Today' });
    expect(screen.queryByTestId('friend-pass-card')).toBeNull();
    expect(api.fetchMyFriendPass).not.toHaveBeenCalled();
  });

  it('crea el pase y enseña el código para copiarlo o compartirlo', async () => {
    api.createFriendPass.mockImplementation(() => {
      api.fetchMyFriendPass.mockResolvedValue({ ...NO_PASS, code: 'K7M49XQ2' });
      return Promise.resolve({ status: 'ok', code: 'K7M49XQ2' });
    });
    const { user } = await renderClient(true);

    await user.click(await screen.findByRole('button', { name: 'Create invite' }));
    expect(await screen.findByTestId('friend-pass-code')).toHaveTextContent('K7M4 9XQ2');
    expect(screen.getByRole('button', { name: 'Share link' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeVisible();
    expect(api.createFriendPass).toHaveBeenCalledWith(TEST_TENANTS.iron.id);
  });

  it('si ya usó uno hace poco, dice cuándo podrá otro', async () => {
    api.fetchMyFriendPass.mockResolvedValue({
      allowed: false,
      code: null,
      nextAvailableAt: '2027-01-10T10:00:00Z',
    });
    await renderClient(true);
    expect(await screen.findByText(/You can invite another friend on/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Create invite' })).toBeNull();
  });

  it('sin permiso (coach lo tiene apagado, en prueba…) no sale nada', async () => {
    api.fetchMyFriendPass.mockResolvedValue({ allowed: false, code: null, nextAvailableAt: null });
    await renderClient(true);
    await screen.findByRole('heading', { name: 'Today' });
    await vi.waitFor(() => {
      expect(api.fetchMyFriendPass).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('friend-pass-card')).toBeNull();
  });

  it.each([
    ['limit_reached', 'You can bring one friend every 30 days.'],
    ['disabled', 'Your coach has turned friend invites off.'],
    ['offline', 'No connection'],
  ] as const)('si crear falla con %s, lo dice', async (status, text) => {
    api.createFriendPass.mockResolvedValue({ status });
    const { user } = await renderClient(true);
    await user.click(await screen.findByRole('button', { name: 'Create invite' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(new RegExp(text, 'i'));
  });

  it('si no carga, deja reintentar', async () => {
    api.fetchMyFriendPass.mockRejectedValueOnce(new Error('boom'));
    const { user } = await renderClient(true);
    await user.click(await screen.findByRole('button', { name: /try again|retry/i }));
    expect(await screen.findByRole('button', { name: 'Create invite' })).toBeVisible();
  });
});
