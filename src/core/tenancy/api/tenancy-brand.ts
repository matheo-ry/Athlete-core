import { z } from 'zod';
import { LOGO_BUCKET, checkLogoFile, logoPathFor } from '../../branding/logo';
import { logger } from '../../lib';
import { getSupabaseClient } from '../../supabase';
import { failureStatus, storageFailure } from './tenancy-failures';
import type { TenancySource } from '../membership';
import { parseTenantSettings } from '../tenant-settings';

// Los ajustes del negocio, su marca y su logo.
export function createBrandMethods(): Pick<
  TenancySource,
  'getSettings' | 'saveSettings' | 'updateBrand' | 'saveLogo' | 'removeLogo' | 'deleteLogoFile'
> {
  return {
    // Los ajustes son preferencias (ARQUITECTURA §8). Los lee cualquier miembro
    // del negocio; el RLS solo deja cambiarlos al dueño.
    async getSettings(tenantId) {
      const { data, error } = await getSupabaseClient()
        .from('tenants')
        .select('settings')
        .eq('id', tenantId)
        .single();
      if (error !== null) {
        throw new Error(`Could not load tenant settings: ${error.code}`);
      }
      return parseTenantSettings(data.settings);
    },

    // La mezcla (`settings || patch`) la hace la base de datos en una sola sentencia:
    // dos cambios a la vez no se pisan (D-aud2-6). Solo el dueño; otro recibe 'not_allowed'.
    async saveSettings(tenantId, patch) {
      // Sin los valores `undefined`, que JSON no tiene (y la base de datos no entendería).
      const body = z.record(z.string(), z.json()).parse(JSON.parse(JSON.stringify(patch)));
      const { error } = await getSupabaseClient().rpc('update_tenant_settings', {
        p_tenant: tenantId,
        p_patch: body,
      });
      if (error === null) {
        return 'ok';
      }
      if (error.message === 'not_allowed') {
        return 'not_allowed';
      }
      return failureStatus(error, 'save settings').status;
    },

    // update_brand valida otra vez el nombre, los colores y el modo, y solo deja
    // al dueño (D-057).
    async updateBrand(tenantId, { name, primary, accent, mode }) {
      const { error } = await getSupabaseClient().rpc('update_brand', {
        p_tenant: tenantId,
        p_name: name,
        p_primary: primary,
        p_accent: accent,
        p_mode: mode,
      });
      if (error === null) {
        return 'ok';
      }
      if (
        error.message === 'invalid_name' ||
        error.message === 'invalid_color' ||
        error.message === 'not_allowed'
      ) {
        return error.message;
      }
      return failureStatus(error, 'update brand').status;
    },

    // El logo va en Storage, en la carpeta del negocio, con un nombre nuevo cada
    // vez (D-057). Storage vuelve a comprobar el formato y el tamaño, y que es
    // el dueño. Después set_logo lo apunta en la marca.
    async saveLogo(tenantId, file) {
      const problem = checkLogoFile(file);
      const path = logoPathFor(tenantId, file.type, crypto.randomUUID());
      if (problem !== null || path === null) {
        return { status: problem ?? 'invalid_type' };
      }
      const client = getSupabaseClient();
      const upload = await client.storage
        .from(LOGO_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upload.error !== null) {
        return { status: storageFailure(upload.error, 'upload logo') };
      }
      const { error } = await client.rpc('set_logo', { p_tenant: tenantId, p_path: path });
      if (error !== null) {
        // Sin apuntarlo en la marca, el archivo no sirve: se borra.
        await client.storage.from(LOGO_BUCKET).remove([path]);
        return {
          status:
            error.message === 'not_allowed'
              ? 'not_allowed'
              : failureStatus(error, 'set logo').status,
        };
      }
      return { status: 'ok', path };
    },

    async removeLogo(tenantId) {
      const { error } = await getSupabaseClient().rpc('remove_logo', { p_tenant: tenantId });
      if (error === null) {
        return 'ok';
      }
      return error.message === 'not_allowed'
        ? 'not_allowed'
        : failureStatus(error, 'remove logo').status;
    },

    async deleteLogoFile(path) {
      const { error } = await getSupabaseClient().storage.from(LOGO_BUCKET).remove([path]);
      if (error !== null) {
        // El logo ya no se ve; solo queda un archivo de más en Storage.
        logger.warn('Tenancy: could not delete an old logo file', { status: error.status });
      }
    },
  };
}
