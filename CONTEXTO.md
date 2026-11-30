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

- **Fase actual:** 5 — Planes y pagos, **diseñada** (`docs/PROMPTS.md` §9 y `docs/cambios/fase-5-diseno.md`, D-fase5-1 a 17), sin empezar. Las Fases 1 a 3 están terminadas.
- **Fase 4 — Pilotos:** fusionados 4.1 Sentry (#120), 4.2 web (#114), 4.3a y 4.3b funciones de dejar, borrar y exportar (#113, #116), 4.4a y 4.4b sus pantallas (#118, #119), 4.5a iOS (#121), 4.5b TestFlight (#124), 4.6 Google Play (#117), 4.7 enlaces `athletecore://` (#126), 4.8 textos legales v2 (#122), 4.9 tiendas y pilotos (#115) y 4.10 staging (#128, solo documentado). Bloqueados: 4.12 y 4.13. Falta lo del propietario (P4-1 a P4-13).
- **Siguiente tarea:** Fase 5. **Carril B** (5.3 → 5.6 → 5.10 → 5.11) y **carril A** (5.1 → 5.2 → 5.4 → …; el 4.10 ya está fusionado), en serie dentro de cada uno (§9, D-fase5-2). 5.1, 5.5 y 5.12 esperan un OK escrito del propietario. Además, un PR pequeño para el bloque de iOS del 4.7 (D-4.7-1: el #121 entró antes que el #126).
- **Del propietario, lo primero:** **P4-4** (aplicar en staging las migraciones 23 a 27 (las cuatro de `docs/cambios/4.10-staging-fase-4.md` y `20261130100000_fix_delete_account.sql` de #132)), P4-9 (identificador) y las cuentas de Google Play y Apple (P4-5, P4-6).

## Cómo es la Fase 4 (D-fase4-1 a 20)

- **Tus datos:** el cliente deja a un coach desde "Mis espacios"; el dueño borra para siempre a un cliente dado de baja (escribiendo BORRAR); cualquiera descarga sus datos (JSON) y borra su cuenta con su contraseña. Un dueño con clientes activos no puede borrarla.
- **Publicar:** web en Cloudflare Pages (P4-2), AAB firmado para Google Play (P4-5), iOS compilado en la nube y TestFlight (P4-6). Errores a Sentry en la UE (P4-1).
- **Enlaces:** `athletecore://join?code=XXXX` abre la app de Android; falta registrarlo en iOS (D-4.7-1).
- **Legal:** textos v2 para el abogado (P4-7) y página pública `/legal/delete-account`. La versión de términos aceptada no cambia hasta su revisión.

## Qué existe ya

- **Cuentas y espacios (Fase 1, hecha):** registro con código de 6 dígitos, contraseña o código, recuperar contraseña, dar de baja y reactivar clientes, varios espacios, marca del coach y unirse con código.
- **Ejercicios y rutinas (Fase 2, hecha):** 120 ejercicios, editor de rutinas con bloques, superseries, sustituir y copiar; asignar a clientes.
- **Entreno (Fase 3, hecha):** entrenar solo en la app del móvil, sin conexión; notas, set-up, nota final y calentamiento; historial y corregir 7 días; cronómetro; día saltado; progreso, récords, gráficas, logros y Excel. Todo se guarda en el móvil y se sube solo (D-118).
- **Entrenos y salud en la base de datos:** `workouts`, `workout_exercises`, `workout_sets`, `sync_workout`, `discard_workout`, `body_weights`, `body_measurements`, `health_consents`, `program_missed_days` y `client_exercise_setups`.
- **Base de datos local:** migraciones en `supabase/migrations/`; tests pgTAP (`npm run db:test`); 2 coaches y 6 clientes inventados (`supabase/seed.sql`, contraseña `password123`). Tests: `npm run check` y e2e (`npm run test:e2e`), también en el CI.
- **Staging:** proyecto `athlete-core-staging` con los mismos datos inventados. Emails por Resend. Se prueba con `npm run dev:staging`.

## Qué falta (lo próximo)

- Fase 5: precios, suscripción, estado del negocio, "Plan y facturación" y pruebas gratuitas, sin cobrar todavía (D-fase5-1). Cobrar espera a P5-3.
- Las tareas del propietario de la Fase 4 y 3–5 coaches piloto (P4-12). Nutrición e IA, después (D-ideas-1).

## Últimos cambios

El más nuevo arriba. El detalle está en `docs/ESTADO.md` y en `docs/cambios/`.

- 2026-11-30 — Arreglos de la revisión de la Fase 4: seguridad al borrar la cuenta y del consentimiento de salud, con la migración 27 (#132); errores visibles y zonas táctiles en unirse, la ficha, el inicio y el entreno (#130, #131).
- 2026-11-30 — Diseño de la Fase 5 (#127). Fase 4: 4.1 (#120), 4.4b (#119), 4.5a (#121), 4.5b (#124), 4.7 (#126), 4.8 (#122) y 4.10 (#128) fusionados; CI más barato (#123).
- 2026-11-29 — Fase 4: 4.2 (#114), 4.3a (#113), 4.3b (#116), 4.4a (#118), 4.6 (#117) y 4.9 (#115) fusionados.
- 2026-11-25 — PR 3.19 (#111): calentamiento. PR 3.10b (#110): nota final del entreno.

## A tener en cuenta ahora

- El proyecto vive en `C:\dev\athlete-core`, **fuera de OneDrive**. Se usa **TypeScript 6**, no 7 (D-022).
- `main` no está protegida en GitHub: hace falta GitHub Pro (GUIA-GIT §12).
- Fusiona el chat de fusión con el CI en verde (D-148); los PR críticos de la Fase 4 (4.3a, 4.3b, 4.4a, 4.4b y 4.10) llevan el OK de D-fase4-1 en su prompt (D-fase4-20). Producción, nunca.
- Supabase en plan gratuito (D-063): sin copias de seguridad recuperables. Resend gratuito: 100 emails al día (P4-11).
- **Si staging deja de responder**, Supabase lo ha pausado por inactividad. Se reanuda en el panel con **Restore project** (`supabase/README.md`, paso 6).
- El identificador de la app (`app.athletecore.mobile`) es provisional: lo fija P4-9 antes de la primera subida a Google Play (después no se puede cambiar).
- Staging no tiene las migraciones 23 a 27 (P4-4): hasta entonces, dejar, borrar y exportar fallan allí.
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
