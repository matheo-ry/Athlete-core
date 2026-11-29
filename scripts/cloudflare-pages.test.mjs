// Test de la configuración de Cloudflare Pages (PR 4.2, D-fase4-13).
//
// public/_redirects y public/_headers se copian tal cual a dist/ y Cloudflare
// los lee al publicar. Nadie los ejecuta en local, así que un cambio que rompa
// una regla no se notaría hasta publicar. Este test lee los dos archivos y
// comprueba las reglas que la web necesita.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

/** Líneas con contenido, sin comentarios (#) ni espacios sobrantes. */
function meaningfulLines(fileName) {
  return readFileSync(path.join(publicDir, fileName), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

/**
 * Lee _headers como lo hace Cloudflare: una línea sin sangría es una ruta y las
 * líneas con sangría debajo son sus cabeceras. "! Nombre" quita una cabecera.
 */
function parseHeaders() {
  const raw = readFileSync(path.join(publicDir, '_headers'), 'utf8').split(/\r?\n/);
  /** @type {{ path: string, set: Map<string, string>, detach: string[] }[]} */
  const rules = [];
  for (const line of raw) {
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      rules.push({ path: line.trim(), set: new Map(), detach: [] });
      continue;
    }
    const rule = rules.at(-1);
    if (!rule) throw new Error(`Cabecera sin ruta: "${line}"`);
    const content = line.trim();
    if (content.startsWith('!')) {
      rule.detach.push(content.slice(1).trim().toLowerCase());
      continue;
    }
    const separator = content.indexOf(':');
    rule.set.set(
      content.slice(0, separator).trim().toLowerCase(),
      content.slice(separator + 1).trim(),
    );
  }
  return rules;
}

/** Cabeceras que recibe una ruta, aplicando las reglas en orden como Cloudflare. */
function headersFor(requestPath) {
  /** @type {Map<string, string>} */
  const result = new Map();
  for (const rule of parseHeaders()) {
    const pattern = new RegExp(
      `^${rule.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`,
    );
    if (!pattern.test(requestPath)) continue;
    for (const name of rule.detach) result.delete(name);
    for (const [name, value] of rule.set) {
      // Si dos reglas ponen la misma cabecera, Cloudflare junta los valores.
      result.set(name, result.has(name) ? `${result.get(name)}, ${value}` : value);
    }
  }
  return result;
}

describe('public/_redirects', () => {
  it('sirve index.html en cualquier ruta, para que recargar /coach/clients no dé 404', () => {
    const rules = meaningfulLines('_redirects').map((line) => line.split(/\s+/));
    expect(rules).toEqual([['/*', '/index.html', '200']]);
  });
});

describe('public/_headers', () => {
  it.each(['/', '/index.html', '/coach/clients', '/assets/index-abc123.js'])(
    'manda las cabeceras de seguridad en %s',
    (requestPath) => {
      const headers = headersFor(requestPath);
      expect(headers.get('x-content-type-options')).toBe('nosniff');
      expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(headers.get('x-frame-options')).toBe('DENY');
      expect(headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=()');
    },
  );

  it.each(['/', '/index.html', '/coach/clients'])(
    'no guarda en caché la página en %s',
    (requestPath) => {
      expect(headersFor(requestPath).get('cache-control')).toBe('no-cache');
    },
  );

  it('guarda /assets/* un año como inmutable, sin mezclarlo con el no-cache de /*', () => {
    expect(headersFor('/assets/index-abc123.js').get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
  });
});
