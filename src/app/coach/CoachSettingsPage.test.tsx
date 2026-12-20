import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Membership } from '@/core/tenancy';
import { createFakeAuthService } from '@/test/fake-auth-service';
import { PRODUCT_FEATURES, createFakeFlagsSource } from '@/test/fake-flags-source';
import { TEST_TENANTS, createFakeTenancySource } from '@/test/fake-tenancy-source';
import { renderApp } from '@/test/render-app';

const owner: Membership = {
  tenantId: TEST_TENANTS.iron.id,
  role: 'owner',
  status: 'active',
  joinedAt: '2026-11-01T10:00:00Z',
  tenantName: TEST_TENANTS.iron.name,
  tenant: TEST_TENANTS.iron,
  tenantStatus: 'active',
};

describe('Ajustes del coach', () => {
  const errors = vi.spyOn(console, 'error');

  beforeEach(() => {
    errors.mockClear();
    errors.mockImplementation(() => undefined);
  });

  afterEach(() => {
    errors.mockReset();
  });

  // Tres secciones del dueño con `key={tenant.id}` eran hermanas con la misma clave y
  // React avisaba "two children with the same key". Cada una lleva su propia clave.
  it('las secciones del dueño no repiten claves (React no avisa de claves duplicadas)', async () => {
    const email = 'coach@example.test';
    const auth = createFakeAuthService({ signedInAs: email });
    const tenancy = createFakeTenancySource({
      currentEmail: () => auth.currentUser?.email ?? null,
      memberships: { [email]: [owner] },
    });
    const flags = createFakeFlagsSource({ [TEST_TENANTS.iron.id]: PRODUCT_FEATURES });
    await renderApp('/coach/settings', { auth, tenancy, flags });
    await screen.findByRole('heading', { name: 'Settings' });

    const duplicateKeyWarnings = errors.mock.calls.filter((call) =>
      call.some((part) => typeof part === 'string' && part.includes('same key')),
    );
    expect(duplicateKeyWarnings).toEqual([]);
  });
});
