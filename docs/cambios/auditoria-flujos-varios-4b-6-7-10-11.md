# Auditoría de flujos: arreglos varios (4b, 6, 7, 10, 11)

- **Fecha:** 2026-12-21
- **Rama:** `fix/auditoria-varios`

## Qué cambió

- **(4b) Biblioteca de ejercicios cortada en 1.000 filas.** `fetchExercises` lee por páginas (`range`, con orden estable por `archived_at` e `id`); con archivados el negocio puede pasar de 1.000. (No se reutiliza `fetchAllPages` de `programs`: `exercises` no puede importar de `programs`.)
- **(6) Errores con texto.** `memberActionFailure` mapea `tenant_inactive` (nuevo en `MemberActionResult`); `ClientStatusActions` enseña `not_allowed`, `not_found` y `tenant_inactive` con su texto en en/es en vez de "error inesperado".
- **(7) Ajustes de entrenamiento con estados.** Nuevo `useTenantSettingsState` (`isPending`/`isError`/`retry`; `useTenantSettings` lo envuelve y sigue dando el valor por defecto a quien lo use así). `TrainingSection` enseña `Spinner` y `ErrorState` con reintento en vez de RIR/logros por defecto, que el coach podía guardar encima sin saberlo.
- **(10) `isExerciseInUse` mira también los entrenos**: `workout_exercises` (`exercise_id` y `replaces_exercise_id`), como el trigger.
- **(11) `updateProfile`**: si `profiles` se guardó pero `auth.updateUser` (metadatos del idioma de los emails) falla, devuelve éxito y registra un `warn` con el código; no se le muestra un error falso.

Tests nuevos para cada uno, con mutantes verificados. No se tocó `tenancy-members.ts`, `saveSettings`, `reactivate` ni `DeleteAccountSection` (carril A).

## Decisiones

### D-aud-varios-1 · (11) éxito en vez de reintentar los metadatos
- Solo afectan al idioma/nombre de los emails; reintentarlos al arrancar añadiría estado persistente para casi nada.

### D-aud-varios-2 · (7) hook nuevo en lugar de cambiar `useTenantSettings`
- Otros módulos (progreso, rutinas) lo usan como valor simple y no deben recibir cambios de forma.

## Deuda

- El resto de pantallas que usan `useTenantSettings` siguen mostrando los valores por defecto mientras cargan.
