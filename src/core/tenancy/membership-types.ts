import type { Role, Tenant } from './tenancy-types';

// Los "espacios" del usuario: cada negocio al que pertenece y con qué rol
// (DECISIONES D-048 y D-056). Lógica pura, sin React ni Supabase.

export type MembershipStatus = 'active' | 'archived';

export interface Membership {
  tenantId: string;
  role: Role;
  status: MembershipStatus;
  joinedAt: string;
  /** El nombre del negocio: se sabe también si el usuario fue dado de baja (D-055). */
  tenantName: string;
  /** `null` si el usuario ya no puede ver ese negocio (dado de baja, D-055). */
  tenant: Tenant | null;
  /**
   * Fin de su prueba gratuita (UTC), si es cliente en prueba (D-fase5-11). Ausente o
   * `null`: no está en prueba. Pasada la fecha, la base de datos ya no le deja leer
   * nada del negocio (is_member): la app le lleva a la pantalla de cierre (PR 5.8).
   */
  trialEndsAt?: string | null;
  /**
   * Estado del negocio (PR 5.2): 'active', 'past_due', 'suspended' o 'canceled'.
   * Ausente o `null` en un espacio dado de baja. Suspendido o cancelado, la base de
   * datos deja fuera a clientes y staff; el dueño sigue entrando (D-fase5-8).
   */
  tenantStatus?: TenantStatus | null;
  /**
   * Cómo va su cuota con el coach (PR 6.8, D-fase6-12): 'none', 'active', 'past_due' o
   * 'unpaid'. `null` si no tiene cuota o la función está apagada.
   */
  paymentStatus?: PaymentStatus | null;
  /**
   * El coach bloquea a quien no paga y este cliente no ha pagado: la base de datos ya no
   * le deja leer nada del negocio (is_member). Sale de `my_spaces` para no pedirlo a una
   * consulta que él no puede hacer (D-fase6-17).
   */
  accessBlocked?: boolean;
}

export const PAYMENT_STATUSES = ['none', 'active', 'past_due', 'unpaid'] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const TENANT_STATUSES = ['active', 'past_due', 'suspended', 'canceled'] as const;

export type TenantStatus = (typeof TENANT_STATUSES)[number];

/** Suspendido o cancelado: clientes y staff ya no entran (D-fase5-8). */
export function isTenantInactive(status: TenantStatus | null | undefined): boolean {
  return status === 'suspended' || status === 'canceled';
}
