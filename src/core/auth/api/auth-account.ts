import { z } from 'zod';

import { logger } from '../../lib';
import type { AuthService, DeleteAccountResult } from '../auth-types';
import { PROFILE_COLUMNS, parseProfile } from '../profile';
import type { AuthClient } from './auth-helpers';
import { failure, OK } from './auth-helpers';

// El perfil, exportar mis datos y borrar la cuenta.
// Lo de dentro lo genera la base de datos y se descarga tal cual (D-fase4-10):
// aquí solo se comprueba que es un objeto con su versión.
const exportSchema = z.looseObject({ schema_version: z.number() });

export function createAccountMethods(
  client: AuthClient,
): Pick<AuthService, 'getProfile' | 'updateProfile' | 'exportMyData' | 'deleteMyAccount'> {
  return {
    async getProfile() {
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError !== null) {
        throw new Error(`Could not load the user: ${userError.code ?? 'unknown'}`);
      }
      const { data, error } = await client
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('user_id', userData.user.id)
        .single();
      if (error !== null) {
        throw new Error(`Could not load the profile: ${error.code}`);
      }
      return parseProfile(data);
    },

    async updateProfile(patch) {
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError !== null) {
        return failure(userError, 'update profile (user)');
      }
      const { error } = await client
        .from('profiles')
        .update({
          ...(patch.displayName === undefined ? {} : { display_name: patch.displayName.trim() }),
          ...(patch.locale === undefined ? {} : { locale: patch.locale }),
          ...(patch.weightUnit === undefined ? {} : { weight_unit: patch.weightUnit }),
          ...(patch.defaultRestSeconds === undefined
            ? {}
            : { default_rest_seconds: patch.defaultRestSeconds }),
          ...(patch.restAutostart === undefined ? {} : { rest_autostart: patch.restAutostart }),
          ...(patch.restSound === undefined ? {} : { rest_sound: patch.restSound }),
          ...(patch.restVibration === undefined ? {} : { rest_vibration: patch.restVibration }),
          ...(patch.sameButton === undefined ? {} : { same_button: patch.sameButton }),
          ...(patch.warmupSetsEnabled === undefined
            ? {}
            : { warmup_sets_enabled: patch.warmupSetsEnabled }),
        })
        .eq('user_id', userData.user.id);
      if (error !== null) {
        return failure(error, 'update profile');
      }
      // Los emails los manda Supabase Auth, que no lee `profiles`: el idioma y el
      // nombre van también en los datos de la cuenta (D-044).
      if (patch.locale !== undefined || patch.displayName !== undefined) {
        const { error: metadataError } = await client.auth.updateUser({
          data: {
            ...(patch.locale === undefined ? {} : { locale: patch.locale }),
            ...(patch.displayName === undefined ? {} : { display_name: patch.displayName.trim() }),
          },
        });
        if (metadataError !== null) {
          // El perfil ya se guardó: decirle al usuario que falló sería falso (y reintentar
          // repetiría lo que ya está). Solo se pierde el idioma de los emails; se registra.
          logger.warn('Auth: profile saved but account metadata did not update', {
            code: metadataError.code,
            status: metadataError.status,
          });
        }
      }
      return OK;
    },

    async exportMyData() {
      const { data, error } = await client.rpc('export_my_data');
      if (error !== null) {
        return failure(error, 'export my data');
      }
      const parsed = exportSchema.safeParse(data);
      if (!parsed.success) {
        logger.error('Auth: unexpected export response');
        return { ok: false, reason: 'unknown' };
      }
      return { ok: true, data: parsed.data };
    },

    async deleteMyAccount(): Promise<DeleteAccountResult> {
      const { error } = await client.rpc('delete_my_account');
      if (error === null) {
        return 'ok';
      }
      if (error.message === 'owner_has_active_clients') {
        return 'owner_has_active_clients';
      }
      if (error.message === 'owner_has_active_subscription') {
        return 'owner_has_active_subscription';
      }
      return failure(error, 'delete my account').reason === 'offline' ? 'offline' : 'error';
    },
  };
}
