import { z } from 'zod';

import { parseBrand } from '../branding/parse-brand';
import { PAYMENT_STATUSES, TENANT_STATUSES } from './membership-types';
import type { Membership } from './membership-types';
import { ROLES } from './tenancy-types';

// Las filas de la función my_spaces. Son un dato de fuera: se validan (AGENTS.md §4).
const spaceRowSchema = z.object({
  tenant_id: z.string(),
  role: z.enum(ROLES),
  status: z.enum(['active', 'archived']),
  joined_at: z.string(),
  tenant_name: z.string(),
  // Solo llega en los espacios activos: de uno dado de baja solo se sabe el nombre.
  branding: z.unknown(),
  // PR 5.4. Puede ser null (y en una base sin la migración 30, no llegar).
  trial_ends_at: z.iso.datetime({ offset: true }).nullable().optional(),
  // PR 5.2. Solo de los espacios activos.
  tenant_status: z.enum(TENANT_STATUSES).nullable().optional(),
  // PR 6.8. En una base sin esa migración no llegan.
  payment_status: z.enum(PAYMENT_STATUSES).nullable().optional(),
  access_blocked: z.boolean().nullable().optional(),
});

export function parseMemberships(rows: unknown): Membership[] {
  return z
    .array(spaceRowSchema)
    .parse(rows)
    .map((row) => ({
      tenantId: row.tenant_id,
      role: row.role,
      status: row.status,
      joinedAt: row.joined_at,
      tenantName: row.tenant_name,
      tenant:
        row.status === 'active'
          ? { id: row.tenant_id, name: row.tenant_name, branding: parseBrand(row.branding) }
          : null,
      trialEndsAt: row.trial_ends_at ?? null,
      tenantStatus: row.tenant_status ?? null,
      paymentStatus: row.payment_status ?? null,
      accessBlocked: row.access_blocked ?? false,
    }));
}
