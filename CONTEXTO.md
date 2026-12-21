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
- **Fase 7 (copiloto del coach sin IA): hecha el 2026-12-21.** Pestaña «Resumen» en la ficha (cumplimiento, último entreno, racha, récords, peso con consentimiento y notas), radar con avisos «cumple poco» y «entrena más espaciado», y la racha con el objetivo semanal de la rutina (#217 a #224). Flag `insights` **encendido** para todos. Sin IA ni tablas nuevas.
- **Auditoría de flujos antiguos: hecha y fusionada el 2026-12-21** (#226 a #271): pérdidas de entrenos, cuenta y salud, clientes y ajustes (detalle abajo y en `docs/cambios/`). No cambia ninguna fase.
- **Siguiente tarea:** ninguna de agentes lista para lanzar. Todo espera al propietario: `docs/PANEL-PROPIETARIO.md` (lista completa) y `docs/ESTADO.md`.
- **Fase 8:** no hay PR de agentes. Qué viene lo decide el propietario entre las opciones de `docs/cambios/fase-7-opciones.md` (cobros del coach, Alumni, saldo en la factura, nutrición, directorio, vídeos 3D o solo pilotos); casi todas esperan a cuentas, abogado y tiendas.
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
- **Base de datos local:** 52 migraciones en `supabase/migrations/`; 52 archivos pgTAP (`npm run db:test`); `supabase/seed.sql` con datos inventados (contraseña `password123`). Tests: `npm run check` y e2e (`npm run test:e2e`), también en el CI.
- **Staging:** `athlete-core-staging`, datos inventados, **en la migración 22 de 52** (P4-4 y P5-5). Se pone al día con una sola guía: `docs/cambios/staging-al-dia.md`. Se prueba con `npm run dev:staging`.

## Últimos cambios

El más nuevo arriba. El detalle está en `docs/ESTADO.md` y en `docs/cambios/`.

- 2026-12-21 — Auditoría de flujos antiguos (#226 a #271, 2026-12-21), sin pagos ni cuentas reales y con todo lo de seguridad solo endurecido: **entrenos** (#230 calentamientos renumerados con id nuevo, #231 `sync_workout` sin perder series, entrenos en pausa ni días faltados falsos, #234 `discard_workout` en pausa, #232 y #237 y #242 la cola de subidas: aparta lo dañado, entiende `paused`, no se reescribe sobre una lectura fallida y descartar encola antes de borrar, #233 «hoy» se recalcula, #235 no empezar sin saber cómo se mide cada ejercicio, #244 caché dañada); **cuenta y salud** (#236 borrar la cuenta exige cancelar la suscripción viva y el coach deja de ver la salud de quien se va sin borrar nada, #241 «Retirar permiso de salud», #243 el cliente dado de baja lee su propia fila de consentimiento); **clientes y ajustes** (#238 reactivar a quien está en prueba no gasta plaza y los ajustes se mezclan en SQL, #240 lista de miembros por páginas desde el servidor, #239 biblioteca paginada, errores con texto y ajustes con estados); **Resumen y radar** (#226, #227 purga y cuotas, #228 radar sin tope, #229 cuatro arreglos del Resumen); **sesión y arranque** (#246 al salir se borran los exportados y se cancelan los avisos locales, #247 cambiar de cuenta limpia lo del anterior y una invitación vieja no une sola, #249 recargar `/verify` sigue y la marca se limpia en tests); **rendimiento y deuda** (#248 un solo `fetchAllPages` en `core/lib` y los set-ups con el acceso en pausa se conservan, con la migración 52 `client_access_state`; #250 el Excel y las animaciones de `motion` se bajan al usarse: −13 % de JS al arrancar, `docs/cambios/perf-js-inicial.md`); **textos y accesibilidad** (#252 test inestable de Ajustes, #253 y #256 axe en pantallas privadas, públicas y diálogos y prueba de teclado —arreglada una trampa de teclado sin permiso de salud—, #254 quien cierra la app al confirmar el email se une solo con el mismo email, #255 textos es/en revisados con guía de estilo, #257 singular y plural, #258 las confirmaciones en línea se cierran con Escape, #259 nada se sale ni se corta a 375 px en es y en, #261 e2e de cambios sin guardar y de cerrar sesión con subidas pendientes, #262 sin jerga interna en los textos, #263 los nombres larguísimos ya no ensanchan la pantalla, #264 y #265 barridos automáticos de aislamiento entre negocios, sin sesión y de logos, sin fugas, #266 la marca del coach nunca rompe el contraste; **por revisar a la vista** porque cambia un poco la marca por defecto, D-marca-2, #268 la guía de staging es un único procedimiento, #269 a #271 barridos de aislamiento entre clientes de un negocio y con cliente de baja o en pausa, pago atrasado y negocio cancelado, sin fugas; se corrigió en los barridos un `update` que no habría visto una política demasiado abierta). Hay 52 migraciones y 52 archivos de tests de base de datos.
- 2026-12-21 — Fase 7 fusionada: #217 (diseño), #219 (7.1), #218 (7.2), #220 (7.3), #222 (7.4), #224 (7.5), #221 (7.6) y #223. Flag `insights` encendido. También #212 a #216: membership, dobles de test, 5.15c (endurecimiento del cobro, migración nueva) y ARQUITECTURA §8. Entonces había 45 migraciones y 42 archivos de tests de base de datos.
- 2026-12-20 — Fase 6 y 5.17 fusionados, todo apagado (#159, #163 a #166, #168, con el OK escrito del propietario) y lote de pulido #197 a #210. Sin cuentas ni pagos reales.
- Antes: lotes de pulido, Fases 5 y 6 (detalle en el registro de `docs/ESTADO.md` y en `docs/cambios/`).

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
