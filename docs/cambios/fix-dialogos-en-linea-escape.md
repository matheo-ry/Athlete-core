# Confirmaciones en línea: Escape y foco

Fecha: 2026-12-21 · Rama `fix/dialogos-en-linea-escape`

## Qué cambió

- **Escape** cierra las confirmaciones en línea (dejar al coach, retirar el permiso de salud, el permiso de un coach anterior, borrar la cuenta, cerrar sesión con subidas pendientes, dar de baja, borrar para siempre y «cambios sin guardar» del editor) y el **foco vuelve** al botón que las abrió. Cambiar de ejercicio ya lo hacía. Mientras la acción está en marcha, Escape no hace nada.
- Nuevo `core/ui/inline-dialog.ts`: `closeOnEscape` y `useInlineDialogFocus`. No retienen el Tab: no son ventanas. Donde no había foco al abrir, ahora va a «Cancelar».
- «Dar de baja» gana `role="alertdialog"`, como las demás.
- `useHealthFieldProps`: Enter también pide el permiso.
- `useModalFocus`: no cuenta los controles que no se ven (`display: none` o `visibility: hidden`, propio o heredado).
- `Button` acepta `ref`.

## Decisiones (decididas por Claude por delegación)

- **D-a11y-axe-5.** Las confirmaciones en línea no se convierten en ventanas modales: solo ganan Escape y el retorno del foco.
- «Oculto» se calcula con los estilos y no con `getClientRects`, que en los tests (jsdom) siempre viene vacío.

## Tests

Vitest: `inline-dialog`, `useModalFocus` (controles ocultos), `useHealthFieldProps`. e2e: dos casos nuevos en `a11y-keyboard.spec.ts`.

## Deuda

- Sin e2e para «cambios sin guardar» ni para el aviso de cerrar sesión con subidas pendientes.
