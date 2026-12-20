import type { Membership } from './membership-types';
import { profileForRole } from './tenancy-types';
import type { Tenancy } from './tenancy-types';

// Las reglas de acceso sobre los espacios del usuario. Los tipos, el parseo y el
// contrato de la fuente viven en archivos propios; se reexportan aquí para que
// quien importe de `membership` no cambie.

export { parseMemberships } from './membership-parse';
export { PAYMENT_STATUSES, TENANT_STATUSES, isTenantInactive } from './membership-types';
export type { Membership, MembershipStatus, PaymentStatus, TenantStatus } from './membership-types';
export type {
  BrandInput,
  CreateBusinessResult,
  LeaveCoachResult,
  LogoChange,
  MemberActionResult,
  PurgeClientResult,
  SaveLogoResult,
  SaveSettingsResult,
  TenancySource,
  UpdateBrandResult,
} from './tenancy-source-types';

/**
 * Si el usuario no tiene ningún espacio activo pero lo dieron de baja de
 * alguno, el nombre de ese coach (el más reciente), para decirle "Ya no tienes
 * acceso a …" (D-055). Si no, `null`.
 */
export function lostAccessTo(memberships: readonly Membership[]): string | null {
  if (activeMemberships(memberships).length > 0) {
    return null;
  }
  const archived = memberships
    .filter((membership) => membership.status === 'archived')
    .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
  return archived[0]?.tenantName ?? null;
}

/** Espacios en los que el usuario puede entrar: activos y con el negocio visible. */
export function activeMemberships(memberships: readonly Membership[]): Membership[] {
  return memberships.filter((membership) => membership.status === 'active' && membership.tenant);
}

/**
 * En qué espacio se entra (D-056): el elegido (o el último usado en este
 * dispositivo), si sigue activo; si solo hay uno, ese. Con varios y sin
 * elección, ninguno: hay que elegir en el selector (`needsSpaceChoice`).
 */
export function pickActiveMembership(
  memberships: readonly Membership[],
  preferredTenantId: string | null = null,
): Membership | null {
  const active = activeMemberships(memberships);
  const preferred = active.find((membership) => membership.tenantId === preferredTenantId);
  if (preferred !== undefined) {
    return preferred;
  }
  return active.length === 1 ? (active[0] ?? null) : null;
}

/** ¿Tiene varios espacios y ninguno elegido? Entonces va al selector (D-056). */
export function needsSpaceChoice(
  memberships: readonly Membership[],
  preferredTenantId: string | null = null,
): boolean {
  return (
    activeMemberships(memberships).length > 1 &&
    pickActiveMembership(memberships, preferredTenantId) === null
  );
}

/**
 * Los espacios activos en el orden en que se enseñan: primero el negocio propio
 * y después los coaches, del más antiguo al más nuevo.
 */
export function sortedSpaces(memberships: readonly Membership[]): Membership[] {
  return activeMemberships(memberships).sort((a, b) => {
    const ownA = a.role === 'client' ? 1 : 0;
    const ownB = b.role === 'client' ? 1 : 0;
    return ownA - ownB || a.joinedAt.localeCompare(b.joinedAt);
  });
}

export function tenancyFor(membership: Membership | null): Tenancy {
  if (membership === null || membership.tenant === null) {
    return { tenant: null, role: null, profile: null };
  }
  return {
    tenant: membership.tenant,
    role: membership.role,
    profile: profileForRole(membership.role),
  };
}

export type HomePath = '/coach' | '/client' | '/welcome' | '/select';

/**
 * La pantalla de inicio que le toca a cada uno (D-056): su zona; el selector
 * si tiene varios espacios y ninguno elegido; la bienvenida si no tiene ninguno.
 */
export function homePathFor(tenancy: Tenancy, mustChoose = false): HomePath {
  if (tenancy.profile !== null) {
    return tenancy.profile === 'coach' ? '/coach' : '/client';
  }
  return mustChoose ? '/select' : '/welcome';
}

/** La zona de un espacio: la de coach para el dueño o el staff; la de cliente, si no. */
export function homePathOf(membership: Membership): '/coach' | '/client' {
  return profileForRole(membership.role) === 'coach' ? '/coach' : '/client';
}
