import type { AuthChangeEvent as SupabaseAuthEvent, Session } from '@supabase/supabase-js';
import { z } from 'zod';

import { logger } from '../../lib';
import { AUTH_STORAGE_KEY, getSupabaseClient } from '../../supabase';
import { classifyAuthError } from '../auth-errors';
import type { EmailStatus, RawAuthError } from '../auth-errors';
import type { AuthChangeEvent, AuthFailureReason, AuthResult, AuthUser } from '../auth-types';
import type { SignupProfile } from '../signup';

// Piezas comunes del AuthService real (el único sitio de la app que habla con Supabase Auth).

export type AuthClient = ReturnType<typeof getSupabaseClient>;

const emailStatusSchema = z.enum(['none', 'unconfirmed', 'confirmed']);

export type EmailStatusResult =
  { ok: true; status: EmailStatus } | { ok: false; reason: AuthFailureReason };

export function toUser(session: Session | null): AuthUser | null {
  if (session === null) {
    return null;
  }
  return { id: session.user.id, email: session.user.email ?? '' };
}

export function toAppEvent(event: SupabaseAuthEvent): AuthChangeEvent {
  switch (event) {
    case 'INITIAL_SESSION':
      return 'initial';
    case 'SIGNED_IN':
      return 'signed-in';
    case 'SIGNED_OUT':
      return 'signed-out';
    default:
      return 'updated';
  }
}

export function failure(
  error: RawAuthError,
  action: string,
): { ok: false; reason: AuthFailureReason } {
  const kind = classifyAuthError(error);
  const reason = kind === 'invalid_credentials' ? 'unknown' : kind;
  if (reason === 'unknown') {
    // Sin datos personales: solo el código técnico del error.
    logger.error(`Auth: ${action} failed`, { code: error.code, status: error.status });
  }
  return { ok: false, reason };
}

export const OK: AuthResult = { ok: true };

export function readStoredSession(): string | null {
  try {
    return localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Los datos del registro, con los nombres que usan el trigger y las plantillas. */
export function toUserMetadata(profile: SignupProfile) {
  return {
    display_name: profile.displayName.trim(),
    locale: profile.locale,
    weight_unit: profile.weightUnit,
    terms_version: profile.termsVersion,
  };
}

export function resultOf(error: RawAuthError | null, action: string): AuthResult {
  return error === null ? OK : failure(error, action);
}

/** ¿Tiene cuenta este email? Lo usa la app para dar el mensaje correcto (D-043). */
export async function fetchEmailStatus(email: string): Promise<EmailStatusResult> {
  const { data, error } = await getSupabaseClient().rpc('email_status', { p_email: email });
  if (error !== null) {
    return failure(error, 'email status');
  }
  const parsed = emailStatusSchema.safeParse(data);
  if (!parsed.success) {
    logger.error('Auth: unexpected email status response');
    return { ok: false, reason: 'unknown' };
  }
  return { ok: true, status: parsed.data };
}

/**
 * Antes de mandar un código se comprueba que el email tiene cuenta: si no la
 * tiene, no se envía nada y la app lo dice (D-043).
 */
export async function requireAccount(email: string): Promise<AuthResult> {
  const status = await fetchEmailStatus(email);
  if (!status.ok) {
    return status;
  }
  return status.status === 'none' ? { ok: false, reason: 'no_account' } : OK;
}
