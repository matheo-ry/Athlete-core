# Cola de subida: dejar a un coach

- **Fecha:** 2026-12-07 · **Rama:** `fix/cola-subida`

## Qué cambió

- `UploadQueue.removeTenant(userId, tenantId)` (`src/core/native/upload-queue.ts`): quita de la cola todo lo de un negocio (pendiente o rechazado) y avisa a quien escucha. No toca lo de otros negocios ni de otros usuarios.
- `LeaveCoachList`: al dejar al coach con éxito, llama a `removeTenant` antes de ir a `/`. Antes los entrenos de ese negocio quedaban en la cola: se reintentaban, el servidor los rechazaba (`no_access`) y el cliente veía un aviso de «ya no tienes acceso» de un coach que él mismo había dejado.
- Tests: `upload-queue.test.ts` (solo quita ese negocio) y `LeaveCoachList.test.tsx` (la cola conserva lo de otro negocio).

## Decisiones

- D-cola-subida-1: la limpieza va en `LeaveCoachList` (capa `app`, que ya conoce usuario y cola) y no en `useLeaveCoach`: `core/tenancy` no importa de `core/native` y no se crea esa dependencia. `useLeaveCoach` no cambia.
- D-cola-subida-2: si falla la limpieza, igualmente se sale del espacio (`finally`): dejar al coach ya ocurrió en la base de datos.

## Para el siguiente

- El aviso previo («si te vas, se perderán») ya existía (D-118); ahora es verdad que se pierden.

## Arreglo añadido: test que dependía del día

`MotivationUI.test` (AC2 de `StreakCard`) usaba entrenos fijos del 23 al 26 de nov. con el reloj real: desde el 7 de dic. la racha caía a 0 y el test fallaba siempre (en `main` también). Ahora fija solo `Date` en esa semana (`vi.useFakeTimers({ toFake: ['Date'] })`, restaurado en `finally`). Va en este PR porque rompe `npm run check` de cualquier rama.

## Deuda

- Otros tests con fechas fijas y reloj real pueden caducar igual; no se ha buscado más allá de este.
