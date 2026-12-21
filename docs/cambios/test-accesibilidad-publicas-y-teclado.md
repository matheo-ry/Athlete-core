# Accesibilidad: pantallas públicas, diálogos y teclado

Fecha: 2026-12-21 · Rama `test/accesibilidad-publicas-y-dialogos`

## Qué cambió

- **axe** (`e2e/axe-helpers.ts`, compartido con `a11y.spec.ts`), en móvil y escritorio:
  - Públicas: primera pantalla, entrar, entrar con código, registro, verificar el email, recuperar contraseña, unirse con código, los tres textos legales, borrar cuenta, «no encontrada», bienvenida, crear negocio y elegir espacio.
  - Diálogos: dar de baja, borrar para siempre, asignar rutina, retirar el permiso de salud, dejar al coach, borrar la cuenta, consentimiento de salud, cambiar de ejercicio y corregir un entreno. Se abren y no se confirma nada.
- **Teclado** (`e2e/a11y-keyboard.spec.ts`): en el entreno, Tab llega a todos los controles y el foco se ve; en «Asignar rutina» y «Corregir entreno», el foco no se sale, Escape cierra y vuelve al botón que abrió.

## Lo que salió y se arregló

axe: cero infracciones graves. Los fallos reales eran de teclado:

1. **Trampa de teclado en el entreno sin permiso de salud.** La nota abría la ventana al recibir el foco y, al cerrarla, el foco volvía al principio: con teclado no se podía llegar a «Terminar entreno». Ahora el campo es de solo lectura sin permiso y la ventana se pide al **tocarlo o teclear** (`useHealthFieldProps`); la ventana devuelve el foco al campo al cerrarse.
2. **«Asignar rutina» y «Corregir entreno» dejaban escapar el foco** fuera de la ventana y «Corregir entreno» no lo devolvía al cerrar. Ambas usan `useModalFocus` (nuevo en `core/ui`).
3. «Página no encontrada» no tenía encabezado: `EmptyState` acepta `titleAs="h1"`.

## Decisiones (decididas por Claude por delegación)

- **D-a11y-axe-3.** El teclado se prueba con un recorrido real de Tab en el navegador; de un campo de fecha solo se mira el foco al llegar (sus partes internas las pinta el navegador).
- **D-a11y-axe-4.** El permiso de salud (D-126) se pide al usar el campo, no al enfocarlo. Sigue sin poderse escribir nada sin permiso.
- `core/ui` (zona protegida) se toca para `useModalFocus` y `titleAs`: el arreglo es común a dos módulos.

## Tests

Vitest: `useModalFocus`, `useHealthFieldProps`; el de `FinishedScreen` cambia de «foco» a «tocar el campo». e2e: `a11y*.spec.ts`.

## Deuda

- Los diálogos en línea (`alertdialog`: dar de baja, borrar, retirar permiso, dejar al coach) no son ventanas y no cierran con Escape (salvo cambiar de ejercicio).
- La ventana del consentimiento conserva su propio manejo del foco en vez de `useModalFocus`.
- Sin probar: el lector de pantalla.
