# CONTEXTO — léelo al empezar cada chat

> Resumen de una página para que cualquier chat nuevo (Claude o Gemini) sepa en qué punto está el proyecto sin depender de conversaciones anteriores.
> Los PR normales NO lo tocan (D-153): lo actualiza un solo PR de Claude al cerrar cada lote, resumiendo `docs/cambios/`. Máximo unas 80 líneas. El detalle completo está en `docs/`.

## La app

- **ATHLETE CORE**: app para **coaches de gimnasio (foco en fuerza)** y sus clientes.
- **Una sola app** para web, iOS y Android (los entrenos se registran **solo en la app del móvil**; la web sirve para todo lo demás, D-116), con dos perfiles:
  - **Coach**: crea rutinas, asigna, sigue a sus clientes y personaliza su marca.
  - **Cliente**: entra con el código de su coach, ve la marca de su coach y registra sus entrenos.
- Cada coach es un **tenant**: sus datos están aislados de los demás en la propia base de datos.
- Idiomas: inglés y español. Mercados: España para validar; EE. UU., Reino Unido, Canadá, Australia y Europa para vender.

## Cómo está montada

- **Tecnología:** React + Vite + TypeScript, Tailwind, TanStack Query, Zod, i18next, Supabase (Postgres con RLS), Capacitor para móvil.
- **Carpetas:** `src/core/` (cimientos, zona protegida), `src/modules/<función>/` (una carpeta por función), `src/app/` (rutas y carcasas de coach y cliente).
- **Seguridad:** toda tabla de negocio lleva `tenant_id` y RLS. Lo delicado (crear negocio, unirse con código, borrar) va por funciones de la base de datos; ocultar un botón no es seguridad.
- **Git:** una tarea = una rama = un Pull Request. Commits en Conventional Commits, en español.

## Dónde estamos

- **Fase actual:** 5 — Planes y pagos. Hecho todo lo que no esperaba al propietario: 5.1 a 5.4 y 5.6 a 5.11 (#137 a #146). **No hechos:** 5.5 (borrado automático de pruebas, sin el OK de P5-D9 y P5-D10) y 5.12 (staging, sin el OK de P5-D9). **Bloqueados:** 5.14 a 5.17 (P5-x). Las Fases 1 a 4 están cerradas en lo que podían hacer los agentes; el remate de iOS del 4.7 entró en #134.
- **Siguiente tarea:** ninguna de agentes lista para lanzar. Espera al propietario: P5-D9 y P5-D10 (desbloquean el 5.5; el 5.12 solo necesita P5-D9), P5-1 a P5-4 y P5-D1 a P5-D5 (5.14 y 5.15). Con el OK, el 5.5 es lo primero.
- **Del propietario, lo primero:** **staging** (P4-4 y P5-5: migraciones 23 a 31; los agentes no pueden enlazar la CLI), P4-9 (identificador), las cuentas de Google Play y Apple (P4-5, P4-6) y las decisiones P5-D de `docs/cambios/fase-5-diseno.md`.

## Cómo es la Fase 5 (D-fase5-1 a 17)

- **Sin cobrar todavía** (D-fase5-1): ni cuentas, ni claves, ni pagos reales. Precios del seed inventados, en céntimos (`plan_prices`, P5-D11 aprobado).
- **Suscripción y estado del negocio:** todo cambio pasa por `private.apply_subscription_change`. Con el negocio suspendido o cancelado, el dueño va a "Plan y facturación" y sus clientes y staff ven "[Coach] tiene la cuenta en pausa" (D-fase5-9).
- **"Plan y facturación"** (`/coach/billing`, solo el dueño): plan y plazas; los precios solo en la web, nunca en la app del móvil (D-fase5-5). "Cambiar de plan" desactivado hasta el 5.15 (flag `billing_checkout`).
- **Pruebas gratuitas:** código de prueba de 7 a 10 días que no gasta plazas; el cliente en prueba ve un aviso y, al acabar, la pantalla de cierre con su resumen y proyecciones (siempre "estimación").
- **Sin el 5.5, una prueba caducada no se borra nunca** y `purge_at` es null: no se promete ninguna fecha. **No usar códigos de prueba con pilotos reales hasta que exista el 5.5.**
- **Documentos:** textos legales v3 para el abogado (`docs/referencia/legal-v3/`, P5-4) y guía de pagos en modo de prueba (`docs/referencia/guia-pagos.md`, P5-3).

## Qué existe ya

- **Cuentas y espacios (Fase 1):** registro con código de 6 dígitos, contraseña o código, recuperar contraseña, dar de baja y reactivar clientes, varios espacios, marca del coach y unirse con código.
- **Ejercicios y rutinas (Fase 2):** 120 ejercicios, editor de rutinas con bloques, superseries, sustituir y copiar; asignar a clientes.
- **Entreno (Fase 3):** solo en el móvil y sin conexión; notas, calentamiento, historial, cronómetro, día saltado, progreso, récords, logros y Excel. Todo se guarda en el móvil y se sube solo (D-118).
- **Pilotos (Fase 4):** dejar a un coach, borrar datos y la cuenta, descargar datos; Sentry, web en Cloudflare Pages, AAB de Android, TestFlight, enlaces `athletecore://` en Android e iOS y textos legales v2.
- **Base de datos local:** migraciones en `supabase/migrations/` (31); tests pgTAP (`npm run db:test`); 2 coaches y 6 clientes inventados (`supabase/seed.sql`, contraseña `password123`). Tests: `npm run check` y e2e (`npm run test:e2e`), también en el CI.
- **Staging:** proyecto `athlete-core-staging` con datos inventados, **sin las migraciones 23 a 31**. Emails por Resend. Se prueba con `npm run dev:staging`.

## Últimos cambios

El más nuevo arriba. El detalle está en `docs/ESTADO.md` y en `docs/cambios/`.

- 2026-11-30 — Fase 5: 5.1 (#137), 5.2 (#139), 5.3 (#138), 5.4 (#142), 5.6 (#140), 5.7 (#144), 5.8 (#145), 5.9 (#146), 5.10 (#141) y 5.11 (#143). Remate de iOS del 4.7 (#134) y test de fechas (#135).
- 2026-11-30 — Resumen de la Fase 4 (#129) y arreglos de su revisión (#130, #131, #132). Diseño de la Fase 5 (#127).

## A tener en cuenta ahora

- El proyecto vive en `C:\dev\athlete-core`, **fuera de OneDrive**. Se usa **TypeScript 6**, no 7 (D-022).
- `git push` y `npm run check` desde **PowerShell**: desde Git Bash, Vitest falla entero ("failed to find the runner").
- Fusiona el chat de fusión con el CI en verde (D-148). Producción, nunca. `main` no está protegida en GitHub (GUIA-GIT §12).
- Supabase en plan gratuito (D-063): sin copias de seguridad recuperables. Si staging no responde, está pausado: **Restore project** en el panel.
- El identificador de la app (`app.athletecore.mobile`) es provisional: lo fija P4-9 antes de la primera subida a Google Play.
- Las ideas de `docs/referencia/ideas-de-negocio.md` **no son decisiones**: lo decidido está en D-132 a D-134 y en `docs/cambios/ideas-gemini-decisiones.md`.

## Para saber más

| Necesito… | Archivo |
|---|---|
| Las reglas y normas de código | `AGENTS.md` |
| Saber dónde va cada cosa | `docs/ARQUITECTURA.md` |
| Hacer un cambio con Git | `docs/GUIA-GIT.md` |
| El estado detallado y las fases | `docs/ESTADO.md` |
| El porqué de una decisión | `docs/DECISIONES.md` (hasta D-153) y `docs/cambios/` (desde D-153) |
| Una plantilla de prompt | `docs/PROMPTS.md` |
