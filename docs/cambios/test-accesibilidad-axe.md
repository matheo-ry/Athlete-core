# Accesibilidad automática con axe

Fecha: 2026-12-21 · Rama `test/accesibilidad-axe`

## Qué cambió

- **`e2e/a11y.spec.ts`:** axe (reglas `wcag2a` y `wcag2aa`) en las pantallas del coach (inicio, clientes, ficha con Resumen, rutinas, editor, ejercicios, ajustes, plan y facturación) y del cliente (inicio, rutina, progreso, perfil y ajustes, y el entreno: antes de empezar, en curso y un ejercicio), en 375×812 y 1280×800, con los datos del seed. Falla con cualquier infracción «serious» o «critical». Para el entreno crea un cliente propio en Norte y lo da de baja al terminar. Un test aparte comprueba que axe detecta un botón sin nombre y un texto sin contraste (para que «sin infracciones» signifique algo).
- **Devdependency nueva:** `@axe-core/playwright` 4.14 (solo tests; no entra en la app).

## Resultado

**Cero infracciones** (de cualquier gravedad) en todas las pantallas, en los dos anchos, con la marca por defecto (modo oscuro). Se probó además, a mano y sin dejarlo en el test, con los dos negocios del seed en modo claro: también cero. Por eso no hay arreglos en la app y `EXCEPTIONS` está vacía.

## Decisiones

- **D-a11y-axe-1** (decidida por ARQUITECTO por delegación, AGENTS regla 10): se añade `@axe-core/playwright` como devDependency.
- **D-a11y-axe-2** (Claude): el test emula «reducir movimiento», para que axe no mida el contraste a media animación.

## Deuda

- No se miran las pantallas públicas (entrar, registro, unirse, legales), los diálogos (consentimiento de salud, confirmaciones) ni el modo claro de forma fija.
- axe solo encuentra una parte de los fallos de accesibilidad: el teclado, el foco y el lector de pantalla siguen sin probarse.
