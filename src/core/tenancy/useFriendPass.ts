import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createFriendPass,
  fetchInvitations,
  fetchMyFriendPass,
  fetchSharingSettings,
  saveFriendPassEnabled,
  saveInstagramHandle,
} from './api/friend-pass-api';
import type { CreateFriendPassResult, SaveSharingResult } from './friend-pass';
import { useTenancyContext } from './useTenancy';

// El pase para un amigo (D-fase6-8) y los ajustes de compartir (@usuario, D-fase6-6) del
// negocio activo. El tenant va en la clave de la caché.

function useActiveTenantId(): string | null {
  return useTenancyContext().tenancy.tenant?.id ?? null;
}

const friendPassKey = (tenantId: string | null) => ['tenancy', 'friend-pass', tenantId] as const;
const sharingKey = (tenantId: string | null) => ['tenancy', 'sharing', tenantId] as const;
const invitationsKey = (tenantId: string | null) => ['tenancy', 'invitations', tenantId] as const;

/** El pase del cliente: si puede invitar, su código activo y cuándo podrá otro. */
export function useMyFriendPass(enabled: boolean) {
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: friendPassKey(tenantId),
    queryFn: () => fetchMyFriendPass(tenantId ?? ''),
    enabled: enabled && tenantId !== null,
  });
}

/** Crear el pase. Sin conexión no se intenta. */
export function useCreateFriendPass() {
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation<CreateFriendPassResult, Error, void>({
    mutationFn: async () => {
      if (!navigator.onLine) {
        return { status: 'offline' };
      }
      return createFriendPass(tenantId ?? '');
    },
    // Con cualquier respuesta se vuelve a leer: "ya hay uno activo" también es un estado.
    onSettled: () => queryClient.invalidateQueries({ queryKey: friendPassKey(tenantId) }),
  });
}

/** El interruptor del pase y el @usuario del negocio activo. */
export function useSharingSettings() {
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: sharingKey(tenantId),
    queryFn: () => fetchSharingSettings(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

function useSaveSharing<T>(save: (tenantId: string, value: T) => Promise<SaveSharingResult>) {
  const tenantId = useActiveTenantId();
  const queryClient = useQueryClient();
  return useMutation<SaveSharingResult, Error, T>({
    mutationFn: async (value) => {
      if (!navigator.onLine) {
        return 'offline';
      }
      return save(tenantId ?? '', value);
    },
    onSuccess: (result) => {
      if (result === 'ok') {
        void queryClient.invalidateQueries({ queryKey: sharingKey(tenantId) });
        void queryClient.invalidateQueries({ queryKey: friendPassKey(tenantId) });
      }
    },
  });
}

/** Encender o apagar el pase para los clientes. Solo el dueño. */
export function useSaveFriendPassEnabled() {
  return useSaveSharing<boolean>(saveFriendPassEnabled);
}

/** Guardar el @usuario (null lo quita). Solo el dueño. */
export function useSaveInstagramHandle() {
  return useSaveSharing<string | null>(saveInstagramHandle);
}

/** Quién entró con el pase de quién (para el dueño). */
export function useInvitations(enabled: boolean) {
  const tenantId = useActiveTenantId();
  return useQuery({
    queryKey: invitationsKey(tenantId),
    queryFn: () => fetchInvitations(tenantId ?? ''),
    enabled: enabled && tenantId !== null,
  });
}
