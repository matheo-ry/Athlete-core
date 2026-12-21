# E2E de cambios sin guardar y de cerrar sesión con subidas pendientes

- **Fecha:** 2026-12-21
- **Rama:** `test/sin-guardar-y-salir-con-cola`

`e2e/unsaved-and-signout.spec.ts` cubre el aviso al salir del editor de rutinas (Escape, "Stay", "Leave") y el de cerrar sesión con la cola sin subir ("Cancel" no borra nada).

El aviso de cerrar sesión no decía cuántos había: ahora sí, con singular y plural (`app.shell.pendingUploads_one`/`_other`).

## Decisiones

- **D-pendientes-1** · El aviso habla de "cambios" y no de "entrenos": en la cola también van los ajustes de máquina.

## Lo que debe saber el siguiente

- En un e2e se puede sembrar la cola en `localStorage` (`athlete-core.user.<id>.upload-queue`); con `pausedUntil` en el futuro no se intenta subir.
