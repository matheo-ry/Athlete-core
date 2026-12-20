import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useTenancy } from '../tenancy';
import {
  assignClientFee,
  createClientFee,
  fetchBlockUnpaid,
  fetchClientFees,
  fetchClientSubscriptions,
  saveBlockUnpaid,
  setClientFeeActive,
} from './api/client-fees-api';
import type { ClientFeeResult, FeeInput } from './client-fees-schema';

// Las cuotas de los clientes, para el dueño del negocio activo (PR 6.9). Solo se
// piden con rol de dueño y con el flag encendido (lo decide quien llama con `enabled`).

const key = (name: string, tenantId: string | null) => ['client-payments', name, tenantId] as const;

function useOwnerTenantId(enabled: boolean): string | null {
  const { tenant, role } = useTenancy();
  return enabled && role === 'owner' ? (tenant?.id ?? null) : null;
}

export function useClientFees(enabled: boolean) {
  const tenantId = useOwnerTenantId(enabled);
  return useQuery({
    queryKey: key('fees', tenantId),
    queryFn: () => fetchClientFees(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

export function useClientSubscriptions(enabled: boolean) {
  const tenantId = useOwnerTenantId(enabled);
  return useQuery({
    queryKey: key('subscriptions', tenantId),
    queryFn: () => fetchClientSubscriptions(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

export function useBlockUnpaid(enabled: boolean) {
  const tenantId = useOwnerTenantId(enabled);
  return useQuery({
    queryKey: key('block', tenantId),
    queryFn: () => fetchBlockUnpaid(tenantId ?? ''),
    enabled: tenantId !== null,
  });
}

/** Una escritura con su aviso de "sin conexión" y la recarga de lo que cambia. */
function useFeeMutation<TInput>(
  names: readonly string[],
  run: (tenantId: string, input: TInput) => Promise<ClientFeeResult>,
) {
  const { tenant } = useTenancy();
  const queryClient = useQueryClient();
  const tenantId = tenant?.id ?? '';
  return useMutation<ClientFeeResult, Error, TInput>({
    mutationFn: (input) =>
      navigator.onLine ? run(tenantId, input) : Promise.resolve<ClientFeeResult>('offline'),
    onSuccess: (result) => {
      if (result === 'ok') {
        for (const name of names) {
          void queryClient.invalidateQueries({ queryKey: key(name, tenantId) });
        }
      }
    },
  });
}

export function useCreateClientFee() {
  return useFeeMutation<FeeInput>(['fees'], createClientFee);
}

export function useSetClientFeeActive() {
  return useFeeMutation<{ feeId: string; isActive: boolean }>(['fees'], (tenantId, input) =>
    setClientFeeActive(tenantId, input.feeId, input.isActive),
  );
}

export function useAssignClientFee() {
  return useFeeMutation<{ clientId: string; feeId: string | null }>(
    ['subscriptions'],
    (tenantId, input) => assignClientFee(tenantId, input.clientId, input.feeId),
  );
}

export function useSaveBlockUnpaid() {
  return useFeeMutation<boolean>(['block'], saveBlockUnpaid);
}
