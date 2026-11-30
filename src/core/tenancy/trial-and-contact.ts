import { z } from 'zod';

// El código de prueba del coach (D-fase5-11) y su "Cómo contactarme"
// (D-fase5-13). Lógica pura: lo que llega de la base de datos se valida aquí.

/** Los días que puede durar una prueba: de 7 a 10 (el check de tenant_invites). */
export const TRIAL_DAY_OPTIONS = [7, 8, 9, 10] as const;

export interface TrialInvite {
  code: string;
  days: number;
}

export type CreateTrialInviteResult =
  { status: 'ok'; invite: TrialInvite } | { status: 'not_allowed' | 'offline' | 'error' };

const trialInviteRowSchema = z.object({
  code: z.string(),
  trial_days: z.number().int().min(7).max(10),
});

/** La fila del código de prueba activo, o null si el negocio no tiene. */
export function parseTrialInvite(row: unknown): TrialInvite | null {
  if (row === null) {
    return null;
  }
  const parsed = trialInviteRowSchema.parse(row);
  return { code: parsed.code, days: parsed.trial_days };
}

export const CONTACT_LINK_MAX = 200;

/**
 * Igual que el check de tenants.contact_link: hasta 200 caracteres y empieza
 * por https://, tel: o mailto:.
 */
export const contactLinkSchema = z
  .string()
  .max(CONTACT_LINK_MAX)
  .regex(/^(https:\/\/|tel:|mailto:)/u);

export type ContactLinkInput = { status: 'ok'; value: string | null } | { status: 'invalid' };

/** Lo que escribe el coach: vacío es "sin contacto"; si no, tiene que ser un enlace válido. */
export function parseContactLinkInput(text: string): ContactLinkInput {
  const value = text.trim();
  if (value === '') {
    return { status: 'ok', value: null };
  }
  return contactLinkSchema.safeParse(value).success
    ? { status: 'ok', value }
    : { status: 'invalid' };
}

export type SaveContactLinkResult = 'ok' | 'invalid' | 'not_allowed' | 'offline' | 'error';

const contactRowSchema = z.object({ contact_link: contactLinkSchema.nullable() });

/** El contacto guardado del negocio; null si no tiene. */
export function parseContactLink(row: unknown): string | null {
  return contactRowSchema.parse(row).contact_link;
}
