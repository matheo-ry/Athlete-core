import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  FriendInvitation,
  Membership,
  SaveSharingResult,
  SharingSettings,
} from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { PRODUCT_FEATURES, createFakeFlagsSource } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

const api = vi.hoisted(() => ({
  fetchMyFriendPass: vi.fn(),
  createFriendPass: vi.fn(),
  fetchSharingSettings: vi.fn<(tenantId: string) => Promise<SharingSettings>>(),
  saveFriendPassEnabled:
    vi.fn<(tenantId: string, enabled: boolean) => Promise<SaveSharingResult>>(),
  saveInstagramHandle:
    vi.fn<(tenantId: string, handle: string | null) => Promise<SaveSharingResult>>(),
  fetchInvitations: vi.fn<(tenantId: string) => Promise<FriendInvitation[]>>(),
}));
vi.mock('@/core/tenancy/api/friend-pass-api', () => api);

const membership: Membership = {
  tenantId: TEST_TENANTS.iron.id,
  role: 'owner',
  status: 'active',
  joinedAt: '2026-11-01T10:00:00Z',
  tenantName: TEST_TENANTS.iron.name,
  tenant: TEST_TENANTS.iron,
  tenantStatus: 'active',
};

function renderOwner(flagOn: boolean) {
  const email = 'coach@example.test';
  const auth = createFakeAuthService({ signedInAs: email });
  const tenancy = createFakeTenancySource({
    currentEmail: () => auth.currentUser?.email ?? null,
    memberships: { [email]: [membership] },
  });
  const flags = createFakeFlagsSource({
    [TEST_TENANTS.iron.id]: flagOn ? [...PRODUCT_FEATURES, 'friend_pass'] : PRODUCT_FEATURES,
  });
  return renderApp('/coach/settings', { auth, tenancy, flags });
}

describe('Ajustes → "Compartir" (PR 6.7, D-fase6-6 y D-fase6-8)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchSharingSettings.mockResolvedValue({ friendPassEnabled: false, instagramHandle: null });
    api.saveInstagramHandle.mockResolvedValue('ok');
    api.saveFriendPassEnabled.mockResolvedValue('ok');
    api.fetchInvitations.mockResolvedValue([]);
  });

  it('con el flag apagado solo está el @usuario: ni interruptor ni invitaciones', async () => {
    await renderOwner(false);
    expect(await screen.findByRole('textbox', { name: 'Instagram username' })).toBeVisible();
    expect(screen.queryByTestId('friend-pass-settings')).toBeNull();
    expect(api.fetchInvitations).not.toHaveBeenCalled();
  });

  it('un @usuario que no vale se rechaza con su mensaje y no se guarda', async () => {
    const { user } = await renderOwner(false);
    const field = await screen.findByRole('textbox', { name: 'Instagram username' });
    await user.type(field, 'iron lab!');
    await user.click(screen.getByRole('button', { name: 'Save username' }));
    expect(
      await screen.findByText(
        'Use only letters, numbers, dots and underscores (up to 30 characters).',
      ),
    ).toBeVisible();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(api.saveInstagramHandle).not.toHaveBeenCalled();
  });

  it('con o sin arroba se guarda limpio; vacío lo quita', async () => {
    const { user } = await renderOwner(false);
    const field = await screen.findByRole('textbox', { name: 'Instagram username' });
    await user.type(field, '@iron.lab');
    await user.click(screen.getByRole('button', { name: 'Save username' }));
    expect(await screen.findByText('Username saved.')).toBeVisible();
    expect(api.saveInstagramHandle).toHaveBeenLastCalledWith(TEST_TENANTS.iron.id, 'iron.lab');

    await user.clear(field);
    await user.click(screen.getByRole('button', { name: 'Save username' }));
    await vi.waitFor(() => {
      expect(api.saveInstagramHandle).toHaveBeenLastCalledWith(TEST_TENANTS.iron.id, null);
    });
  });

  it('si la base de datos rechaza el @usuario, sale el mismo mensaje', async () => {
    api.saveInstagramHandle.mockResolvedValue('invalid');
    const { user } = await renderOwner(false);
    await user.type(await screen.findByRole('textbox', { name: 'Instagram username' }), 'ok');
    await user.click(screen.getByRole('button', { name: 'Save username' }));
    expect(await screen.findByText(/Use only letters, numbers, dots/)).toBeVisible();
  });

  it('con el flag encendido, el dueño enciende el pase y ve quién invitó a quién', async () => {
    api.fetchInvitations.mockResolvedValue([{ guestId: 'u-guest', hostId: 'u-host' }]);
    const { user } = await renderOwner(true);
    const toggle = await screen.findByRole('checkbox', { name: 'Let clients invite a friend' });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(api.saveFriendPassEnabled).toHaveBeenCalledWith(TEST_TENANTS.iron.id, true);
    expect(await screen.findByTestId('invitations-list')).toHaveTextContent(
      'joined with the invite from',
    );
  });

  it('con el interruptor encendido avisa de que a los clientes quizá aún no les sale', async () => {
    api.fetchSharingSettings.mockResolvedValue({ friendPassEnabled: true, instagramHandle: null });
    await renderOwner(true);
    expect(await screen.findByTestId('friend-pass-note')).toBeVisible();
  });

  it('con el interruptor apagado no hay aviso', async () => {
    await renderOwner(true);
    await screen.findByTestId('friend-pass-settings');
    expect(screen.queryByTestId('friend-pass-note')).toBeNull();
  });

  it('sin invitaciones lo dice', async () => {
    await renderOwner(true);
    expect(await screen.findByText('Nobody has joined with an invite yet.')).toBeVisible();
  });
});
