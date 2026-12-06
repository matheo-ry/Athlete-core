import { z } from 'zod';

import type { BrandMode } from '../branding/brand-schema';
import { parseBrand } from '../branding/parse-brand';
import type { HealthConsentChange, HealthConsentState } from './health-consent';
import type { InvitePreview, JoinResult } from './invite';
import type { PlanLimit, TenantMember } from './members';
import { ROLES, profileForRole } from './tenancy-types';
import type { Role, Tenancy, Tenant } from './tenancy-types';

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

/** Cómo le va al usuario con un coach: 'ok', 'plan_full' al reactivar sin plazas… */
export type MemberActionResult =
  'ok' | 'plan_full' | 'not_allowed' | 'not_found' | 'offline' | 'error';

/** Dejar a un coach (D-fase4-7). El dueño no puede dejar su propio negocio. */
export type LeaveCoachResult = 'ok' | 'owner_cannot_leave' | 'not_found' | 'offline' | 'error';

/** Borrar para siempre a un cliente dado de baja (D-fase4-8). */
export type PurgeClientResult =
  'ok' | 'client_is_active' | 'not_allowed' | 'not_found' | 'offline' | 'error';

/** De dónde salen los espacios. En la app, de Supabase; en los tests, de una lista falsa. */
import type { TenantSettings } from './tenant-settings';
import type {
  CreateTrialInviteResult,
  SaveContactLinkResult,
  TrialInvite,
} from './trial-and-contact';

export type SaveSettingsResult = 'ok' | 'not_allowed' | 'offline' | 'error';

export interface TenancySource {
  listMemberships(userId: string): Promise<Membership[]>;
  /** A qué coach pertenece un código (D-051). Funciona sin sesión. */
  previewInvite(code: string): Promise<InvitePreview>;
  /** Unirse como cliente con el código (D-054). Necesita sesión. */
  joinWithCode(code: string): Promise<JoinResult>;
  /** Los miembros de un negocio, con su nombre (solo lo ve su coach, D-059). */
  listMembers(tenantId: string): Promise<TenantMember[]>;
  /** El código de invitación normal activo del negocio (solo lo ve su coach). */
  getInviteCode(tenantId: string): Promise<string | null>;
  /** El código de prueba activo del negocio, o null (D-fase5-11). Solo lo ve su coach. */
  getTrialInvite(tenantId: string): Promise<TrialInvite | null>;
  /** Crea el código de prueba de 7 a 10 días; el anterior deja de valer. Solo el dueño. */
  createTrialInvite(tenantId: string, days: number): Promise<CreateTrialInviteResult>;
  /** "Cómo contactarme" del negocio (D-fase5-13). Lo leen sus miembros. */
  getContactLink(tenantId: string): Promise<string | null>;
  /** Guardar (o quitar, con null) el contacto. Solo el dueño. */
  saveContactLink(tenantId: string, link: string | null): Promise<SaveContactLinkResult>;
  /** Crea un código nuevo; el anterior deja de valer al instante (D-050). Solo el dueño. */
  regenerateInviteCode(tenantId: string): Promise<string>;
  getPlanLimit(tenantId: string): Promise<PlanLimit>;
  /** Dar de baja a un cliente (D-055). Solo el dueño. */
  archiveClient(tenantId: string, userId: string): Promise<MemberActionResult>;
  /** Reactivar a un cliente, si hay plaza en el plan (D-055). Solo el dueño. */
  reactivateClient(tenantId: string, userId: string): Promise<MemberActionResult>;
  /** El que llama deja a ese coach: queda dado de baja (D-fase4-7). Solo un cliente activo. */
  leaveCoach(tenantId: string): Promise<LeaveCoachResult>;
  /** Borra para siempre los datos de un cliente dado de baja en ese negocio (D-fase4-8). Solo el dueño. */
  purgeClient(tenantId: string, userId: string): Promise<PurgeClientResult>;
  /** Crear el negocio del usuario, que pasa a ser su dueño (D-049 y D-060). */
  createBusiness(name: string, coachTermsVersion: string): Promise<CreateBusinessResult>;
  /** Los ajustes del negocio (D-076). Los lee cualquier miembro. */
  getSettings(tenantId: string): Promise<TenantSettings>;
  /** Cambiar un ajuste del negocio. Solo el dueño (lo garantiza el RLS). */
  saveSettings(tenantId: string, patch: Partial<TenantSettings>): Promise<SaveSettingsResult>;
  /** Guardar el nombre, los colores y el modo del negocio (D-057). Solo el dueño. */
  updateBrand(tenantId: string, input: BrandInput): Promise<UpdateBrandResult>;
  /** Subir un logo nuevo y apuntarlo en la marca (D-057). Solo el dueño. */
  saveLogo(tenantId: string, file: File): Promise<SaveLogoResult>;
  /** Quitar el logo de la marca: se vuelven a ver las iniciales. Solo el dueño. */
  removeLogo(tenantId: string): Promise<'ok' | 'not_allowed' | 'offline' | 'error'>;
  /** Borrar el archivo de un logo que ya no se usa. Si falla, solo se registra. */
  deleteLogoFile(path: string): Promise<void>;
  /** El consentimiento de datos de salud del usuario en un negocio (D-126). Un fallo se propaga. */
  getHealthConsent(tenantId: string, userId: string): Promise<HealthConsentState>;
  /** Dar el consentimiento (D-140). Solo el propio cliente. */
  grantHealthConsent(tenantId: string): Promise<HealthConsentChange>;
  /** Retirarlo; borra peso, medidas y notas de ese negocio (D-140). Solo el propio cliente. */
  withdrawHealthConsent(tenantId: string): Promise<HealthConsentChange>;
}

export type SaveLogoResult =
  | { status: 'ok'; path: string }
  | { status: 'too_large' | 'invalid_type' | 'not_allowed' | 'offline' | 'error' };

/** Lo que el coach cambia de su marca. El nombre es a la vez el del negocio y el de la marca. */
export interface BrandInput {
  name: string;
  primary: string;
  accent: string;
  mode: BrandMode;
}

export type UpdateBrandResult =
  | 'ok'
  | 'invalid_name'
  | 'invalid_color'
  | 'logo_too_large'
  | 'logo_invalid_type'
  | 'not_allowed'
  | 'offline'
  | 'error';

/** Qué pasa con el logo al guardar la marca: se deja, se cambia por otro o se quita. */
export type LogoChange = { kind: 'keep' } | { kind: 'replace'; file: File } | { kind: 'remove' };

export type CreateBusinessResult =
  | { status: 'created'; tenantId: string }
  | { status: 'already_owner' | 'invalid_name' | 'terms_required' | 'offline' | 'error' };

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
