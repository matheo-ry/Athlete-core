// Edge Function `billing-portal` (PR 5.16): "Gestionar mi suscripción": abre el portal del proveedor.
// Solo conecta Deno con `_shared/handlers.ts`, que es lo que prueba Vitest.
//
// Secretos de Supabase (nunca en el repositorio, regla de oro 3):
//   STRIPE_SECRET_KEY   la clave secreta del proveedor (guía de pagos §8)
//   APP_URL             la dirección de la web, sin barra final
// Que Supabase da solo a la función: SUPABASE_URL y SUPABASE_ANON_KEY (pública).
//
// Va con la sesión del usuario: la base de datos decide si es el dueño. Esta
// función no usa la clave de servicio. Solo en la web (D-fase5-5).
import { handlePortal } from '../_shared/handlers.ts';
import { callRpc } from '../_shared/postgrest.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response> | Response): void;
};

Deno.serve((request) => {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const authorization = request.headers.get('authorization') ?? '';
  const token = authorization.toLowerCase().startsWith('bearer ') ? authorization.slice(7) : '';
  const secretKey = Deno.env.get('STRIPE_SECRET_KEY');
  return handlePortal(request, {
    appUrl: Deno.env.get('APP_URL'),
    hasSession: token !== '',
    stripe: secretKey === undefined || secretKey === '' ? null : { secretKey, fetchFn: fetch },
    rpcAsUser: (name, args) =>
      callRpc({ url, apiKey: anonKey, bearer: token, fetchFn: fetch }, name, args),
  });
});
