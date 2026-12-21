import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PAGE_SIZE as MEMBERS_PAGE_SIZE } from '../../lib';
import { createMemberMethods } from './tenancy-members';

const range = vi.fn();
const rpc = vi.fn(() => ({ range }));

vi.mock('../../supabase', () => ({ getSupabaseClient: () => ({ rpc }) }));

function row(index: number) {
  return {
    user_id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    role: 'client',
    status: 'active',
    created_at: '2026-12-01T10:00:00Z',
    trial_ends_at: null,
    display_name: `Client ${index}`,
  };
}

describe('listMembers (D-aud2-7)', () => {
  beforeEach(() => {
    range.mockReset();
    rpc.mockClear();
  });

  it('lee por páginas hasta que una viene corta: con 2.300 miembros, trae los 2.300', async () => {
    range.mockImplementation((from: number, to: number) => {
      const total = 2300;
      const data = Array.from({ length: Math.max(0, Math.min(to + 1, total) - from) }, (_, i) =>
        row(from + i),
      );
      return Promise.resolve({ data, error: null });
    });

    const members = await createMemberMethods().listMembers('tenant-1');

    expect(members).toHaveLength(2300);
    expect(new Set(members.map((member) => member.userId)).size).toBe(2300);
    expect(members[2299]?.displayName).toBe('Client 2299');
    expect(rpc).toHaveBeenCalledWith('list_tenant_members', { p_tenant: 'tenant-1' });
    expect(range.mock.calls).toEqual([
      [0, MEMBERS_PAGE_SIZE - 1],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('con exactamente una página llena pide una más y termina en la vacía', async () => {
    range.mockImplementation((from: number) =>
      Promise.resolve({
        data: from === 0 ? Array.from({ length: MEMBERS_PAGE_SIZE }, (_, i) => row(i)) : [],
        error: null,
      }),
    );

    const members = await createMemberMethods().listMembers('tenant-1');

    expect(members).toHaveLength(MEMBERS_PAGE_SIZE);
    expect(range).toHaveBeenCalledTimes(2);
  });

  it('si una página falla, falla la lista entera (no devuelve una lista cortada)', async () => {
    range.mockResolvedValueOnce({
      data: Array.from({ length: MEMBERS_PAGE_SIZE }, (_, i) => row(i)),
      error: null,
    });
    range.mockResolvedValueOnce({ data: null, error: { code: '57014' } });

    await expect(createMemberMethods().listMembers('tenant-1')).rejects.toThrow('57014');
  });
});
