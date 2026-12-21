// Plazas de clientes de un negocio según su plan. Solo cuentan los clientes activos
// que no están en prueba (D-fase5-11); eso lo resuelve la base de datos.

export interface SeatCount {
  /** Clientes activos que ocupan plaza. */
  active: number;
  /** Plazas del plan; null = sin límite. */
  max: number | null;
}

export interface SeatUsage {
  used: number;
  max: number | null;
  /** Plazas libres; null si el plan no tiene límite. Nunca negativo. */
  free: number | null;
  /** No queda ninguna plaza libre (incluye estar por encima del límite). */
  isFull: boolean;
  /** Hay más clientes activos que plazas (tras bajar de plan, D-fase5-10). */
  isOverLimit: boolean;
  /** Cuántos clientes sobran para volver al límite; 0 si no sobra ninguno. */
  excess: number;
}

export function seatUsage({ active, max }: SeatCount): SeatUsage {
  if (max === null) {
    return { used: active, max: null, free: null, isFull: false, isOverLimit: false, excess: 0 };
  }
  return {
    used: active,
    max,
    free: Math.max(0, max - active),
    isFull: active >= max,
    isOverLimit: active > max,
    excess: Math.max(0, active - max),
  };
}

/**
 * D-fase5-10: por encima del límite no se archiva a nadie; solo se bloquea añadir o
 * reactivar clientes hasta que vuelva a haber una plaza libre. La base de datos lo
 * impone igualmente (`plan_full`); esto es para que la pantalla lo diga antes.
 */
export function canAddClient(usage: SeatUsage): boolean {
  return !usage.isFull;
}

/** Reactivar a un cliente dado de baja ocupa una plaza, igual que añadir uno nuevo (salvo en prueba). */
export function canReactivateClient(usage: SeatUsage, member?: { isInTrial: boolean }): boolean {
  // Quien tiene prueba no ocupa plaza (D-fase5-11), tampoco al reactivarlo.
  return member?.isInTrial === true || canAddClient(usage);
}
