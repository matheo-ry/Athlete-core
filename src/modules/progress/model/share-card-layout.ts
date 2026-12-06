// De una tarjeta a la lista de cosas que pintar (D-fase6-7). Los textos llegan ya
// traducidos y con su unidad; los colores son papeles de la marca, no valores.

import { brandInitials } from '@/core/branding';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

const MARGIN = 90;
const TEXT_WIDTH = CARD_WIDTH - MARGIN * 2;
const CENTER = CARD_WIDTH / 2;
const LOGO_SIZE = 240;
/** Ancho medio de un carácter respecto al tamaño de letra, tirando por lo alto. */
const CHAR_WIDTH_RATIO = 0.62;

export interface ShareCardContent {
  headline: string;
  /** Nombre del ejercicio; null en racha y número de entrenos. */
  title: string | null;
  value: string;
  detail: string | null;
  date: string | null;
}

export interface ShareCardBrand {
  name: string;
  handle: string | null;
  hasLogo: boolean;
}

export type CardColorRole = 'primary' | 'onPrimary' | 'accent';

export type CardElement =
  | { type: 'background'; color: CardColorRole }
  | { type: 'logo'; x: number; y: number; size: number }
  | {
      type: 'text';
      text: string;
      /** Centro horizontal y línea base. */
      x: number;
      y: number;
      size: number;
      weight: 'regular' | 'bold';
      color: CardColorRole;
      maxWidth: number;
    };

export interface ShareCardLayout {
  width: number;
  height: number;
  elements: CardElement[];
}

export function estimateTextWidth(text: string, size: number): number {
  return Array.from(text).length * size * CHAR_WIDTH_RATIO;
}

/** Parte en líneas que caben; lo que no entra en `maxLines` acaba en "…". */
export function wrapText(text: string, size: number, maxLines: number): string[] {
  const perLine = Math.floor(TEXT_WIDTH / (size * CHAR_WIDTH_RATIO));
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    let rest = Array.from(word);
    const joined = line ? `${line} ${word}` : word;
    if (Array.from(joined).length <= perLine) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    while (rest.length > perLine) {
      lines.push(rest.slice(0, perLine).join(''));
      rest = rest.slice(perLine);
    }
    line = rest.join('');
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;

  const kept = lines.slice(0, maxLines);
  const last = Array.from(kept[maxLines - 1] ?? '').slice(0, perLine - 1);
  kept[maxLines - 1] = `${last.join('')}…`;
  return kept;
}

function fitSize(text: string, size: number): number {
  const width = estimateTextWidth(text, size);
  return width <= TEXT_WIDTH ? size : Math.floor((size * TEXT_WIDTH) / width);
}

export function layoutShareCard(content: ShareCardContent, brand: ShareCardBrand): ShareCardLayout {
  const elements: CardElement[] = [{ type: 'background', color: 'primary' }];
  const text = (
    value: string,
    y: number,
    size: number,
    weight: 'regular' | 'bold' = 'regular',
    color: CardColorRole = 'onPrimary',
  ) => {
    elements.push({
      type: 'text',
      text: value,
      x: CENTER,
      y,
      size: fitSize(value, size),
      weight,
      color,
      maxWidth: TEXT_WIDTH,
    });
  };

  if (brand.hasLogo) {
    elements.push({ type: 'logo', x: CENTER - LOGO_SIZE / 2, y: 160, size: LOGO_SIZE });
  } else {
    text(brandInitials(brand.name), 340, 160, 'bold');
  }
  text(brand.name, 500, 56, 'bold');

  text(content.headline, 760, 60);
  if (content.title !== null) {
    wrapText(content.title, 72, 3).forEach((line, i) => text(line, 880 + i * 90, 72, 'bold'));
  }
  text(content.value, 1340, 220, 'bold');
  if (content.detail !== null) text(content.detail, 1450, 64);
  if (content.date !== null) text(content.date, 1580, 48);
  const handle = brand.handle?.trim().replace(/^@+/u, '').trim() ?? '';
  if (handle !== '') text(`@${handle}`, 1780, 52, 'bold');

  return { width: CARD_WIDTH, height: CARD_HEIGHT, elements };
}
