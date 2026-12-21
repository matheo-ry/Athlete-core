# Invitación pendiente: alta automática para el mismo email

- **Fecha:** 2026-12-21
- **Rama:** `feat/invitacion-por-email`

Cierra la deuda de `D-cambio-cuenta-1`: quien cerraba la app a mitad de confirmar el email veía "Unirme" en vez de entrar solo.

- El código pendiente guarda ahora, si se conoce, el email de quien lo está usando (`bindPendingInviteEmail`): al registrarse, al confirmar una cuenta pendiente desde "Entrar", al entrar con contraseña y al pedir el código de acceso. Solo se apunta a un código recordado **en esa misma ejecución**: uno viejo no se le atribuye a nadie.
- `JoinCodeView` une solo si el código se recordó en esta ejecución **o** si el email guardado es el de la sesión (sin distinguir mayúsculas). Con otro email o sin email, botón "Unirme".
- **Privacidad:** no entra ningún dato nuevo en el dispositivo (el email ya estaba en el registro pendiente). Se borra con el código: al usarlo, al cerrar sesión o borrar la cuenta y al caducar (7 días; antes el código caducado se ignoraba pero seguía guardado, ahora se quita al leerlo).

Tests en `JoinAfterSignup.test.tsx` y `pending-invite.test.ts`, con mutantes verificados.

## Decisiones

### D-invitacion-email-1 · Email junto al código, no `userId`
- Al guardar el código aún no hay cuenta; el email es lo único que se sabe antes de confirmar.
