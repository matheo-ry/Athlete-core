# Nada se sale ni se corta a 375 px

- **Fecha:** 2026-12-21
- **Rama:** `test/sin-desbordamiento-375`

`e2e/narrow-screen.spec.ts` recorre a 375×812, en inglés y en español, las pantallas públicas y las de `a11y.spec.ts` (más la pestaña de logros del progreso).

Arreglado: el nombre del cliente en la lista del coach y el texto de las tarjetas para compartir se cortaban; ahora pasan de línea.

## Decisiones

- **D-375-1** · Falla: desplazamiento horizontal de la página, un texto o control que desborda su caja, o una elipsis que corta de verdad sin el texto entero en un `title`. Excepciones: lista `EXCEPTIONS` de `e2e/layout-helpers.ts`, hoy vacía.
- **D-375-2** · Con sesión, el idioma lo manda el perfil (D-058): el test cambia la respuesta del perfil en el navegador, sin tocar la base que comparten los demás tests.

## Deuda

- Solo se miran los datos del seed (nombres cortos) y la primera vista de cada pantalla: faltan diálogos, pestañas de la ficha del cliente y nombres muy largos.
