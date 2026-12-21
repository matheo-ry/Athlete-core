import { isNetworkError } from '../../auth/auth-errors';
import { logger } from '../../lib';
import type { LeaveCoachResult, MemberActionResult, PurgeClientResult } from '../membership';

export interface RpcError {
  code?: string;
  message?: string;
}

export function failureStatus(error: RpcError, action: string): { status: 'offline' | 'error' } {
  if (isNetworkError(error)) {
    return { status: 'offline' };
  }
  // Sin datos personales: solo el código técnico.
  logger.error(`Tenancy: ${action} failed`, { code: error.code });
  return { status: 'error' };
}

interface StorageFailure {
  message: string;
  status?: number | undefined;
  statusCode?: string | undefined;
}

/** Los errores de Storage al subir un logo, con los motivos que entiende la app. */
export function storageFailure(
  error: StorageFailure,
  action: string,
): 'too_large' | 'invalid_type' | 'not_allowed' | 'offline' | 'error' {
  const status = error.status ?? Number(error.statusCode ?? 0);
  if (status === 413 || /maximum allowed size/i.test(error.message)) {
    return 'too_large';
  }
  if (status === 415 || /mime type/i.test(error.message)) {
    return 'invalid_type';
  }
  if (status === 403 || /row-level security/i.test(error.message)) {
    return 'not_allowed';
  }
  if (isNetworkError(error)) {
    return 'offline';
  }
  logger.error(`Tenancy: ${action} failed`, { status });
  return 'error';
}

/** Los errores de dar de baja y reactivar, con los motivos que entiende la app. */
export function memberActionFailure(error: RpcError, action: string): MemberActionResult {
  switch (error.message) {
    case 'plan_limit_reached':
      return 'plan_full';
    case 'not_allowed':
      return 'not_allowed';
    case 'not_found':
      return 'not_found';
    // El negocio está suspendido o en pausa: no se puede cambiar a nadie.
    case 'tenant_inactive':
      return 'tenant_inactive';
    default:
      return failureStatus(error, action).status;
  }
}

/** Los errores de leave_coach (migración 25), con los motivos que entiende la app. */
export function leaveCoachFailure(error: RpcError): LeaveCoachResult {
  switch (error.message) {
    case 'owner_cannot_leave':
      return 'owner_cannot_leave';
    case 'not_found':
      return 'not_found';
    default:
      return failureStatus(error, 'leave coach').status;
  }
}

/** Los errores de purge_client_data (migración 25). */
export function purgeClientFailure(error: RpcError): PurgeClientResult {
  switch (error.message) {
    case 'client_is_active':
      return 'client_is_active';
    case 'not_allowed':
      return 'not_allowed';
    case 'not_found':
      return 'not_found';
    default:
      return failureStatus(error, 'purge client').status;
  }
}
