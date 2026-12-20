import type { Membership, PlanLimit, Tenant } from '@/core/tenancy';

// Datos inventados de los espacios falsos: los dos negocios del seed (Iron Lab y
// Norte Strength), las cuentas de cada caso y sus planes.

export const TEST_TENANTS = {
  iron: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Iron Lab',
    branding: {
      appName: 'Iron Lab',
      logoPath: null,
      colors: { primary: '#DC2626', accent: '#F59E0B' },
      mode: 'dark',
    },
  },
  norte: {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Norte Strength',
    branding: {
      appName: 'Norte Strength',
      logoPath: null,
      colors: { primary: '#0F766E', accent: '#B45309' },
      mode: 'light',
    },
  },
} satisfies Record<string, Tenant>;

export function member(
  tenant: Tenant,
  role: Membership['role'],
  overrides: Partial<Membership> = {},
): Membership {
  return {
    tenantId: tenant.id,
    role,
    status: 'active',
    joinedAt: '2026-11-01T10:00:00Z',
    tenantName: tenant.name,
    tenant,
    ...overrides,
  };
}

export const TENANTS_BY_ID = new Map<string, Tenant>(
  Object.values(TEST_TENANTS).map((tenant) => [tenant.id, tenant]),
);

/** Los espacios de cada cuenta de `fake-auth-service.ts`, por email. */
export const FAKE_MEMBERSHIPS: Readonly<Record<string, Membership[]>> = {
  'coach@example.test': [member(TEST_TENANTS.iron, 'owner')],
  'client@example.test': [member(TEST_TENANTS.iron, 'client')],
  'norte-client@example.test': [member(TEST_TENANTS.norte, 'client')],
  // Dueña de Iron Lab y, a la vez, clienta de Norte Strength (D-048).
  'dual@example.test': [
    member(TEST_TENANTS.norte, 'client', { joinedAt: '2026-10-01T10:00:00Z' }),
    member(TEST_TENANTS.iron, 'owner'),
  ],
  // Dado de baja de su único coach (D-055).
  'archived@example.test': [
    member(TEST_TENANTS.norte, 'client', { status: 'archived', tenant: null }),
  ],
  // Dueña de Norte Strength.
  'norte-coach@example.test': [member(TEST_TENANTS.norte, 'owner')],
};

/** El nombre de cada cuenta falsa (el perfil). */
export const FAKE_NAMES: Readonly<Record<string, string>> = {
  'coach@example.test': 'Iris Coach',
  'client@example.test': 'Ana Cliente',
  'norte-client@example.test': 'Diego Norte',
  'dual@example.test': 'Dana Dual',
  'archived@example.test': 'Fran Baja',
  'norte-coach@example.test': 'Nora Coach',
};

/** Planes falsos. Iron Lab tiene 1 plaza y ya está ocupada: su plan está lleno. */
export const FAKE_PLANS: Readonly<Record<string, PlanLimit>> = {
  [TEST_TENANTS.iron.id]: { plan: 'free', maxClients: 1 },
  [TEST_TENANTS.norte.id]: { plan: 'starter', maxClients: 15 },
};

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function randomCode(): string {
  return Array.from(
    { length: 8 },
    () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
  ).join('');
}

export const userIdFor = (email: string) => `user-${email}`;
