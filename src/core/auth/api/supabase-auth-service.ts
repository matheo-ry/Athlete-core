import { getSupabaseClient } from '../../supabase';
import type { AuthService } from '../auth-types';
import { createAccountMethods } from './auth-account';
import { fetchEmailStatus } from './auth-helpers';
import { createSessionMethods } from './auth-session';
import { createSignInMethods } from './auth-signin';
import { createSignUpMethods } from './auth-signup';

// El AuthService real: el único sitio de la app que habla con Supabase Auth.
// Cada tema vive en su archivo (sesión, entrar, registro, cuenta); aquí se juntan.

export { fetchEmailStatus };

export function createSupabaseAuthService(): AuthService {
  const client = getSupabaseClient();

  return {
    ...createSessionMethods(client),
    ...createSignInMethods(client),
    ...createSignUpMethods(client),
    ...createAccountMethods(client),
  };
}
