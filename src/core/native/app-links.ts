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

/** La ruta del enlace: `athletecore://join` → `/join`; `https://host/join` → `/join`. */
function pathOf(url: URL, publicAppUrl: string | null): string | null {
  if (url.protocol === `${APP_SCHEME}:`) {
    // En `athletecore://join`, "join" llega como host y la ruta queda vacía.
    return `/${url.host}${url.pathname}`.replace(/\/+$/, '');
  }
  const host = publicHost(publicAppUrl);
  if (url.protocol === 'https:' && host !== null && url.host === host) {
    return url.pathname.replace(/\/+$/, '');
  }
  return null;
}

/**
 * La ruta de la app a la que lleva un enlace, o `null` si no es uno permitido.
 * Pura: se prueba sin Capacitor.
 */
export function appLinkPath(raw: string, publicAppUrl: string | null): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const path = pathOf(url, publicAppUrl);
  if (path === null || !ALLOWED_PATHS.includes(path)) {
    return null;
  }
  const code = codeSchema.safeParse(url.searchParams.get('code'));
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
 */
export function listenToAppLinks(navigate: (path: string) => void): () => void {
  if (!isNativeApp()) {
    return () => undefined;
  }
  let stopped = false;
  let remove: (() => Promise<void>) | null = null;

  App.getLaunchUrl()
    .then((launch) => {
      if (!stopped && launch?.url !== undefined) {
        open(launch.url, navigate);
      }
    })
    .catch(logNativeError('getLaunchUrl'));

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
 * ¿Es el navegador de un móvil? Para ofrecer "¿Tienes la app? Ábrela" en /join.
 * No sale en el ordenador ni dentro de la app instalada.
 */
export function isMobileBrowser(userAgent: string): boolean {
  if (isNativeApp()) {
    return false;
  }
  return /Android|iPhone|iPad|iPod/i.test(userAgent);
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
