# Refactor — repartir `supabase-auth-service.ts` por temas

- **Fecha:** 2026-12-20
- **PR:** rama `refactor/supabase-auth-service`
- **Encargo:** estructura (`src/core` es zona protegida: el propietario autorizó terminar todo). Solo reparto de código: **no cambia el comportamiento**.

## Qué cambió

`createSupabaseAuthService` era una función de ~270 líneas con 17 métodos. Ahora cada tema es una función que recibe el cliente de Supabase y devuelve sus métodos (`Pick<AuthService, …>`), en `src/core/auth/api/`:

| Archivo | Métodos |
|---|---|
| `auth-session.ts` | `onChange`, `needsCurrentPassword`, `signOut` |
| `auth-signin.ts` | `signInWithPassword`, `sendSignInCode`, `verifySignInCode`, `sendPasswordResetCode`, `verifyPasswordResetCode`, `updatePassword` |
| `auth-signup.ts` | `signUp`, `resendSignupCode`, `verifySignupCode`, `completeSignup` |
| `auth-account.ts` | `getProfile`, `updateProfile`, `exportMyData`, `deleteMyAccount` |
| `auth-helpers.ts` | Lo que comparten: `failure`, `resultOf`, `OK`, `fetchEmailStatus`, `requireAccount`, `toUser`, `toAppEvent`, `toUserMetadata`, `readStoredSession` y el tipo `AuthClient`. |
| `supabase-auth-service.ts` | Junta los cuatro con `...` (y reexporta `fetchEmailStatus`, como antes). |

Los métodos se copiaron tal cual: ningún método usa `this` ni comparte estado con otro; lo único común es el `client`, que cada función recibe como argumento. Los tests existentes quedan intactos.

## Decisiones

### D-refactor-auth-1 · Factorías con `Pick<AuthService, …>`
- **Decisión:** cada archivo devuelve exactamente los métodos de su tema.
- **Por qué:** si se añade un método a `AuthService` y no se asigna a ningún tema, no compila.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- `updateProfile` sigue siendo largo (el parche campo a campo): ya es un único método con una sola razón de cambiar.
