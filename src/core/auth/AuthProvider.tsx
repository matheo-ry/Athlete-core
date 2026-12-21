import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { logger } from '../lib';
import { AuthContext } from './auth-context';
import type { AuthContextValue } from './auth-context';
import type { AuthService, AuthStatus, AuthUser, SignedOutReason } from './auth-types';
import {
  clearLastActiveAt,
  isInactiveTooLong,
  readLastActiveAt,
  writeLastActiveAt,
} from './inactivity';

interface AuthProviderProps {
  service: AuthService;
  children: ReactNode;
  /** Solo para tests: la hora "actual". */
  now?: () => number;
  /**
   * Se llama cuando la sesión pasa de un usuario a OTRO sin quedar cerrada entre medias
   * (confirmar un código con otro email en /verify o /reset-password). Quien lo da debe
   * hacer la limpieza de un cierre de sesión del usuario anterior: nada suyo (caché,
   * borradores, código pendiente) debe verlo el nuevo.
   */
  onAccountSwitch?: (previousUserId: string) => void;
}

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  signedOutReason: SignedOutReason;
}

/** Al perder la sesión: ¿la cerró el usuario (o borró su cuenta), caducó, o nunca la hubo? */
function signedOutReasonAfter(
  previous: AuthState,
  requested: 'explicit' | 'deleted' | null,
): SignedOutReason {
  if (requested !== null) {
    return requested;
  }
  if (previous.status === 'signed-in' || previous.signedOutReason === 'expired') {
    return 'expired';
  }
  return null;
}

/**
 * La sesión del usuario (DECISIONES D-045 y D-061).
 * - Se mantiene al recargar y al cerrar la app: la guarda Supabase en el dispositivo.
 * - Si pasan 30 días sin abrir la app, se cierra al arrancar.
 * - Si la sesión se pierde sin que el usuario la cierre, se avisa de que ha caducado.
 */
export function AuthProvider({
  service,
  children,
  now = Date.now,
  onAccountSwitch,
}: AuthProviderProps) {
  const [state, setState] = useState<AuthState>({
    status: 'loading',
    user: null,
    signedOutReason: null,
  });
  // Lo marca signOut(): así un cierre pedido por el usuario no se confunde con
  // una sesión caducada.
  const requestedSignOut = useRef<'explicit' | 'deleted' | null>(null);
  // Quién tenía la sesión: para notar un cambio de usuario sin pasar por "sin sesión".
  const currentUserId = useRef<string | null>(null);
  const switchHandler = useRef(onAccountSwitch);
  useEffect(() => {
    switchHandler.current = onAccountSwitch;
  }, [onAccountSwitch]);

  useEffect(() => {
    const unsubscribe = service.onChange((user, event) => {
      if (user === null) {
        currentUserId.current = null;
        const requested = requestedSignOut.current;
        requestedSignOut.current = null;
        setState((previous) => ({
          status: 'signed-out',
          user: null,
          signedOutReason: signedOutReasonAfter(previous, requested),
        }));
        return;
      }

      if (event === 'initial' && isInactiveTooLong(readLastActiveAt(), now())) {
        // 30 días sin abrir la app: hay que volver a entrar. Si no hay conexión
        // para avisar al servidor, la app igualmente trata la sesión como cerrada.
        clearLastActiveAt();
        currentUserId.current = null;
        setState({ status: 'signed-out', user: null, signedOutReason: 'expired' });
        service.signOut().catch(() => {
          logger.warn('Auth: could not close an inactive session on the server');
        });
        return;
      }

      const previousUserId = currentUserId.current;
      currentUserId.current = user.id;
      if (previousUserId !== null && previousUserId !== user.id) {
        // Antes de pintar nada del nuevo usuario.
        switchHandler.current?.(previousUserId);
      }
      writeLastActiveAt(now());
      setState({ status: 'signed-in', user, signedOutReason: null });
    });
    return unsubscribe;
  }, [service, now]);

  // Cada vez que se vuelve a la app cuenta como "abrirla".
  useEffect(() => {
    if (state.status !== 'signed-in') {
      return undefined;
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        writeLastActiveAt(now());
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [state.status, now]);

  const signOut = useCallback(
    async (options?: { accountDeleted?: boolean }) => {
      requestedSignOut.current = options?.accountDeleted === true ? 'deleted' : 'explicit';
      try {
        await service.signOut();
        clearLastActiveAt();
      } catch (error) {
        requestedSignOut.current = null;
        throw error;
      }
    },
    [service],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, service, signOut }),
    [state, service, signOut],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
