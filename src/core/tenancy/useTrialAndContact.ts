import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CreateTrialInviteResult, SaveContactLinkResult } from './trial-and-contact';
import { useTenancyContext } from './useTenancy';

// El código de prueba (D-fase5-11) y "Cómo contactarme" (D-fase5-13) del
// negocio activo. El tenant va en la clave de la caché, como en useCoachData.

function useActiveTenantId(): string | null {
  return useTenancyContext().tenancy.tenant?.id ?? null;
}

function trialInviteQueryKey(tenantId: string | null) {
  return ['tenancy', 'trial-invite', tenantId] as const;
}

function contactLinkQueryKey(tenantId: string | null) {
  return ['tenancy', 'contact-link', tenantId] as const;
}

/** El código de prueba activo del negocio, o null si todavía no tiene. */
export function useTrialInvite() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: trialInviteQueryKey(tenantId),
    queryFn: () => source.getTrialInvite(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

/** Crear el código de prueba (el anterior deja de valer). Sin conexión no se intenta. */
export function useCreateTrialInvite() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation<CreateTrialInviteResult, Error, number>({
    mutationFn: async (days) => {
      if (!navigator.onLine) {
        return { status: 'offline' };
      }
      return source.createTrialInvite(tenantId ?? '', days);
    },
    onSuccess: (result) => {
      if (result.status === 'ok') {
        queryClient.setQueryData(trialInviteQueryKey(tenantId), result.invite);
      }
    },
  });
}

/** "Cómo contactarme" del negocio activo. */
export function useContactLink() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: contactLinkQueryKey(tenantId),
    queryFn: () => source.getContactLink(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

/** Guardar el contacto (null lo quita). Solo el dueño. Sin conexión no se intenta. */
export function useSaveContactLink() {
  const { source } = useTenancyContext();
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation<SaveContactLinkResult, Error, string | null>({
    mutationFn: async (link) => {
      if (!navigator.onLine) {
        return 'offline';
      }
      return source.saveContactLink(tenantId ?? '', link);
    },
    onSuccess: (result, link) => {
      if (result === 'ok') {
        queryClient.setQueryData(contactLinkQueryKey(tenantId), link);
      }
    },
  });
}
