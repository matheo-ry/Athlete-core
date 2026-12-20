import { logger } from '../../lib';
import type { AuthService } from '../auth-types';
import { storedSessionUser } from '../offline-session';
import type { AuthClient } from './auth-helpers';
import { readStoredSession, toAppEvent, toUser } from './auth-helpers';

// Escuchar la sesión, cerrarla y saber si hace falta la contraseña actual.
export function createSessionMethods(
  client: AuthClient,
): Pick<AuthService, 'onChange' | 'needsCurrentPassword' | 'signOut'> {
  return {
    onChange(listener) {
      // Supabase avisa siempre primero con INITIAL_SESSION: así se sabe si ya
      // había sesión guardada en el dispositivo.
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION' && session === null) {
          // Sin conexión para renovar el token, la sesión sigue guardada: se
          // entra con ella (offline-session.ts, D-118).
          listener(storedSessionUser(readStoredSession()), 'initial');
          return;
        }
        listener(toUser(session), toAppEvent(event));
      });
      return () => data.subscription.unsubscribe();
    },

    async needsCurrentPassword() {
      // El método con el que se entró en esta sesión: 'password', 'otp',
      // 'recovery'… Solo con contraseña hace falta escribir la actual (D-042).
      const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error !== null) {
        return true;
      }
      // Cada entrada puede llegar como texto ('password') o como objeto con su hora.
      const latest = data.currentAuthenticationMethods
        .map((entry) => (typeof entry === 'string' ? { method: entry, timestamp: 0 } : entry))
        .sort((a, b) => b.timestamp - a.timestamp)[0];
      return latest === undefined || latest.method === 'password';
    },

    async signOut() {
      // 'local': solo este dispositivo; las demás sesiones siguen abiertas.
      // Supabase borra la sesión del dispositivo ANTES de avisar al servidor, así
      // que cerrar sesión funciona aunque no haya conexión. Si el aviso al
      // servidor falla, la sesión ya está cerrada aquí: solo se registra.
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error !== null) {
        logger.warn('Auth: could not revoke the session on the server', {
          code: error.code,
          status: error.status,
        });
      }
    },
  };
}
