# Pulido — accesibilidad de enlaces y del seguimiento semanal

- **Fecha:** 2026-12-07
- **PR:** rama `fix/a11y-enlaces`
- **Encargo:** lote extra, bloque a11y (items 11, 13 y 14 de la auditoría; los 9 y 10 ya los resolvió el PR 177).

## Qué cambió

- **Item 11:** los enlaces legales de «Cuenta» miden ahora 44 px (`inline-flex min-h-11 items-center`) y llevan `focus-ring`.
- **Item 13:** `focus-ring` (y `rounded-md`) en los enlaces de texto de `JoinPage`, `LegalPage`, `DeleteAccountPage`, `ExerciseForm` (ver vídeo), `SignupPage` y `CreateBusinessPage`.
- **Item 14:** cada día del seguimiento semanal de `StreakCard` lleva `role="img"` para que su `aria-label` («M: Day completed») se anuncie; antes el `aria-label` estaba en un `div` sin rol y los lectores lo ignoran.
- Test guardián `src/app/link-a11y.test.ts`: falla si un enlace subrayado de color de tema no lleva `focus-ring`. Test de `StreakCard`: siete imágenes con nombre.

## Decisiones

### D-pulido-a11y-1 · Clases locales, no una compartida en `core/ui`
- **Decisión:** se repite la cadena en cada sitio y el test guardián evita que se olvide.
- **Por qué:** `core/ui` es zona protegida y la tarea no lo pedía; la auditoría sugería una clase única como mejora opcional.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Una clase compartida de enlace en `core/ui` evitaría repetir la cadena (PR que lo pida expresamente).
- El test guardián solo detecta clases subrayadas dentro de un `<Link>`, un `<a>` o una constante `…linkClass`; otras formas de montar un enlace no se comprueban.
