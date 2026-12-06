import { useEffect, useState } from 'react';

import { logoUrl, pickReadableOn, useBrand } from '@/core/branding';
import type { Brand } from '@/core/branding';
import { logger } from '@/core/lib';

import type { ShareCardContent } from '../model/share-card-layout';
import { layoutShareCard } from '../model/share-card-layout';
import type { ShareCardColors } from './draw-share-card';
import { loadLogoImage, renderShareCardBlob } from './draw-share-card';

export type ShareCardImageState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; blob: Blob; previewUrl: string };

/** Lo último que se dibujó y para qué entradas: si ya no coinciden, vuelve a "cargando". */
interface Drawn {
  content: ShareCardContent;
  handle: string | null;
  brand: Brand;
  state: Exclude<ShareCardImageState, { status: 'loading' }>;
}

/**
 * Dibuja la tarjeta con la marca del coach (D-fase6-7). Si el logo no carga, salen las
 * iniciales. La imagen vive solo en el dispositivo: no se sube a ningún sitio.
 * `handle` es el @usuario del coach; todavía no existe (llega con el 6.5), así que
 * hoy siempre es `null`.
 */
export function useShareCardImage(
  content: ShareCardContent,
  handle: string | null = null,
): ShareCardImageState {
  const brand = useBrand();
  const [drawn, setDrawn] = useState<Drawn | null>(null);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    const run = async () => {
      const logo = brand.logoPath === null ? null : await loadLogoImage(logoUrl(brand.logoPath));
      const layout = layoutShareCard(content, {
        name: brand.appName,
        handle,
        hasLogo: logo !== null,
      });
      const colors: ShareCardColors = {
        primary: brand.colors.primary,
        onPrimary: pickReadableOn(brand.colors.primary),
        accent: brand.colors.accent,
      };
      const blob = await renderShareCardBlob(layout, colors, logo);
      if (cancelled) return;
      createdUrl = URL.createObjectURL(blob);
      setDrawn({
        content,
        handle,
        brand,
        state: { status: 'ready', blob, previewUrl: createdUrl },
      });
    };

    run().catch((error: unknown) => {
      logger.error('share card render failed', {
        reason: error instanceof Error ? error.message : 'unknown',
      });
      if (!cancelled) setDrawn({ content, handle, brand, state: { status: 'error' } });
    });

    return () => {
      cancelled = true;
      if (createdUrl !== null) URL.revokeObjectURL(createdUrl);
    };
  }, [content, handle, brand]);

  const current = drawn?.content === content && drawn.handle === handle && drawn.brand === brand;
  return current ? drawn.state : { status: 'loading' };
}
