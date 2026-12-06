// Llamar a funciones de la base de datos por la API REST de Supabase con
// `fetch`, sin librería. Dos formas de entrar (PR 5.15):
//  - con el token del usuario (la sesión del dueño): la base de datos decide
//    quién es y qué puede;
//  - con la clave de servicio, que Supabase da a la función como variable de
//    entorno (nunca está en el código ni en la app): solo el webhook.

import type { FetchFn } from './stripe-api.ts';

export interface PostgrestConfig {
  /** Por ejemplo `https://<ref>.supabase.co`. */
  url: string;
  /** La clave pública de la API (la "publishable"/anon): no es secreta. */
  apiKey: string;
  /** El token con el que se llama: el del usuario o el de servicio. */
  bearer: string;
  fetchFn: FetchFn;
}

/** Un error de la base de datos; `message` es el código de `raise exception`. */
export class DbError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export async function callRpc(
  config: PostgrestConfig,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const response = await config.fetchFn(`${config.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: config.apiKey,
      Authorization: `Bearer ${config.bearer}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof json === 'object' && json !== null && 'message' in json
        ? (json as { message?: unknown }).message
        : undefined;
    throw new DbError(response.status, typeof message === 'string' ? message : 'db_error');
  }
  return json;
}
