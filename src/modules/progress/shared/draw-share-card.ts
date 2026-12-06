// Pinta en un `canvas` lo que dice `layoutShareCard` (D-fase6-7). Es la capa fina: no
// decide nada de quÃ© va ni dÃ³nde; solo traduce cada elemento a llamadas del canvas.

import type { CardColorRole, ShareCardLayout } from '../model/share-card-layout';

export type ShareCardColors = Record<CardColorRole, string>;

const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Dibuja la tarjeta entera en un contexto ya dimensionado a `layout.width Ã— height`. */
export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  layout: ShareCardLayout,
  colors: ShareCardColors,
  logo: CanvasImageSource | null,
): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const element of layout.elements) {
    switch (element.type) {
      case 'background':
        ctx.fillStyle = colors[element.color];
        ctx.fillRect(0, 0, layout.width, layout.height);
        break;
      case 'logo':
        if (logo !== null) ctx.drawImage(logo, element.x, element.y, element.size, element.size);
        break;
      case 'text':
        ctx.fillStyle = colors[element.color];
        ctx.font = `${element.weight === 'bold' ? '700' : '400'} ${String(element.size)}px ${FONT_FAMILY}`;
        ctx.fillText(element.text, element.x, element.y, element.maxWidth);
        break;
    }
  }
}

/** La tarjeta como PNG. Falla si el navegador no puede crear el canvas o la imagen. */
export function renderShareCardBlob(
  layout: ShareCardLayout,
  colors: ShareCardColors,
  logo: CanvasImageSource | null,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return Promise.reject(new Error('Canvas is not available'));
  drawShareCard(ctx, layout, colors, logo);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) reject(new Error('Could not create the image'));
      else resolve(blob);
    }, 'image/png');
  });
}

/**
 * Carga el logo para el canvas. `crossOrigin` evita que el canvas quede "manchado" y no
 * se pueda exportar; si el logo no carga o no deja, devuelve `null` y la tarjeta usa las
 * iniciales (D-fase6-7).
 */
export function loadLogoImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      resolve(null);
    };
    image.src = url;
  });
}
