import { logger } from '../../lib';
import { classifyAuthError, reasonForInvalidCredentials } from '../auth-errors';
import type { AuthResult, AuthService } from '../auth-types';
import type { AuthClient } from './auth-helpers';
import { failure, fetchEmailStatus, OK, requireAccount, resultOf } from './auth-helpers';

// Entrar con contraseña o con código, recuperar y cambiar la contraseña.
export function createSignInMethods(
  client: AuthClient,
): Pick<
  AuthService,
  | 'signInWithPassword'
  | 'sendSignInCode'
  | 'verifySignInCode'
  | 'sendPasswordResetCode'
  | 'verifyPasswordResetCode'
  | 'updatePassword'
> {
  return {
    async signInWithPassword(email, password): Promise<AuthResult> {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error === null) {
        return { ok: true };
      }
      if (classifyAuthError(error) !== 'invalid_credentials') {
        return failure(error, 'sign in');
      }
      // Supabase no distingue "no existe" de "contraseña mala": se pregunta aparte.
      const status = await fetchEmailStatus(email);
      return status.ok ? { ok: false, reason: reasonForInvalidCredentials(status.status) } : status;
    },

    async sendSignInCode(email) {
      const account = await requireAccount(email);
      if (!account.ok) {
        return account;
      }
      // shouldCreateUser: false. Con un código solo se entra; no se crean cuentas (D-039).
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });
      return resultOf(error, 'send sign-in code');
    },

    async verifySignInCode(email, code) {
      const { error } = await client.auth.verifyOtp({ email, token: code, type: 'email' });
      return resultOf(error, 'verify sign-in code');
    },

    async sendPasswordResetCode(email) {
      const account = await requireAccount(email);
      if (!account.ok) {
        return account;
      }
      const { error } = await client.auth.resetPasswordForEmail(email);
      return resultOf(error, 'send password reset code');
    },

    async verifyPasswordResetCode(email, code) {
      const { error } = await client.auth.verifyOtp({ email, token: code, type: 'recovery' });
      return resultOf(error, 'verify password reset code');
    },

    async updatePassword(newPassword, currentPassword) {
      const { error } = await client.auth.updateUser(
        currentPassword === undefined
          ? { password: newPassword }
          : { password: newPassword, current_password: currentPassword },
      );
      if (error !== null) {
        return failure(error, 'update password');
      }
      // D-042: con la contraseña nueva se cierran las sesiones de los demás
      // dispositivos. Si falla, la contraseña ya está cambiada: solo se registra.
      const { error: othersError } = await client.auth.signOut({ scope: 'others' });
      if (othersError !== null) {
        logger.warn('Auth: could not close the other sessions', {
          code: othersError.code,
          status: othersError.status,
        });
      }
      return OK;
    },
  };
}
