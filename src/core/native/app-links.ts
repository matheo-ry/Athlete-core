import { App } from '@capacitor/app';
import { z } from 'zod';

import { env } from '../config';
import { logger } from '../lib';
import { isNativeApp } from './platform';

// Enlaces que abren la app instalada (D-051 y D-fase4-16):
// `athletecore://join?code=XXXX` lleva a `/join?code=XXXX`. También se acepta
// `https://<host de VITE_PUBLIC_APP_URL>/join?code=XXXX`, para cuando lleguen
// los enlaces https verificados (PR 4.13). Todo lo demás se ignora: un enlace
// es un dato de fuera y no puede llevar a cualquier pantalla.

export const APP_SCHEME = 'athletecore';

/** El mismo formato que los códigos de invitación (core/tenancy): solo letras y números. */
const codeSchema = z
  .string()
  .regex(/^[A-Za-z0-9]{6,10}$/)
  .transform((code) => code.toUpperCase());

/** Las rutas que un enlace puede abrir. Hoy, solo unirse con código. */
const ALLOWED_PATHS: readonly string[] = ['/join'];

function publicHost(publicAppUrl: string | null): string | null {
  if (publicAppUrl === null) {
    return null;
  }
  try {
    return new URL(publicAppUrl).host;
  } catch {
    return null;
  }
}

// `athletecore://join/?code=X`: la ruta y la consulta, leídas del texto. No se
// usa `new URL` para el esquema propio: los WebView anteriores a Chromium 130
// lo parten de otra forma (host vacío y ruta `//join`) y el enlace se perdería.
const SCHEME_LINK = /^athletecore:\/\/([^?#]*)(\?[^#]*)?(#.*)?$/i;

interface ParsedLink {
  path: string;
  params: URLSearchParams;
}

function trimSlashes(path: string): string {
  return path.replace(/\/+$/, '');
}

/** La ruta y la consulta del enlace: `athletecore://join` → `/join`; `https://host/join` → `/join`. */
function parseLink(raw: string, publicAppUrl: string | null): ParsedLink | null {
  const scheme = SCHEME_LINK.exec(raw);
  if (scheme !== null) {
    return {
      path: `/${trimSlashes(scheme[1] ?? '')}`,
      params: new URLSearchParams(scheme[2] ?? ''),
    };
  }
  const host = publicHost(publicAppUrl);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol === 'https:' && host !== null && url.host === host) {
    return { path: trimSlashes(url.pathname), params: url.searchParams };
  }
  return null;
}

/**
 * La ruta de la app a la que lleva un enlace, o `null` si no es uno permitido.
 * Pura: se prueba sin Capacitor.
 */
export function appLinkPath(raw: string, publicAppUrl: string | null): string | null {
  const link = parseLink(raw, publicAppUrl);
  if (link === null || !ALLOWED_PATHS.includes(link.path)) {
    return null;
  }
  const code = codeSchema.safeParse(link.params.get('code'));
  if (!code.success) {
    return null;
  }
  return `/join?${new URLSearchParams({ code: code.data }).toString()}`;
}

/** El esquema del enlace, para el registro: nunca la URL entera (puede llevar el código). */
function schemeOf(raw: string): string {
  const match = /^([a-z][a-z0-9+.-]*):/i.exec(raw);
  return match?.[1]?.toLowerCase() ?? 'unknown';
}

function open(raw: string, navigate: (path: string) => void): void {
  const path = appLinkPath(raw, env.publicAppUrl);
  if (path === null) {
    logger.warn('App link ignored', { scheme: schemeOf(raw) });
    return;
  }
  navigate(path);
}

/**
 * En la app instalada, lleva cada enlace permitido a su pantalla: el que abrió
 * la app (si estaba cerrada) y los que lleguen con ella abierta. En el
 * navegador no hace nada. Devuelve cómo dejar de escuchar.
 *
 * Con la app cerrada, Android guarda el `appUrlOpen` del enlace de arranque
 * hasta que alguien escucha, y lo entrega una sola vez. Por eso no se usa
 * `App.getLaunchUrl()`: devolvería el mismo enlace otra vez (dos navegaciones)
 * y lo repetiría tras cada recarga.
 */
export function listenToAppLinks(navigate: (path: string) => void): () => void {
  if (!isNativeApp()) {
    return () => undefined;
  }
  let stopped = false;
  let remove: (() => Promise<void>) | null = null;

  App.addListener('appUrlOpen', ({ url }) => {
    open(url, navigate);
  })
    .then((handle) => {
      remove = () => handle.remove();
      if (stopped) {
        void remove();
      }
    })
    .catch(logNativeError('appUrlOpen'));

  return () => {
    stopped = true;
    if (remove !== null) {
      void remove();
    }
  };
}

/**
 * ¿Se puede ofrecer "¿Tienes la app? Ábrela" en /join? En el navegador de un
 * Android o de un iPhone: los dos registran el esquema (D-4.7-1, D-4.7-ios-1).
 * No sale en el ordenador ni dentro de la app instalada. El iPad con Safari se
 * presenta como un Mac y no se distingue: ahí no sale, y no pasa nada.
 */
export function canOfferAppLink(userAgent: string): boolean {
  if (isNativeApp()) {
    return false;
  }
  return /Android|iPhone|iPod/i.test(userAgent);
}

/** El enlace con el esquema de la app para un código ya validado. */
export function appJoinLink(code: string): string {
  return `${APP_SCHEME}://join?${new URLSearchParams({ code }).toString()}`;
}

function logNativeError(action: string): (error: unknown) => void {
  return (error) => {
    logger.error('Native call failed', {
      action,
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  };
}
