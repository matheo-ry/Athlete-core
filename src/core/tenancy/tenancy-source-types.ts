import type { BrandMode } from '../branding/brand-schema';
import type { HealthConsentChange, HealthConsentState } from './health-consent';
import type { InvitePreview, JoinResult } from './invite';
import type { Membership } from './membership-types';
import type { PlanLimit, TenantMember } from './members';
import type { TenantSettings } from './tenant-settings';
import type {
  CreateTrialInviteResult,
  SaveContactLinkResult,
  TrialInvite,
} from './trial-and-contact';

/** Cómo le va al usuario con un coach: 'ok', 'plan_full' al reactivar sin plazas… */
export type MemberActionResult =
  'ok' | 'plan_full' | 'not_allowed' | 'not_found' | 'tenant_inactive' | 'offline' | 'error';

/** Dejar a un coach (D-fase4-7). El dueño no puede dejar su propio negocio. */
export type LeaveCoachResult = 'ok' | 'owner_cannot_leave' | 'not_found' | 'offline' | 'error';

/** Borrar para siempre a un cliente dado de baja (D-fase4-8). */
export type PurgeClientResult =
  'ok' | 'client_is_active' | 'not_allowed' | 'not_found' | 'offline' | 'error';

/** De dónde salen los espacios. En la app, de Supabase; en los tests, de una lista falsa. */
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
