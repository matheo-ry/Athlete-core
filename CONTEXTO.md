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

- **Tecnología:** React + Vite + TypeScript, Tailwind, TanStack Query, Zod, i18next, Supabase (Postgres con RLS y funciones Edge), Capacitor para móvil.
- **Carpetas:** `src/core/` (cimientos, zona protegida), `src/modules/<función>/` (una carpeta por función), `src/app/` (rutas y carcasas de coach y cliente).
- **Seguridad:** toda tabla de negocio lleva `tenant_id` y RLS. Lo delicado (crear negocio, unirse con código, borrar) va por funciones de la base de datos; ocultar un botón no es seguridad.
- **Git:** una tarea = una rama = un Pull Request. Commits en Conventional Commits, en español.

## Dónde estamos

- **Fase 5 (planes y pagos): cerrada en lo que podían hacer los agentes.** Todo hecho, incluido el **5.17** (borrar negocios cancelados a los 90 días, a mano; #159, fusionado). Sin cobrar todavía (D-fase5-1): el cobro con el proveedor existe (5.15, 5.16) pero sin cuentas ni claves.
- **Fase 6 (crecimiento): hecho** lo que no tocaba pagos ni permisos: tarjetas de récords (6.1, 6.2), textos legales (6.3), guía de cobros del coach (6.4) y staging (6.12). **Fusionados y apagados el 2026-12-20:** 6.5 (#163), 6.6 (#164), 6.8 (#165), 6.9 (#168) y 6.7 (#166). **Bloqueados:** Modo Alumni 6.10, 6.11 y 6.15 (P6-2), 6.14 y 6.16 (cuenta del proveedor).
- **Siguiente tarea:** ninguna de agentes lista para lanzar. Todo espera al propietario: `docs/PANEL-PROPIETARIO.md` (lista completa) y `docs/ESTADO.md`.
- **Importante:** **no usar códigos de prueba con pilotos reales hasta encender el borrado de pruebas** en ese entorno (P6-4). El borrado nace apagado y el OK de P5-D9 solo cubre local y staging.

## Cómo es lo nuevo (Fases 5 y 6)

- **Decidido por delegación** (`docs/cambios/fase-5-decisiones-delegadas.md`): planes `free` 3, `starter` 15, `pro` 40, `studio` 100 y `max` 500 clientes; 19, 39, 79 y 199 € al mes (provisionales); solo EUR sin IVA; proveedor Stripe; se contrata solo en la web; negocio cancelado, 90 días. **El propietario lo revisa al final de la Fase 6.**
- **Estado del negocio:** todo cambio pasa por `private.apply_subscription_change`. Suspendido o cancelado: el dueño va a "Plan y facturación" y sus clientes ven "[Coach] tiene la cuenta en pausa". Precios solo en la web, nunca en el móvil (D-fase5-5).
- **Cobro (5.15, 5.16):** funciones Edge `billing-checkout`, `billing-webhook`, `billing-portal` y `billing-invoices`. El plan solo cambia con el aviso del proveedor. Flag `billing_checkout` apagado.
- **Pruebas gratuitas:** código de 7 a 10 días que no gasta plaza. El borrado automático de las caducadas (5.5) **nace apagado en cada base de datos** (D-5.5-1); sin él, `purge_at` es null.
- **Tarjetas de récords (6.1, 6.2):** imagen 1080×1920 dibujada en el dispositivo, con la marca del coach; en la pestaña de logros; nunca datos de salud (D-fase6-6, 7).
- **Pase, embajadores y cobros a clientes** (flags `friend_pass`, `coach_referrals`, `client_payments`, apagados): pase de 7 días de un cliente a un amigo; coach que invita a coach gana 20 % de 12 meses como saldo, nunca efectivo; cuotas de los clientes en la cuenta del coach (D-fase6-8 a 12).

## Qué existe ya

- **Fases 1 a 4:** cuentas y espacios, ejercicios y rutinas, entreno sin conexión con progreso y logros, y lo de los pilotos (dejar a un coach, borrar y exportar datos, Sentry, web en Cloudflare, AAB de Android, TestFlight, enlaces `athletecore://`, textos legales v2).
- **Base de datos local:** 41 migraciones en `supabase/migrations/`; 39 archivos pgTAP (`npm run db:test`); `supabase/seed.sql` con datos inventados (contraseña `password123`). Tests: `npm run check` y e2e (`npm run test:e2e`), también en el CI.
- **Staging:** `athlete-core-staging`, datos inventados, **en la migración 22 de 41** (P4-4 y P5-5). Se pone al día con una sola guía: `docs/cambios/staging-al-dia.md`. Se prueba con `npm run dev:staging`.

## Últimos cambios

El más nuevo arriba. El detalle está en `docs/ESTADO.md` y en `docs/cambios/`.

- 2026-12-20 — Fase 6 y 5.17 fusionados, todo apagado. PR críticos: 5.17 (#159), 6.5 (#163), 6.6 (#164), 6.8 (#165) y 6.9 (#168), y el 6.7 (#166), con el OK escrito del propietario del 2026-12-20. Ningún flag encendido, sin cuentas ni pagos reales, producción sin tocar. Ahora hay 41 migraciones y 39 archivos de tests de base de datos.
  - Fusionado también desde el lote de pulido: #197 a #210 (estructura de archivos largos: #197, #198, #202, #204, #208, #209, #210; error de carga solo sin datos: #199, #205, #206; tests: #200; Excel: #201; deuda de la base app: #203, #207).
  - El 5.17 no avisa por email a los 60 días (no hay proveedor de email): el borrado es a mano y el propietario avisa al coach antes (D-5.17-4).
- 2026-12-07 — Lote de pulido tras la Fase 6, fusionado el 7 de diciembre (hora de Madrid). Detalle en `docs/cambios/` (`pulido-*.md`, `tests-*.md`, `docs-resumen-pulido.md`):
  - Tests y estabilidad: #173, #176, #179, #187, #194, #195.
  - Fechas y zona horaria (el «hoy» del móvil): #181, #186.
  - Arreglos de producto: #170, #172, #175, #180, #182, #184, #185, #188, #193.
  - Textos, accesibilidad y aspecto: #174, #177, #189, #191, #192. Estructura de código: #190. Documentación: #171, #178, #183.
  - Deuda anotada: archivos de la app base protegidos (`core/`), algunas pantallas de rutina sin el aviso de error nuevo, tests de los botones de ejercicio, algún «hoy» dudoso, archivos muy largos y detalles de la exportación a Excel (en `docs/cambios/pulido-tests-pendientes.md`).
- 2026-12-07 — Fase 6: 6.1 (#154), 6.2 (#156, pulido #161), 6.3 (#150), 6.4 (#151) y 6.12 (#167). Los abiertos (6.5 a 6.9) se fusionaron el 2026-12-20.
- 2026-12-06 — Fase 5: 5.5 (#149, deuda #157), 5.12 (#153), 5.14 (#152, fixtures #160), 5.15 (#155, endurecimiento #162) y 5.16 (#158). 5.17 (#159) fusionado el 2026-12-20.

## A tener en cuenta ahora

- El proyecto vive en `C:\dev\athlete-core`, **fuera de OneDrive**. Se usa **TypeScript 6**, no 7 (D-022).
- `git push` y `npm run check` desde **PowerShell**: desde Git Bash, Vitest falla entero.
- Fusiona el chat de fusión con el CI en verde (D-148). Producción, nunca. Los PR apilados de la Fase 6 se actualizan desde `main` y reescriben las funciones que redefinen antes de fusionar (D-fase6-4).
- Supabase en plan gratuito (D-063): sin copias recuperables. Si staging no responde, está pausado: **Restore project**.
- Las ideas de `docs/referencia/ideas-de-negocio.md` **no son decisiones**: lo decidido está en D-132 a D-134 y `docs/cambios/ideas-gemini-decisiones.md`.

## Para saber más

| Necesito… | Archivo |
|---|---|
| Las reglas y normas de código | `AGENTS.md` |
| Saber dónde va cada cosa | `docs/ARQUITECTURA.md` |
| Hacer un cambio con Git | `docs/GUIA-GIT.md` |
| El estado detallado y las fases | `docs/ESTADO.md` |
| Lo que tiene que hacer el propietario | `docs/PANEL-PROPIETARIO.md` |
| El porqué de una decisión | `docs/DECISIONES.md` (hasta D-153) y `docs/cambios/` (desde D-153) |
| Una plantilla de prompt | `docs/PROMPTS.md` |
