import { describe, expect, it } from 'vitest';

import {
  countActiveClients,
  countClientsBlockingDeletion,
  parseMembers,
  parsePlanLimit,
} from './members';
import type { TenantMember } from './members';

describe('parseMembers', () => {
  it('junta cada miembro con su nombre, sin el email, y con el fin de su prueba', () => {
    const members = parseMembers(
      [
        {
          user_id: 'u1',
          role: 'client',
          status: 'active',
          created_at: '2026-11-01',
          trial_ends_at: null,
        },
        {
          user_id: 'u2',
          role: 'owner',
          status: 'active',
          created_at: '2026-10-01',
          trial_ends_at: null,
        },
        {
          user_id: 'u3',
          role: 'client',
          status: 'active',
          created_at: '2026-11-20',
          trial_ends_at: '2026-11-27T10:00:00+00:00',
        },
      ],
      [{ user_id: 'u1', display_name: 'Ana' }],
    );
    expect(members).toEqual([
      {
        userId: 'u1',
        role: 'client',
        status: 'active',
        joinedAt: '2026-11-01',
        displayName: 'Ana',
        trialEndsAt: null,
      },
      {
        userId: 'u2',
        role: 'owner',
        status: 'active',
        joinedAt: '2026-10-01',
        displayName: '',
        trialEndsAt: null,
      },
      {
        userId: 'u3',
        role: 'client',
        status: 'active',
        joinedAt: '2026-11-20',
        displayName: '',
        trialEndsAt: '2026-11-27T10:00:00+00:00',
      },
    ]);
  });
});

describe('parsePlanLimit', () => {
  it('lee el plan y su límite; sin límite es null', () => {
    expect(parsePlanLimit({ plan: 'free', plans: { max_clients: 3 } })).toEqual({
      plan: 'free',
      maxClients: 3,
    });
    expect(parsePlanLimit({ plan: 'studio', plans: { max_clients: null } }).maxClients).toBeNull();
  });
});

const NOW = Date.parse('2026-11-30T12:00:00Z');
const base = { joinedAt: '2026-11-01', displayName: 'x', trialEndsAt: null };
const members: TenantMember[] = [
  { ...base, userId: 'a', role: 'client', status: 'active' },
  { ...base, userId: 'b', role: 'client', status: 'archived' },
  { ...base, userId: 'c', role: 'owner', status: 'active' },
  { ...base, userId: 'd', role: 'client', status: 'active', trialEndsAt: '2026-12-05T12:00:00Z' },
  { ...base, userId: 'e', role: 'client', status: 'active', trialEndsAt: '2026-11-29T12:00:00Z' },
];

describe('countActiveClients', () => {
  it('solo ocupan plaza los clientes activos que no están en prueba (D-fase5-11)', () => {
    expect(countActiveClients(members)).toBe(1);
  });
});

describe('countClientsBlockingDeletion', () => {
  it('cuenta los activos y los que están en prueba, no los que la tienen terminada (D-5.4-7)', () => {
    expect(countClientsBlockingDeletion(members, NOW)).toBe(2);
  });
});
