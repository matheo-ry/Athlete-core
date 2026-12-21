# Retoques del PR 247: recargar /verify y marca en memoria

- **Fecha:** 2026-12-21
- **Rama:** `fix/verify-recarga-y-marca`

- **/verify recargado.** Con la sesión del propio registro pendiente (el email coincide con el de `pending-signup`), ya no sale "cierra sesión": como el código ya está confirmado, se sigue con el paso que toque (elegir contraseña o terminar). Con otro email sí se pide cerrar sesión. Test en `SignOutFirstNotice.test.tsx`.
- **Marca "recordado en esta ejecución".** `clearPendingInvite` ya la quita (test en `pending-invite.test.ts`) y el `afterEach` de `src/test/setup.ts` llama a `clearPendingInvite()`, para que no pase de un test a otro.
