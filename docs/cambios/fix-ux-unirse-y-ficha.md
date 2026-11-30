# fix — UX: unirse con código, ficha del cliente e inicios

- **Fecha:** 2026-11-30
- **PR:** (rama `fix/ux-unirse-y-ficha`)

## Qué cambió

Arreglos de la auditoría de UX, cada uno con un test que falla sin el arreglo:

- **Unirse con código** (`JoinCodeView.tsx`): si `joinWithCode` lanza una excepción (sin respuesta de D-054), se registra con el logger y se muestra "Algo ha fallado". Si la vista previa del código falla, ya no se queda el spinner para siempre: sale el mismo mensaje y el formulario para escribir otro código.
- **"Volver" en `/join`** (`JoinPage.tsx`): zona táctil de 44 px (`min-h-11 inline-flex items-center`).
- **Inicio del cliente** (`ClientHomePage.tsx`): sin ninguna tarjeta (por ejemplo, con los módulos apagados por flag), muestra `EmptyState` en vez de una pantalla en blanco.
- **Ficha del cliente** (`ClientProfileTabs.tsx`): la pestaña elegida va en `?tab=`. Al recargar o volver atrás, sigue en la misma.
- **Inicio del coach** (`CoachAlertsCard`, `CoachActivityCard`): con un error ya no desaparecen; muestran una línea "No se pudieron cargar…" con "Reintentar", que vuelve a pedir solo lo que falló.
- **i18n**: borradas las claves sin uso `app.coachHome.businessLabel`, `app.clientHome.coachLabel`, `programs.client.doneOnWeekdayShort` y `progress.chart.selectedSession` (en y es). Nuevas: `app.clientHome.emptyTitle`, `app.clientHome.emptyDescription`, `programs.home.alertsLoadError`, `workouts.home.activityLoadError`.

## Decisiones

### D-fix-ux-unirse-y-ficha-1 · Fallo sin respuesta al unirse = estado `unknown`
- **Decisión:** `join-messages.ts` añade el caso `unknown` (una excepción, no un caso de D-054), con el mismo texto que `error` (`core.errors.unexpected`). Se usa tanto si falla la vista previa como si falla el alta.
- **Por qué:** el usuario no puede hacer nada distinto entre ambos; basta con decir que lo intente de nuevo. El detalle va al logger (solo el mensaje del error, sin datos personales).

### D-fix-ux-unirse-y-ficha-2 · `?tab=` conserva los demás parámetros y no llena el historial
- **Decisión:** al cambiar de pestaña se hace `setSearchParams(..., { replace: true })` partiendo de los parámetros actuales. Un `?tab=` que no existe cae en la primera pestaña.
- **Por qué:** la tarjeta de actividad enlaza a la ficha con `?workout=`, que no debe perderse. Con `replace`, "atrás" sale de la ficha en vez de recorrer las pestañas.

### D-fix-ux-unirse-y-ficha-3 · El error de las tarjetas del inicio es una línea, no `ErrorState`
- **Decisión:** una `Card` con `role="alert"`, una línea traducida y el botón "Reintentar" (`core.ui.retry`), escrita en cada tarjeta.
- **Por qué:** `ErrorState` ocupa media pantalla y el inicio tiene varias tarjetas. No se ha creado un componente en `core/ui` (zona protegida) para dos usos.

## Lo que debe saber el siguiente

- El test de `ClientProfileTabs` usa pestañas inventadas con textos de `core` (`core.language.en/es`): un test de `clients/coach` no puede importar los manifests de otros módulos (fronteras de ARQUITECTURA §6).
- Tras fusionar `main` hace falta `npm ci`: el 4.1 añadió `@sentry/react`.

## Deuda

- El error de las tarjetas del inicio está escrito dos veces (alertas y actividad). Si aparece una tercera, conviene un componente compartido en `core/ui`.
