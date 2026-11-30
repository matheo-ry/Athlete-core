import { DEFAULT_BRAND, useBrandPreview } from '@/core/branding';

/**
 * Pinta la marca de ATHLETE CORE mientras está montado, en vez de la del coach:
 * con el negocio en pausa, nada de lo que ve un cliente o un staff lleva su marca
 * (D-fase5-9, D-5.9-7).
 */
export function PlatformBrand() {
  useBrandPreview(DEFAULT_BRAND);
  return null;
}
