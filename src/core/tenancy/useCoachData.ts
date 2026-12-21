import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  BrandInput,
  LogoChange,
  MemberActionResult,
  PurgeClientResult,
  SaveLogoResult,
  SaveSettingsResult,
  UpdateBrandResult,
} from './membership';
import { DEFAULT_TENANT_SETTINGS } from './tenant-settings';
import type { TenantSettings } from './tenant-settings';
import { useTenancyContext } from './useTenancy';

// Datos que solo ve el coach del negocio activo: sus miembros, su código de
// invitación y el límite de su plan. El tenant va en la clave de la caché: al
// cambiar de espacio no se reutilizan los datos del anterior.

function useActiveTenantId(): string | null {
  return useTenancyContext().tenancy.tenant?.id ?? null;
}

export function tenantMembersQueryKey(tenantId: string | null) {
  return ['tenancy', 'members', tenantId] as const;
}

/** Los miembros del negocio activo, con su nombre (D-059). */
export function useTenantMembers() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: tenantMembersQueryKey(tenantId),
    queryFn: () => source.listMembers(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

/** El código de invitación activo del negocio (D-050). */
export function useInviteCode() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: ['tenancy', 'invite-code', tenantId],
    queryFn: () => source.getInviteCode(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

/** Cambiar el código: el anterior y sus enlaces dejan de valer al instante (D-050). */
export function useRegenerateInviteCode() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => source.regenerateInviteCode(tenantId ?? ''),
    onSuccess: (code) => {
      queryClient.setQueryData(['tenancy', 'invite-code', tenantId], code);
    },
  });
}

/**
 * Dar de baja o reactivar a un cliente (D-055). Si sale bien, se vuelve a pedir
 * la lista de miembros. Sin conexión no se intenta.
 */
export function useClientStatusChange(action: 'archive' | 'reactivate') {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation<MemberActionResult, Error, string>({
    mutationFn: async (userId) => {
      if (!navigator.onLine) {
        return 'offline';
      }
      return action === 'archive'
        ? source.archiveClient(tenantId ?? '', userId)
        : source.reactivateClient(tenantId ?? '', userId);
    },
    onSuccess: async (result) => {
      if (result === 'ok') {
        await queryClient.invalidateQueries({ queryKey: tenantMembersQueryKey(tenantId) });
      }
    },
  });
}

/**
 * Borrar para siempre los datos de un cliente dado de baja (D-fase4-8). Solo
 * el dueño; la base de datos lo comprueba. Si sale bien, se vuelve a pedir la
 * lista de miembros: ya no sale. Sin conexión no se intenta.
 */
export function usePurgeClient() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation<PurgeClientResult, Error, string>({
    mutationFn: async (userId) => {
      if (!navigator.onLine) {
        return 'offline';
      }
      return source.purgeClient(tenantId ?? '', userId);
    },
    onSuccess: async (result) => {
      if (result === 'ok') {
        await queryClient.invalidateQueries({ queryKey: tenantMembersQueryKey(tenantId) });
      }
    },
  });
}

const LOGO_FAILURES: Record<Exclude<SaveLogoResult['status'], 'ok'>, UpdateBrandResult> = {
  too_large: 'logo_too_large',
  invalid_type: 'logo_invalid_type',
  not_allowed: 'not_allowed',
  offline: 'offline',
  error: 'error',
};

/**
 * Guardar la marca del negocio activo (D-057): nombre, colores, modo y logo.
 * Primero el logo: si el archivo no se puede subir, no cambia nada. Después se
 * vuelven a pedir los espacios, para que la marca nueva se vea al momento en
 * toda la app del coach, y se borra el archivo del logo anterior. Sin conexión
 * no se intenta.
 */
export function useUpdateBrand() {
  const { source, refresh, tenancy } = useTenancyContext();
  const tenantId = tenancy.tenant?.id ?? '';
  const currentLogo = tenancy.tenant?.branding.logoPath ?? null;
  return useMutation<UpdateBrandResult, Error, { brand: BrandInput; logo: LogoChange }>({
    mutationFn: async ({ brand, logo }) => {
      if (!navigator.onLine) {
        return 'offline';
      }
      if (logo.kind === 'replace') {
        const saved = await source.saveLogo(tenantId, logo.file);
        if (saved.status !== 'ok') {
          return LOGO_FAILURES[saved.status];
        }
      }
      if (logo.kind === 'remove' && currentLogo !== null) {
        const removed = await source.removeLogo(tenantId);
        if (removed !== 'ok') {
          return removed;
        }
      }
      const result = await source.updateBrand(tenantId, brand);
      // Aunque falle, el logo puede haber cambiado ya: se piden los espacios igual.
      await refresh();
      if (logo.kind !== 'keep' && currentLogo !== null) {
        await source.deleteLogoFile(currentLogo);
      }
      return result;
    },
  });
}

/** El plan del negocio y su límite de clientes (D-017). */
export function usePlanLimit() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: ['tenancy', 'plan', tenantId],
    queryFn: () => source.getPlanLimit(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

function tenantSettingsQueryKey(tenantId: string | null) {
  return ['tenancy', 'settings', tenantId] as const;
}

/**
 * Los ajustes del negocio activo (D-076). Mientras cargan, o si no se pueden
 * leer, valen los de por defecto: son preferencias, no bloquean nada.
 */
export function useTenantSettingsState() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  const query = useQuery({
    queryKey: tenantSettingsQueryKey(tenantId),
    queryFn: () => source.getSettings(tenantId ?? ''),
    enabled: tenantId !== null,
  });
  return {
    settings: query.data ?? DEFAULT_TENANT_SETTINGS,
    /** Sin datos todavía: "los de por defecto" no son los del negocio, y no se deben enseñar como tales. */
    isPending: query.data === undefined && !query.isError,
    isError: query.data === undefined && query.isError,
    retry: () => void query.refetch(),
  };
}

/** Los ajustes del negocio; hasta que llegan (o si fallan), los de por defecto. */
export function useTenantSettings(): TenantSettings {
  return useTenantSettingsState().settings;
}

/** Cambiar un ajuste del negocio activo. Solo el dueño. Sin conexión no se intenta. */
export function useSaveTenantSettings() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation<SaveSettingsResult, Error, Partial<TenantSettings>>({
    mutationFn: async (patch) => {
      if (!navigator.onLine) {
        return 'offline';
      }
      return source.saveSettings(tenantId ?? '', patch);
    },
    onSuccess: async (result) => {
      if (result === 'ok') {
        await queryClient.invalidateQueries({ queryKey: tenantSettingsQueryKey(tenantId) });
      }
    },
  });
}
