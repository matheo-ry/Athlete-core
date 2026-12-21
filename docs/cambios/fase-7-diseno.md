# Fase 7 — Diseño (Copiloto del coach, sin IA)

- **Fecha:** 2026-12-21
- **PR:** rama `docs/fase-7-diseno` (solo documentación)

## Qué cambió

Diseño de la Fase 7 y sus prompts en `docs/PROMPTS.md` §11. Es la opción F de `docs/cambios/fase-7-opciones.md`, ya aprobada como idea por el propietario en D-ideas-4 y D-ideas-11: un **resumen calculado de cada cliente** para el coach y un **radar de abandono** que amplía los avisos de D-128, más un arreglo de la racha que salió al leer el código. Nada de IA, pagos ni cuentas.

El propietario delegó la elección el 2026-12-20/21 ("pasa a la siguiente fase y decide todo tú"). Todas las decisiones de este archivo están **decididas por Claude por delegación (propietario 2026-12-20: elige todo tú)**; el propietario las puede cambiar al revisar la fase.

## Objetivo

Que un coach con 15 clientes vea en 10 segundos **cómo va cada uno** (ficha → "Resumen") y **a quién está perdiendo** (inicio → "Avisos"), solo con lo que ya registra el cliente.

## De dónde se parte (código real, leído para este diseño)

- **Avisos del inicio del coach:** `src/modules/programs/model/coach-alerts.ts` (lógica pura), `api/useWorkoutAlerts.ts` (lee `workouts` y `workout_exercises`) y `coach/CoachAlertsCard.tsx`, montada como `homeCards.coach` de `programs`. Hoy da, como mucho, **un aviso por cliente activo**, en este orden: sin rutina, sin entrenar 7 días o más, el mismo ejercicio cambiado 3 veces en 4 semanas, rutina repitiéndose, rutina a 7 días de acabar. Quien tiene ya la próxima rutina asignada no da aviso.
- **Ficha del cliente:** `src/modules/clients/coach/ClientDetailPage.tsx`. Sus pestañas las aportan los módulos por `clientProfileTabs` y salen **en el orden en que se registran** los módulos (`src/modules/index.ts`); la primera es la que se abre por defecto. Hoy: "Rutina" (programs), "Progreso" (progress) y "Entrenos" (workouts, con `ClientHealthSummary` de peso y medidas).
- **Datos que el coach ya puede leer** (RLS en vigor, sin cambios):
  - `workouts`, `workout_exercises`, `workout_sets`: `owner` y `staff` del negocio leen todo (`workouts_read`…, migración `20261116120000_workouts.sql`).
  - `workouts.note` y `workout_exercises.day_note`: solo se escriben con consentimiento de salud y se **borran al retirarlo** (`20261124100000_workout_note.sql`, `20261117110000_health_data.sql`).
  - `body_weights` y `body_measurements`: el coach los lee **solo mientras el cliente mantiene el consentimiento** (`has_health_consent`, D-126). La app ya los carga con `useClientHealthData` (exportado por `workouts`), que devuelve `hasConsent`.
  - `programs`, bloques (`cycleDays`, `laps`, `trainingDaysCount`), `program_missed_days` ("Faltado") y reglas del día saltado: ya llegan al coach en `useClientPrograms` (`ClientProgram`).
- **Récords y racha:** `workouts` exporta `detectWorkoutRecords` y `computeExerciseRecords`; `progress/model/motivation.ts` calcula la racha con `calculateStreakAndTracker(workouts, targetDaysPerWeek = 4)`.
- **Fotos de check-in: no existen.** No hay tabla, bucket ni pantalla de fotos ni de check-ins (el único bucket es el de logos). Por eso "comparar fotos" de D-ideas-4 **queda fuera** (D-fase7-2).
- **Fallo encontrado:** ninguna pantalla pasa `targetDaysPerWeek` a `calculateMotivation` (`StreakCard`, `AchievementsSection`, `ShareCardsSection`): la racha pide siempre **4 entrenos por semana**, y D-130 dice que pide los días de entreno de la rutina. Se arregla en esta fase (PR 7.6) porque el resumen y el radar tienen que contar igual que la racha que ve el cliente.

## Alcance

**Entra:**

1. **Resumen del cliente** (pestaña nueva "Resumen", la primera de la ficha): cumplimiento, último entreno y frecuencia, racha, récords recientes, peso corporal (con consentimiento) y notas recientes.
2. **Radar de abandono:** dos avisos nuevos en la tarjeta de avisos: "cumple poco su rutina" y "entrena cada vez más espaciado".
3. **Pulido:** la racha cuenta con el objetivo de la rutina (D-130), y la consulta de los avisos deja de leer todos los entrenos del negocio desde siempre.

**Fuera (y por qué):**

- **IA de cualquier tipo**, chat con IA (D-ideas-12) y resumen "escrito": van con la IA (D-ideas-1).
- **Comparar fotos:** no hay fotos de check-in (ver arriba). Necesita antes su propio diseño (almacenamiento de datos de salud, consentimiento, purga y exportación).
- **Emails y notificaciones al coach:** siguen en no (P-07, D-128).
- **Resumen mensual tipo "Wrapped" y onboarding visual:** no, por ahora (D-ideas-4).
- **Guardar el resumen o el riesgo** en la base de datos, o puntuaciones de riesgo: todo se calcula al abrir la pantalla.
- **Datos del resumen en la lista de clientes:** `clients` no puede depender de otros módulos (ARQUITECTURA §6). Queda como deuda.
- **El cliente no ve nada nuevo** salvo el arreglo de su racha (7.6).

## Decisiones

Todas: **decidida por Claude por delegación (propietario 2026-12-20: elige todo tú).**

### D-fase7-1 · La Fase 7 es el copiloto sin IA
- **Decisión:** opción F de `fase-7-opciones.md`. A, B, C y D esperan cuentas, abogado o el OK del propietario (P6-1, P6-2, P6-3); E (nutrición) y H (vídeos 3D) esperan pilotos y servicios de pago; G sigue en no (D-053). I (solo pulir) se cubre en parte con el 7.6.
- **Por qué:** es lo único de la lista que no depende de nadie, no toca dinero ni datos nuevos, y el propietario ya lo aprobó como idea (D-ideas-4, D-ideas-11).

### D-fase7-2 · Comparar fotos, fuera
- **Decisión:** no entra. Cuando existan las fotos de check-in (con su diseño de consentimiento, almacenamiento, purga y exportación), la comparación será "superponer a mano", como dice D-ideas-4.
- **Por qué:** no hay fotos en el código; construirlas es una función nueva con datos de salud, no un resumen.

### D-fase7-3 · Un módulo nuevo `insights`, con su flag
- **Decisión:** el resumen vive en `src/modules/insights/` (regla de oro 5). Su clave y su flag son `insights`. Solo tiene perfil coach: una pestaña de ficha y nada más (sin rutas ni menú). Depende, en una sola dirección, de `programs`, `workouts`, `progress` y `exercises`; nadie depende de él.
- **Por qué:** es una función propia que junta datos de cuatro módulos. Meterla en `progress` obligaría a `progress` a depender de casi todo, y en `clients` está prohibido.

### D-fase7-4 · El flag `insights` es `kill_switch`, encendido
- **Decisión:** fila nueva en `public.features`: `('insights', 'kill_switch', …)`, con `is_enabled = true`: activo para todos los negocios y apagable sin desplegar (poniendo `is_enabled = false` en ese entorno, o una excepción en `tenant_features` para un negocio). Con el flag apagado no se monta la pestaña "Resumen" y la tarjeta de avisos vuelve a los avisos de D-128 (los dos nuevos no se calculan).
- **Por qué:** solo lee datos que el coach ya ve en otras pestañas, con el RLS de siempre; no crea datos, no cobra y no cambia permisos. El riesgo es un número mal calculado, y para eso basta con poder apagarlo. Un `release` apagado dejaría la fase sin usar en los pilotos.

### D-fase7-5 · Sin tablas ni funciones nuevas: se calcula en el cliente
- **Decisión:** la única migración de la fase es la fila del flag (7.1). Ni tablas, ni columnas, ni políticas, ni funciones. Todo se calcula en `model/` con lo que ya se lee con la sesión del coach. Por tanto no hay datos nuevos de personas: nada que añadir a `purge_member_data`, `export_my_data` ni `delete_my_account` (D-fase6-16 no aplica).
- **Por qué:** regla de oro 2 sin tocar nada de seguridad; cambiar una fórmula es barato (como D-129).
- **Revisar si:** con muchos clientes la tarjeta de avisos tarda. Entonces, una función de lectura `security invoker` que agregue por cliente, con su pgTAP de aislamiento.

### D-fase7-6 · Objetivo semanal de una rutina
- **Decisión:** una función pura en `programs/model/training-target.ts`, exportada por `programs`, da **cuántos entrenos pide la rutina en una semana ISO** (lunes a domingo): `round(trainingDaysCount × 7 ÷ cycleDays)` del bloque en curso el lunes de esa semana, entre 1 y 7. Vale igual en modo calendario y en modo lista (es la regla de D-130: un ciclo de 8 días con 5 de entreno pide 4). Una semana sin rutina en curso (antes de empezar, después de terminar sin repetirse, o con un bloque sin `trainingDaysCount`) **no tiene objetivo** y no cuenta.
- **Por qué:** una sola regla para el resumen, el radar y la racha; si cada sitio contara a su manera, el coach y el cliente verían números distintos.

### D-fase7-7 · Cumplimiento
- **Decisión:** **las 4 últimas semanas completas** con objetivo (la semana en curso no cuenta). Por semana: días distintos con un entreno cerrado (`closed_at` no nulo, como la racha), **sin pasar del objetivo** (entrenar 6 días una semana no tapa una semana vacía). Cumplimiento = suma de hechos ÷ suma de objetivos, en % entero, con el detalle "9 de 12". Los días "Faltado" cuentan como no hechos. Con menos de 1 semana con objetivo: "Aún no hay semanas completas".
- **Por qué:** es lo mismo que mide la racha (D-130), pasado a porcentaje.

### D-fase7-8 · Avisos nuevos del radar
- **Decisión:** dos tipos nuevos en `coachAlerts`, solo con el flag `insights` encendido:
  - **`lowCompliance`** — "Cumple el 40 % de su rutina (2 semanas)": las **2** últimas semanas completas tienen objetivo y el cumplimiento de esas dos (D-fase7-7) es **menor del 50 %**.
  - **`growingGaps`** — "Entrena cada 6 días (antes, cada 3)": con al menos **6 entrenos** en las últimas 12 semanas, la media de los **3 últimos huecos** entre días de entreno (contando el de hoy desde el último entreno) es **4 días o más** y al menos **1,5 veces** la media de los huecos anteriores.
  - Sigue habiendo **un aviso por cliente como mucho** y el orden pasa a ser: sin rutina, sin entrenar 7 días, `lowCompliance`, `growingGaps`, ejercicio cambiado, repitiéndose, a punto de acabar. Los umbrales son constantes con nombre en `coach-alerts.ts`.
  - Quien tiene ya la próxima rutina asignada sigue sin aviso (como hoy).
- **Por qué:** son los dos patrones de D-ideas-4 ("menos entrenos que su rutina, más días entre entrenos"). Dos semanas evitan avisar por una semana mala; los mínimos evitan avisar a quien acaba de empezar.

### D-fase7-9 · Los avisos leen 12 semanas, no todo el historial
- **Decisión:** `useWorkoutAlerts` pide solo los entrenos cerrados de las **últimas 12 semanas** (84 días). Un cliente cuyo último entreno es más viejo sale como "Sin entrenar desde hace más de 12 semanas" (texto nuevo); uno que nunca ha entrenado sigue igual que hoy.
- **Por qué:** hoy lee **todos** los entrenos del negocio desde siempre para saber el último de cada cliente; con meses de pilotos eso crece sin límite. Los avisos nuevos tampoco necesitan más de 12 semanas.

### D-fase7-10 · Qué lleva el resumen
- **Decisión:** pestaña "Resumen", la **primera** de la ficha (se registra `insights` el primero en `src/modules/index.ts`), con estas piezas, en este orden:
  1. **Cumplimiento** (D-fase7-7) y la semana en curso (hechos / objetivo).
  2. **Último entreno** ("hace 3 días", con su fecha) y **frecuencia**: media de días entre entrenos en las últimas 4 semanas, frente a las 4 anteriores.
  3. **Racha** de semanas completas, con el objetivo de la rutina (D-fase7-6).
  4. **Récords de las últimas 4 semanas:** hasta 5, el más nuevo arriba (ejercicio, tipo de récord y valor, en kg o lb según el coach). En ejercicios de peso corporal, como en D-127/D-129.
  5. **Peso corporal** (solo con consentimiento): último valor y cambio en 4 semanas. Sin consentimiento, el mismo aviso que `ClientHealthSummary`; nunca un hueco vacío. Las medidas no salen en el resumen (ya están en "Entrenos" y "Progreso").
  6. **Notas recientes:** las 5 últimas notas del día y de entreno, con fecha y ejercicio, cada una con enlace a ese entreno (`?tab=workouts&workout=<id>`).
  Cada pieza trata sus 4 estados; si una carga falla, las demás se siguen viendo (como `HealthProgressSection`). Un cliente dado de baja también tiene resumen (solo lectura, D-083).
- **Por qué:** es lo que pide D-ideas-4 (peso, % de cumplimiento, récords y notas recientes), más los dos datos que alimentan el radar, para que el coach vea por qué salió un aviso.

### D-fase7-11 · Consentimiento de salud
- **Decisión:** el peso solo llega por `useClientHealthData` (RLS con `has_health_consent`); la pantalla además respeta `hasConsent`. Las notas existen solo si hubo consentimiento y se borran al retirarlo, así que se enseñan las que devuelva la base. El radar **no usa** peso, medidas ni notas: solo fechas de entrenos y la rutina.
- **Por qué:** D-126; la seguridad la pone el RLS, y la pantalla no debe insinuar datos que no puede leer.

### D-fase7-12 · Accesibilidad y textos
- **Decisión:** todos los textos en `insights.*` (`en` y `es`) y los nuevos avisos en `programs.home.*`, con plurales de i18next. Las cifras nunca solo por color: "75 % (9 de 12)". Títulos `h2` por pieza; enlaces y botones de 44 px; los porcentajes y días como texto, no solo en una barra.
- **Por qué:** regla de oro 7 y AGENTS §4.

### D-fase7-13 · Pruebas
- **Decisión:** Vitest para todo `model/` nuevo o cambiado (objetivo semanal, cumplimiento, huecos, avisos, resumen y racha); el arreglo de la racha lleva un test que falla sin él (AGENTS §6). Un e2e en 7.5: el coach abre la ficha y ve el resumen; sin consentimiento, el aviso en lugar del peso. pgTAP: el test del catálogo de flags sigue en verde con la fila nueva. No hay test de aislamiento nuevo porque no hay tabla ni política nueva.
- **Por qué:** ninguna pieza es un flujo crítico de AGENTS §6, pero el resumen es una pantalla nueva sobre datos de salud.

### D-fase7-14 · Dependencias nuevas entre módulos
- **Decisión:** se añaden a ARQUITECTURA §6 y a `eslint.boundaries.js`, en el 7.1: `insights` → `programs`, `workouts`, `progress`, `exercises`; y `progress` → `programs` (para el 7.6). Sin ciclos: `programs` solo usa `exercises`. Esta decisión sustituye a la entrada en `docs/DECISIONES.md` que pide ARQUITECTURA §6 (D-153: las decisiones nuevas van en `docs/cambios/`).
- **Por qué:** el resumen y la racha necesitan el objetivo semanal de la rutina, que es de `programs`.

## Datos de cada pieza

| Pieza | Datos | De dónde | RLS que lo protege |
|---|---|---|---|
| Objetivo semanal | Bloques, `trainingDaysCount`, `cycleDays`, fechas | `ClientProgram` (`useClientPrograms`, programs) | Políticas de `programs` y asignaciones |
| Cumplimiento y huecos | Fechas de entrenos cerrados, días "Faltado" | `workouts` (`performed_on`, `closed_at`), `program_missed_days` | `workouts_read` (owner y staff) |
| Racha | Igual que hoy + objetivo semanal | `useClientProgress` (progress) | `workouts_read` |
| Récords recientes | Series de las últimas 4 semanas | `useClientProgress` → `detectWorkoutRecords` (workouts) | `workout_sets_read` |
| Peso | `body_weights` | `useClientHealthData` (workouts) | `body_weights_read` + `has_health_consent` |
| Notas | `workouts.note`, `workout_exercises.day_note` | Entrenos del cliente | `workouts_read`, `workout_exercises_read`; se borran al retirar el consentimiento |
| Radar | Fechas de entrenos de 12 semanas, rutinas | `useWorkoutAlerts`, `useClientPrograms` | Igual que hoy |

## Lista de PR

| PR | Qué hace | Rama | Base local | Carpetas que toca | Después de | En paralelo con |
|---|---|---|---|---|---|---|
| 7.1 | Flag `insights`, módulo vacío y dependencias | `feat/insights-base` | Sí (migración) | `supabase/migrations/`, `supabase/README.md`, `src/modules/insights/` (nuevo), `src/modules/index.ts`, `docs/ARQUITECTURA.md` §6, `eslint.boundaries.js` | — | 7.2 |
| 7.2 | Objetivo semanal, cumplimiento y huecos (lógica) | `feat/objetivo-semanal` | No | `src/modules/programs/model/`, `src/modules/programs/index.ts` | — | 7.1 |
| 7.3 | Radar: avisos nuevos y consulta de 12 semanas | `feat/radar-abandono` | No | `src/modules/programs/` (`model/coach-alerts*`, `api/useWorkoutAlerts.ts`, `coach/CoachAlertsCard*`, `i18n/`) | 7.1 y 7.2 | 7.4, 7.5, 7.6 |
| 7.4 | Resumen del cliente: lógica | `feat/resumen-modelo` | No | `src/modules/insights/model/` | 7.1 y 7.2 | 7.3, 7.6 |
| 7.5 | Resumen del cliente: pestaña | `feat/resumen-pestana` | Sí (e2e) | `src/modules/insights/` (`api/`, `coach/`, `i18n/`, `manifest.ts`), `src/modules/index.ts`, `e2e/` | 7.4 | 7.3, 7.6 |
| 7.6 | La racha cuenta con el objetivo de la rutina | `fix/racha-objetivo-rutina` | No | `src/modules/progress/` | 7.1 y 7.2 | 7.3, 7.4, 7.5 |
| 7.7 | Resumen de la Fase 7 | `docs/resumen-fase-7` | No | `CONTEXTO.md`, `docs/ESTADO.md`, marcas de §11 | Todos | — |

Ninguno es crítico de D-148: no toca producción, pagos, permisos ni RLS. El 7.1 toca `supabase/` (solo la fila del flag), así que lo revisa Claude antes de fusionar (AGENTS §7).

## Lo que debe saber el siguiente

- Los prompts y el reparto en carriles están en `docs/PROMPTS.md` §11.
- El 7.1 aplica una migración en local; en staging la aplica el propietario (o el chat de staging) cuando se fusione. Producción, solo el propietario.
- El resumen (7.7) actualiza `CONTEXTO.md` y `docs/ESTADO.md`; este PR no los toca.

## Deuda

- Datos del resumen en la lista de clientes (por ejemplo, "último entreno hace N días"): necesita subir algo a `core/` o una dependencia nueva de `clients`.
- Si la tarjeta de avisos tarda con muchos clientes: función de lectura agregada (D-fase7-5).
- Comparar fotos: cuando exista el diseño de fotos de check-in (D-fase7-2).
- `useWorkoutAlerts` pone `'ejercicio'` como nombre de reserva sin traducir; se puede arreglar en el 7.3 si cabe sin salirse de su alcance.
