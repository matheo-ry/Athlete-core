# Auditoría de flujos: limpieza local al salir (puntos 3 y 4)

- **Fecha:** 2026-12-21
- **Rama:** `fix/limpieza-local-al-salir`

## Qué cambió

- **(3) Archivos exportados.** `shareOrDownloadFile` (app nativa) escribe en `Directory.Cache/exports/`, y en un `finally` borra el archivo después de `Share.share` (compartido, cancelado o fallido). Nuevo `clearSharedExports()` vacía esa carpeta; se llama al cerrar sesión (`SignOutButton`) y al borrar la cuenta (`forgetDeletedAccount`), por si la app se cerró mientras se compartía. El JSON de "Descargar mis datos" lleva datos de salud y el Excel el nombre del cliente: ya no se quedan para siempre.
- **(4) Avisos locales.** Nuevo `cancelAllLocalNotifications()` (`core/native`): cancela todos los pendientes (recordatorio de 6 h, descanso). Se llama en los mismos dos sitios: el aviso de otra persona no suena en un móvil que ya no es suyo.

Tests: `share.test.ts` (ruta `exports/`, borrado en los tres desenlaces, vaciado), `local-notifications.test.ts`, registro de errores sin texto, `SignOutButton.test.tsx` y `account-device.test.ts`. Los 7 mutantes (quitar cada llamada o cambiar la ruta) hacen fallar su test.

## Deuda

- Un nombre de archivo con `/` crearía subcarpetas dentro de `exports/`; hoy los nombres salen de código propio, sin barras.
