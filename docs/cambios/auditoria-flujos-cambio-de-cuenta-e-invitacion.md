# Auditoría de flujos: cambio de cuenta e invitación olvidada (puntos 1 y 2)

- **Fecha:** 2026-12-21
- **Rama:** `fix/cambio-de-cuenta-e-invitacion`

## Qué cambió

- **(1) Cambio de cuenta sin cerrar sesión.** `/reset-password` y `/verify` no van tras `RequireGuest` (al confirmar el código ya hay sesión y hay que seguir), así que `verifyOtp` con otro email podía pasar la sesión de A a B sin limpiar nada.
  - `AuthProvider` recuerda el id del usuario actual y, si llega otro sin pasar por "sin sesión", llama a la nueva prop `onAccountSwitch(previousUserId)` **antes** de pintar al nuevo.
  - `app/providers.tsx` la usa para hacer lo del cierre de sesión: `queryClient.clear()`, código pendiente, intención de coach, último espacio, borradores y caché persistida.
  - La limpieza vive en `app/` y no dentro de `AuthProvider` porque `core/auth` no puede importar `core/tenancy` (fronteras de ARQUITECTURA §6).
  - Las dos pantallas, si ya hay sesión al llegar, muestran `SignOutFirstNotice` ("Ya has entrado como …, cierra sesión antes de seguir") en los pasos de email y código. Al cerrar sesión el formulario sale; si luego entra otra cuenta al confirmar el código, no vuelve a bloquear.
- **(2) Código de invitación olvidado.** El código se guarda hasta 7 días sin `userId`; `RootRedirect` + `JoinCodeView` unían solos. Ahora el alta automática solo ocurre si el código se recordó **en esta ejecución** (`wasRememberedThisRun`, marca en memoria que pone `rememberPendingInvite` y quita `clearPendingInvite`). Uno que quedó de otra vez lleva igualmente a `/join` pero con el botón "Unirme".

Tests: `AccountSwitch.test.tsx` (limpieza, y que el mismo usuario no limpia), `SignOutFirstNotice.test.tsx`, y en `JoinAfterSignup.test.tsx` el código guardado de otra ejecución. Mutantes verificados (cada limpieza, cada guarda).

## Decisiones

### D-cambio-cuenta-1 · Marca en memoria en vez de `next=/join` en la URL
- El `next` de la URL se pierde al navegar tras confirmar, así que no distingue nada en `/join`. La marca en memoria cubre el flujo normal (mismo arranque) y deja el botón a quien cerró la app.

## Deuda

- Si la app se cierra mientras se confirma el email por enlace, el usuario ve el botón "Unirme" en vez de entrar solo: es el coste elegido.
- La cola de subida del usuario anterior no se toca al cambiar de cuenta (está separada por usuario, `userKey`).
