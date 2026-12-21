# ESTADO DEL PROYECTO

**Última actualización:** 2026-12-21 (auditoría de flujos antiguos #226 a #271 incluida)
**Fase actual:** 7 (copiloto del coach sin IA) **cerrada el 2026-12-21**; no hay fase de agentes abierta. La 6 — Crecimiento (`docs/PROMPTS.md` §10, `docs/cambios/fase-6-diseno.md`, D-fase6-1 a 18). La **Fase 5 está cerrada** (el 5.17, #159, se fusionó el 2026-12-20). En la Fase 6 está fusionado todo lo que podían hacer los agentes: 6.1 a 6.9 y 6.12; los PR críticos 6.5, 6.6, 6.8 y 6.9 y el 6.7 se fusionaron el 2026-12-20 con el OK escrito del propietario, **todo apagado**. Bloqueados: Modo Alumni (6.10, 6.11, 6.15, por P6-2) y 6.14 y 6.16 (cuenta del proveedor). Las Fases 0 a 3 están terminadas; de la Fase 4 solo quedan los bloqueados (4.12 y 4.13) y las tareas del propietario.

Desde D-153 (2026-11-18) los PR normales NO tocan este archivo: cada uno añade su archivo en `docs/cambios/`, y un solo PR de Claude lo resume aquí y en `CONTEXTO.md` al cerrar cada lote. Una tarea está hecha si su archivo está en `main`. Lo anterior al 2026-11-18 está completo aquí.

## En curso

- Nada. La auditoría de flujos antiguos (#226 a #271) y la Fase 7 están fusionadas (ver más abajo) y el pulido tras la Fase 6, resumido en el registro. Sin tareas de agentes lanzables: todo espera al propietario.

## Siguiente

Ninguna tarea de agentes está lista para lanzar: todo espera al propietario. La lista completa, con los pasos, está en **«Qué tiene que decidir o hacer el propietario»** (más abajo). En orden de urgencia:

1. **Staging:** poner al día la base de datos de staging con la contraseña (punto siguiente). Ya no queda ningún PR crítico abierto.
2. **Staging** (P4-4 y P5-5): ponerlo al día con **una sola guía**, `docs/cambios/staging-al-dia.md` (30 migraciones, de la 23 a la 52, y 52 archivos de tests).
3. **Revisar al final de la Fase 6** lo decidido por delegación.
4. **Cuentas y claves:** Stripe en modo de prueba (P5-3) y Connect (P6-1), abogado (P5-4, P6-2), tiendas, dominio, Sentry y Cloudflare.


## Fases

### Fase 0 — Esqueleto (sin funciones de producto) — ✅ terminada el 2026-11-13

- [x] Proyecto base (Vite + React + TypeScript estricto)
- [x] Estructura de carpetas de ARQUITECTURA §4 y §5
- [x] ESLint con fronteras, Prettier, Husky, lint-staged, commitlint
- [x] Comandos de npm de ARQUITECTURA §13
- [x] `core/` mínimo: config, i18n, ui, branding, lib, modules, flags y tenancy (con datos de ejemplo)
- [x] Carcasas de coach y de cliente, con selector de perfil solo en desarrollo
- [x] Módulo `_template` y `npm run new:module`
- [x] Tests configurados (Vitest y Playwright) con ejemplos reales
- [x] `supabase init` (sin tablas) y Capacitor configurado (sin plataformas)
- [x] CI en GitHub Actions
- [x] Versiones anotadas en DECISIONES.md

Además de lo previsto, a petición del propietario:

- [x] Cliente de Supabase en `core/supabase`, sin usar todavía (DECISIONES D-025)
- [x] Tests que vigilan las reglas: fronteras de arquitectura, textos en dos idiomas y forma fija de los módulos (DECISIONES D-024 y D-029)

### Fase 1 — Cuentas, negocio del coach y unirse con código — ✅ terminada el 2026-11-14

El diseño está en DECISIONES D-036 a D-067, y el detalle de cada PR, en `docs/PROMPTS.md` §5.

- [x] PR 1.1 — Supabase local, primera migración y tests de aislamiento en el CI (53 tests pgTAP; las tablas y funciones nuevas nacen sin permisos, D-032)
- [x] Decidir cómo se entra y cómo funciona toda la fase (D-035 a D-064)
- [x] PR 1.2 — Base de datos: cuentas y emails
- [x] PR 1.3 — Sesión y login con contraseña
- [x] PR 1.4 — Tenant y rol reales, y guardas de ruta
- [x] PR 1.5 — Flags reales
- [x] PR 1.6 — Recuperar la contraseña y entrar con un código por email
- [x] PR 1.7 — Registro y verificación del email
- [x] PR 1.8 — Base de datos: invitaciones, bajas y negocio
- [x] PR 1.9 — Primera pantalla y unirse con código (partido en dos, como preveía `docs/PROMPTS.md` §5)
  - [x] 1.9a — `/start`, vista previa del coach, unirse con sesión, todos los mensajes de D-054 y el tope de intentos
  - [x] 1.9b — recordar el código al crear la cuenta, marca del coach en las pantallas de cuenta y alta automática
- [x] PR 1.10 — Módulo `clients`: lista y código de invitación
- [x] PR 1.11 — Dar de baja y reactivar a un cliente
- [x] PR 1.12 — Crear negocio y primeros pasos del coach
- [x] PR 1.13 — Perfil y cuenta
- [x] PR 1.14 — Selector de espacio y "Mis espacios"
- [x] PR 1.15 — Marca: nombre, colores y modo
- [x] PR 1.16 — Marca: logo
- [x] PR 1.17 — Staging y emails reales

### Fase 2 — Ejercicios y rutinas

El diseño está en DECISIONES D-069 a D-088, y el detalle de cada PR, en `docs/PROMPTS.md` §6. Son 18 PR en 5 lotes: un lote no empieza hasta que el anterior está fusionado con el visto bueno del propietario (D-069).

- [x] Decidir cómo funciona toda la fase (D-069 a D-088)

**Lote 1 — Ejercicios**

- [x] PR 2.1 — Base de datos: ejercicios (sin el flag `exercises`, que llega con el módulo en el PR 2.3)
- [x] PR 2.2 — Los 120 ejercicios de la plataforma
- [x] PR 2.3 — Ejercicios: lista, buscador y filtros (con el flag `exercises`)
- [x] PR 2.4 — Crear, editar, archivar y recuperar ejercicios (partido en dos, como preveía su bloque)
  - [x] 2.4a — crear y editar
  - [x] 2.4b — archivar, recuperar, duplicar y restaurar

**Lote 2 — Plantilla**

- [x] PR 2.5 — Base de datos: rutinas (partido en dos, como preveía `docs/PROMPTS.md` §6)
  - [x] 2.5a — rutinas, bloques y días, con su RLS y los casos 15, 16, 18, 19 y 28
  - [x] 2.5b — ejercicios del día y series, la lectura de ejercicios por el cliente, la regla de D-072, el caso 17 y el seed
- [x] PR 2.6 — Base de datos: guardar una rutina de una vez
- [x] PR 2.7 — Rutinas: lista de plantillas
- [x] PR 2.8 — Editor: los días del ciclo (partido en dos, como preveía `docs/PROMPTS.md` §6)
  - [x] 2.8a — el editor y "Guardar cambios", con el aviso de guardado desde otro dispositivo
  - [x] 2.8b — aviso al salir con cambios sin guardar y recuperación en el dispositivo

**Lote 3 — Rellenar la rutina**

- [x] PR 2.9 — Editor: los ejercicios de cada día (partido en dos, como preveía `docs/PROMPTS.md` §6)
  - [x] 2.9a — lista, añadir con el buscador, crear sin salir, ordenar y quitar
  - [x] 2.9b — sustituir, nota, archivados y bloquear la forma de medir
- [x] PR 2.10 — Editor: series y prescripción (partido en dos, como preveía `docs/PROMPTS.md` §6)
  - [x] 2.10a — la línea única, "Series distintas", repeticiones (o segundos, o metros), intensidad, descanso y el resumen
  - [x] 2.10b — el ajuste RIR o RPE y la carga en kg o lb
- [x] PR 2.11 — Copiar y duplicar
- [x] PR 2.11b — Los ejercicios del día, de uno en uno (añadido tras la prueba del propietario, D-106)
- [x] PR 2.11c — El menú del coach y la lista de días acompañan al bajar (añadido tras la prueba del propietario)

**Lote 4 — Asignar y verla como cliente**

- [x] PR 2.12 — Base de datos: asignar
  - [x] 2.12a — asignar, crear vacía y las reglas de vigente y próxima, con el seed
  - [x] 2.12b — terminar, cancelar, reiniciar y guardar como plantilla
- [x] PR 2.13 — Asignar a clientes y pestaña "Asignadas"
  - [x] 2.13a — el cálculo del calendario y la ventana de asignar
  - [x] 2.13b — la pestaña "Asignadas"
- [x] PR 2.14 — Ficha del cliente: pestaña "Rutina"
  - [x] 2.14a — el mecanismo de pestañas y la pestaña en lectura, con "Editar"
  - [x] 2.14b — las acciones
- [x] PR 2.15 — El cliente ve su rutina

**Lote 5 — Bloques y remates**

- [x] PR 2.16 — Varios bloques
- [x] PR 2.17 — Superseries
- [x] PR 2.18 — Inicio: avisos del coach y "Hoy toca" del cliente

### Fase 3 — Entreno y progreso (cliente) — ✅ terminada el 2026-11-25

El diseño está en DECISIONES D-115 a D-136, y el detalle de cada PR, en `docs/PROMPTS.md` §7. Son 18 PR en 5 lotes: un lote empieza cuando el anterior está fusionado; los agentes fusionan solos salvo lo crítico (D-115, D-148). La referencia es la app de apuntes del propietario (D-087). **Entrenar es solo en la app del móvil** (D-116).

- [x] Decidir cómo funciona toda la fase (D-115 a D-136), con P-06 cerrado y P-12 cerrado en parte

**Lote 1 — Cimientos**

- [x] PR 3.1a — App de Android, `core/native` y la guía
- [x] PR 3.1b — Tests de flujos completos en el CI
- [x] PR 3.2 — Base de datos: entrenos (partido en dos, como preveía `docs/PROMPTS.md` §7)
  - [x] 3.2a — las tres tablas, subir, descartar y el flag
  - [x] 3.2b — la regla del día saltado y los días faltados
- [x] PR 3.3 — Base de datos: datos de salud, set-up y ajustes del cliente (partido en dos, como preveía `docs/PROMPTS.md` §7)
  - [x] 3.3a — consentimiento, peso y medidas
  - [x] 3.3b — set-up, ajustes de entreno y el interruptor de logros
- [x] PR 3.3c — Entrenos inventados en el seed (salió del bloque del 3.3, D-142)
- [x] PR 3.4 — Guardado en el móvil (partido en dos, D-143)
  - [x] 3.4a — almacén del teléfono, cola de subida, abrir sin conexión y preguntar al cerrar sesión
  - [x] 3.4b — módulo `workouts`: descargar la rutina y lo de la vez anterior, y subir los entrenos

**Lote 2 — Apuntar**

- [x] PR 3.5 — Apuntar un entreno (partido en dos, como preveía `docs/PROMPTS.md` §7)
  - [x] 3.5a — iniciar, resumen, pantalla del ejercicio y series
  - [x] 3.5b — el gris, "Igual", "+ Serie", desmarcar e ir directo
- [x] PR 3.6 — Subida, cierre y resumen (partido en tres, D-149 y D-151)
  - [x] 3.6a — cierre solo, "Terminar", "Descartar", resumen final y "Pendiente de subir"
  - [x] 3.6b — recordatorio de las 6 horas y cierre a las 12 horas
  - [x] 3.6c — dos móviles
- [x] PR 3.7 — Cronómetro de descanso (#90, D-3.7-1 a 4)

**Lote 3 — Completar el entreno**

- [x] PR 3.8 — Unilaterales, grupos, cambiar y saltar (#101, D-3.8-1 a 5)
- [x] PR 3.9 — Consentimiento, peso corporal y medidas (partido en dos, D-3.9a-1 y D-3.9b-1)
  - [x] 3.9a — consentimiento de datos de salud (#102)
  - [x] 3.9b — peso corporal, medidas y lastre con total (#103)
- [x] PR 3.10 — Notas del día, set-up y "¿Seguro?" (#105, D-3.10-1 a 3)
  - [x] 3.10b — nota final del entreno (#110, D-ideas-10, D-3.10b-1 y 2)
- [x] PR 3.11 — Historial del cliente y corregir (#106, D-3.11-1 a 3)

**Lote 4 — El coach**

- [x] PR 3.12 — El día saltado (#91, D-3.12-1 a 4)
- [x] PR 3.13 — Pestaña "Entrenos" en la ficha (Gemini)
- [x] PR 3.14 — Actividad y avisos del coach (Gemini)

**Lote 5 — Progreso**

- [x] PR 3.15 — Módulo `progress`: historial, RM y récords (D-129)
- [x] PR 3.16 — Gráficas (Gemini), con los arreglos de su revisión (D-147)
- [x] PR 3.17 — Minilogros, racha, niveles y logros (#107, D-3.17-1 a 3)
- [x] PR 3.19 — Series de calentamiento (#111, D-ideas-2, D-3.19-1 y 2)

- [x] PR 3.18 — Descargar en Excel (Gemini, D-131, D-135, D-150)

### Fase 4 — Pilotos

El diseño está en `docs/PROMPTS.md` §8 y `docs/cambios/fase-4-diseno.md` (D-fase4-1 a 20): 14 PR de Claude más 2 bloqueados, en dos carriles, y las tareas del propietario P4-1 a P4-13. Nada de esta fase toca producción. Lo hecho en cada PR, en su archivo de `docs/cambios/`.

- [x] Diseño de la fase (#112, D-fase4-1 a 20). Cierra P-03 (web en Cloudflare Pages, D-fase4-2) y P-10 en la parte de errores (Sentry, D-fase4-3); las caídas, con P4-10.
- [x] 4.1 — Avisos de errores con Sentry (#120, D-4.1-1 a 6). Sin DSN, apagado. El DSN es P4-1.
- [x] 4.2 — Web en Cloudflare Pages (#114, D-4.2-1 a 3). Publicar es P4-2.
- [x] 4.3a — BD: `leave_coach` y `purge_client_data` (#113)
- [x] 4.3b — BD: `delete_my_account` y `export_my_data` (#116, D-4.3b-1 a 4)
- [x] 4.4a — Pantallas: dejar a un coach y borrar datos para siempre (#118, D-4.4a-1 a 6)
- [x] 4.4b — Pantallas: borrar mi cuenta y descargar mis datos (#119, D-4.4b-1 a 6)
- [x] 4.5a — Proyecto de iOS y compilación en la nube (#121, D-4.5a-1 a 4)
- [x] 4.5b — Subir a TestFlight (#124, D-4.5b-1 a 5). Funciona cuando esté P4-6.
- [x] 4.6 — AAB firmado para Google Play (#117, D-4.6-1 a 4). Subirlo es P4-5.
- [x] 4.7 — Enlaces `athletecore://` que abren la app (#126, D-4.7-1 a 5). Android hecho; iOS en el remate #134 (D-4.7-1: el #121 entró antes).
- [x] 4.8 — Textos legales v2 y `/legal/delete-account` (#122, D-4.8-1 a 5). Revisarlos es P4-7.
- [x] 4.9 — Fichas de tienda, formularios de privacidad y guía de pilotos (#115, D-4.9-1 a 8)
- [x] 4.10 — Staging: migraciones de la Fase 4 (#128). **Solo documentado, no aplicado:** el agente no pudo enlazar la CLI; queda P4-4.
- [x] 4.11 — Resumen de la Fase 4 (#129)
- [x] Arreglos de la revisión de la fase: seguridad de `delete_my_account`, `has_health_consent` y `export_my_data`, migración 27 (#132, D-fix-borrar-cuenta-1 y 2); UX y accesibilidad de unirse, la ficha y el inicio (#130, D-fix-ux-unirse-y-ficha-1 a 3) y de "Hoy toca" y el entreno (#131, D-fix-ux-inicio-1)
- [ ] 4.12 — Entrar con Google y Apple (D-047, D-fase4-17): espera P4-6 y P4-8
- [ ] 4.13 — Enlaces https y entrar con enlace por email (D-039, D-051, D-fase4-16): espera P4-3, P4-5 y P4-6
- [ ] Tareas del propietario P4-1 a P4-12 y prueba completa P4-13
- [ ] 3–5 coaches piloto usando la app (P4-12)
- [ ] Nutrición e IA, después de los pilotos (D-ideas-1: Gemini Flash Lite por API de pago, con la clave solo en una función de Supabase; D-ideas-6 y D-ideas-8)

### Fase 5 — Planes y pagos

Diseñada en `docs/PROMPTS.md` §9 y `docs/cambios/fase-5-diseno.md` (#127, D-fase5-1 a 17): 13 PR de Claude en dos carriles y 4 bloqueados; todo listo para cobrar, sin cobrar todavía (D-fase5-1). Las tareas del propietario son P5-1 a P5-8 y las decisiones P5-D1 a P5-D11; de ellas, el propietario solo ha aprobado **P5-D11** (`plan_prices` como catálogo de plataforma en ARQUITECTURA §8). Lo hecho en cada PR, en su archivo de `docs/cambios/`.

- [x] Diseño de la fase (#127, D-fase5-1 a 17). D-fase5-9 cierra "Qué ven los miembros de un negocio suspendido o cancelado" (lo hace el 5.9).
- [x] 5.1 — BD: precios en céntimos y suscripción del negocio, migración 28 (#137, D-5.1). Cambiar plan o suscripción solo con `private.apply_subscription_change`.
- [x] 5.2 — BD: el estado del negocio decide quién entra, migración 29 (#139, D-5.2). Con el negocio suspendido o cancelado, `is_member` deja fuera a clientes y staff; el dueño entra siempre.
- [x] 5.3 — Dinero y plazas en `core/billing` (#138, D-5.3-1 a 3)
- [x] 5.4 — BD: códigos de prueba y clientes en prueba, migración 30 (#142, D-5.4). Quien está en prueba no gasta plaza; `get_trial_summary` da `purge_at: null` (D-5.4-6).
- [x] 5.5 — BD: borrado automático de las pruebas que no contratan (#149, D-5.5-1 a 5; deuda #157, D-5.5b-1 y 2). **Nace apagado en cada base de datos** (D-5.5-1): el OK de P5-D9 lo dio el orquestador y solo cubre local y staging. Encenderlo en producción necesita un OK nuevo (P6-4).
- [x] 5.6 — Resumen de la prueba y proyecciones prudentes (#140, D-5.6-1 a 3)
- [x] 5.7 — Pantallas del coach: código de prueba, "En prueba" y "Cómo contactarme" (#144, D-5.7)
- [x] 5.8 — Pantallas del cliente en prueba y pantalla de cierre (#145, D-5.8)
- [x] 5.9 — "Plan y facturación" (`/coach/billing`), avisos del estado del negocio y pantalla "cuenta en pausa"; flag `billing_checkout` apagado, migración 31 (#146, D-5.9-1 a 7). Los precios solo en la web (D-fase5-5). En pausa, todo lleva la marca de ATHLETE CORE (D-5.9-7).
- [x] 5.10 — Borradores legales v3 para el abogado (#141, D-5.10-1 a 3). Revisarlos es P5-4.
- [x] 5.11 — Guía del proveedor de pagos en modo de prueba (#143, D-5.11-1 a 5). Seguirla es P5-3.
- [x] 5.12 — Staging: migraciones de la Fase 5, **solo el documento** (#153, `docs/cambios/staging-fase-5.md`). No se aplicó nada: lo hace el propietario (P4-4 y P5-5).
- [x] 5.13 — Resumen de la Fase 5 (#147)
- [x] 5.14 — Planes y precios (`free` 3, `starter` 15, `pro` 40, `studio` 100, `max` 500; 19, 39, 79 y 199 € al mes), migración en `supabase/migrations/` (#152, D-5.14-1; fixtures #160, D-5.14b-1). Decididos por delegación (P5-D1 a P5-D4), provisionales y editables.
- [x] 5.15 — Cobro con el proveedor: `billing-checkout` y `billing-webhook` (#155, D-5.15-1 a 8). El plan solo cambia con el aviso del proveedor. Endurecimiento tras la revisión (#162, D-5.15b-1 a 3). Sin cuentas ni claves: flag `billing_checkout` apagado.
- [x] 5.16 — Portal de facturación y facturas: `billing-portal` y `billing-invoices` (#158, D-5.16-1 a 3)
- [x] 5.17 — Borrar un negocio cancelado hace más de 90 días, **a mano** (#159, D-5.17-1 a 4, fusionado el 2026-12-20). No se programa con `pg_cron` ni avisa por email (D-5.17-4): el propietario avisa al coach antes. Falta quitar los logos de Storage.
- [ ] Tareas del propietario P5-1 a P5-8 (P5-D1 a P5-D10 las decidió Claude por delegación y las revisa el propietario)
- [ ] Cobros del coach a sus clientes: a la Fase 6 si el propietario acepta P5-D8
- [ ] Plan de gimnasio (D-ideas-15) y su saldo a favor para el gimnasio (D-ideas-18): después de la Fase 5, según su propio diseño

### Fase 6 — Crecimiento

Diseñada en `docs/PROMPTS.md` §10 y `docs/cambios/fase-6-diseno.md` (#148, D-fase6-1 a 13 y 16 a 18): 11 PR de Claude y 5 bloqueados. Nada toca producción ni cobra dinero de verdad. Los PR de base de datos y de pagos son **críticos** (D-fase6-5): se construyen en local con su flag **apagado** y quedan **abiertos y apilados** hasta el OK escrito del propietario (P6-3).

- [x] Diseño de la fase (#148)
- [x] 6.1 — Tarjetas de récords: lógica (#154, D-6.1-1 a 4)
- [x] 6.2 — Tarjetas de récords: dibujar y compartir, en la pestaña de logros (#156, D-6.2-1 a 6) y pulido (#161, D-6.2p-1)
- [x] 6.3 — Textos para el abogado y normas de las tiendas (#150, D-6.3-1 y 2). Revisarlos es P6-2.
- [x] 6.4 — Guía de cobros del coach a sus clientes (#151, D-6.4-1). Seguirla es P6-1.
- [x] 6.5 — BD: pase para un amigo (7 días) y @usuario del coach (#163, fusionado, flag `friend_pass`)
- [x] 6.6 — BD: libro de saldo y coaches embajadores (#164, fusionado, flag `coach_referrals`)
- [x] 6.7 — Pantallas del pase, el @usuario y embajadores (#166, fusionado después del 6.5 y el 6.6)
- [x] 6.8 — BD: cuotas de los clientes y estado de pago (#165, fusionado, flag `client_payments`)
- [x] 6.9 — Pantallas de cuotas de los clientes (#168, fusionado)
- [x] 6.12 — Staging: migraciones de la Fase 6 y del 5.17, **solo el documento** (#167, `docs/cambios/staging-fase-6.md`)
- [x] 6.13 — Resumen de la Fase 6
- [ ] 6.10 y 6.11 — Modo Alumni (base de datos y pantallas): **bloqueados** por P6-2 (abogado y normas de Apple y Google, D-fase6-13). 6.15, compra del Modo Alumni: bloqueado por P6-2 y 6.10
- [ ] 6.14 — Funciones del proveedor para los cobros del coach: **bloqueado** (P6-1, P6-2, 5.15 y 6.8). 6.16 — Aplicar el saldo a las facturas: **bloqueado** (5.15 y la cuenta del proveedor)
- [ ] Directorio público de coaches: solo cuando haya decenas de coaches (D-053). Plan de gimnasio (D-ideas-15 y 18): con su propio diseño


### Fase 7 — Copiloto del coach sin IA — ✅ terminada el 2026-12-21

Diseñada en `docs/PROMPTS.md` §11 y `docs/cambios/fase-7-diseno.md` (#217). Todo se calcula en el navegador con lo que el coach ya lee (D-fase7-5): sin tablas, políticas ni funciones nuevas; solo una fila de flag. El flag `insights` es `kill_switch` y está **encendido** para todos; apagarlo quita la pestaña «Resumen» y los avisos nuevos.

- [x] Diseño de la fase (#217)
- [x] 7.1 — Flag `insights`, módulo vacío y dependencias (#219, `7.1-insights-base.md`)
- [x] 7.2 — Objetivo semanal, cumplimiento y huecos (#218, `fase-7-objetivo-semanal.md`)
- [x] 7.3 — Radar: «cumple poco» y «entrena más espaciado» (#220, `7.3-radar-abandono.md`)
- [x] 7.4 — Lógica pura del resumen del cliente (#222, `fase-7-resumen-modelo.md`)
- [x] 7.5 — Pestaña «Resumen» en la ficha, la primera (#224, `7.5-resumen-pestana.md`)
- [x] 7.6 — La racha cuenta con el objetivo de la rutina (#221, `fase-7-racha-objetivo-rutina.md`) y retoque de la tarjeta (#223)
- [x] 7.7 — Resumen de la Fase 7 (`7.7-resumen-fase-7.md`)
- Deuda: leer todos los entrenos pide una función agregada si hay miles; `fake-tenancy-source.ts` aún ronda las 500 líneas.

## Qué tiene que decidir o hacer el propietario

> Esta sección es un resumen. La lista completa, en lenguaje llano y ordenada, está en **`docs/PANEL-PROPIETARIO.md`**; las decisiones por delegación, en `docs/cambios/revision-delegadas-fases-5-y-6.md`.

Todo lo que los agentes no pueden ni deben hacer. Está en tres grupos: OK escritos, decisiones que Claude tomó por delegación para que las revises, y cuentas y claves. **Ningún agente toca producción** (regla 12).

### 1. OK escrito para fusionar (D-148)

**Ya no queda ninguno abierto:** el propietario dio el OK escrito el 2026-12-20 y se fusionaron los de abajo, todos apagados. Sirve de registro; un PR crítico nuevo volvería a pedirlo en el prompt del chat de fusión.

| PR | Qué toca | OK |
|---|---|---|
| **5.17 · PR 159** | Borra un negocio cancelado hace más de 90 días, a mano y sin deshacer | Fusionado. Sin aviso por email (D-5.17-4): avisa tú al coach antes de ejecutarlo; los logos de Storage se quitan aparte (`docs/cambios/5.17-negocio-cancelado.md`) |
| **6.5 · PR 163**, **6.6 · PR 164**, **6.8 · PR 165**, **6.9 · PR 168** | Acceso a un negocio, libro de saldo, pagos de clientes y sus pantallas | Fusionados con el OK P6-3 |
| **6.7 · PR 166** | Pantallas del pase y embajadores | Fusionado después del 6.5 y el 6.6 |

Cada uno se actualizó desde `main` y se reescribieron las funciones redefinidas antes de fusionar (D-fase6-4). El 6.6 queda con la excepción de ARQUITECTURA §8 (tablas en `private`, sin `tenant_id`).

### 2. Decisiones de Claude por delegación, para revisar al final de la Fase 6

Su palabra: «al final de la fase 6 revisaré ya la fase 5 también e iremos corrigiendo si hace falta». Lo que cambies va en un archivo nuevo de `docs/cambios/`.

- **P5-D1 a P5-D10** (`fase-5-decisiones-delegadas.md`): planes y plazas, precios provisionales, solo EUR sin IVA, Stripe, solo web, 90 días de guarda, cobros del coach en la Fase 6, OK del borrado de pruebas (solo local y staging) y de `pg_cron`.
- **D-5.5-1 a 5 y D-5.5b**: el borrado de pruebas nace apagado; se borra 7 días después de lo último que ocurra. **Plan lleno:** si el coach no tiene plazas, quien quiere contratar recibe `plan_full` y su plazo sigue corriendo, así que puede borrarse sin haber podido contratar (no se ha cambiado).
- **D-5.15b-1:** un negocio en `past_due` puede subir de plan, facturando la diferencia en la renovación. D-5.15b-2 y 3: `tenant_mismatch` no se reintenta; solo EUR.
- **D-6.2-3 a 6, D-6.1:** las tarjetas, solo en la pestaña de logros; en peso corporal solo la de lastre; racha histórica.
- **6.5 (PR 163):** un pase sin usar **no caduca** (apagar y encender el ajuste lo revive); el coach ve el código en crudo de los pases (política `invites_read`, arreglo previsto en 6.5); el límite de 30 días se reinicia si se purga a quien invitó.
- **6.6 (PR 164):** la **exportación del dueño no incluye su saldo de embajador** (¿debe?); con un solo invitado los apuntes con fecha e importe pueden identificarlo (¿agrupar por mes?); la excepción de §8.
- **6.3:** que el saldo se pierda al darse de baja y que el coach sepa que se usó el pase, pero no quién (propuestas sin decidir).
- **D-fase6-6, 8, 10 a 12 y 13** ([Negocio], P6-D2): tarjetas, pase, embajadores, cobros del coach y Alumni.
- **Auditoría de flujos antiguos (#226 a #271):** D-aud-5 a 7 y D-aud2-1 a 9, D-aud3-1 y 2, D-cambio-cuenta-1, D-perf-1 y 2, D-invitacion-email-1, D-plurales-1 y 2 y D-a11y-axe-1 a 5, D-375-1 a 4, D-pendientes-1, D-aisla-1 a 3 y D-marca-1 y 2 (en `db-sync-workout-auditoria.md`, `db-discard-workout-pausa.md` y los `db-auditoria-*.md`). Lo que merece tu mirada: **borrar la cuenta exige cancelar antes la suscripción viva** (D-aud2-1); **al dejar a un coach no se borra nada de salud**, solo el coach deja de verla (D-aud2-2 corregida); el cliente dado de baja puede retirar su permiso desde la app (#241, #243). La política de privacidad ya lo dice (retention.p2, rights.p2). **Pendiente de tu vista (D-marca-2, #266):** con la marca por defecto cambian un poco el azul de texto en oscuro, el gris secundario en claro y el naranja de texto en claro (más oscuro).

### 3. Cuentas, claves y tareas tuyas

| Tarea | Qué es | Desbloquea |
|---|---|---|
| **P4-4 y P5-5 · Staging** | Seguir `docs/cambios/staging-al-dia.md` con la contraseña de la base de datos de staging. Sin `--include-seed`. Incluye la Fase 6 y el 5.17, ya fusionados | Todo lo nuevo en staging |
| **P5-3 · Stripe en modo de prueba** | Seguir `docs/referencia/guia-pagos.md`: cuenta, productos, precios, portal y webhook; claves de prueba en los secretos de Supabase de staging | Probar 5.15 y 5.16 |
| **P5-4 y P6-2 · Abogado y tiendas** | `docs/referencia/legal-v3/` y los textos del 6.3; normas de pago de Apple y Google para Alumni | Cobrar, Alumni (6.10, 6.11, 6.15) y encender cualquier flag |
| **P6-1 · Connect** | Cuenta con cobros a terceros en modo de prueba, con la guía del 6.4 | 6.14 |
| **P5-7 · Cobrar de verdad** | Cuenta real, precios reales, claves en producción y encender `billing_checkout` (solo tú) | Primer cobro |
| **P4-5, P4-6, P4-9 · Tiendas** | Google Play, Apple e identificador definitivo de la app | 4.12 y 4.13, subir a las tiendas |
| **P4-1, P4-2, P4-3, P4-10, P4-11** | Sentry, Cloudflare Pages, dominio, avisos de caídas y Resend | Pilotos |
| **P5-1, P5-2, P5-8, P4-12, P4-13** | Precios con los pilotos, asesor fiscal, prueba completa y pilotos | Cerrar las fases |
| **P6-4 · Borrado de pruebas** | Encenderlo en el entorno antes de `friend_pass` o de usar códigos de prueba con personas reales. En producción, con un OK nuevo | `friend_pass` |

**No uses códigos de prueba con pilotos reales hasta encender el borrado** (P6-4). Los flags `friend_pass`, `coach_referrals`, `client_payments` y `billing_checkout` nacen apagados y se encienden por negocio; qué hacer con cada uno está en `staging-fase-6.md`.

## Bloqueos y dudas abiertas

- **Pruebas en la Fase 3:** el propietario no prueba la app PR a PR. Al cerrar la fase se hace una prueba completa y una lista de cambios. Los agentes no le piden pruebas manuales: basta con los tests.

- **El nicho es provisional** (D-070, P-02): el propietario hablará con 3–5 coaches cuando tenga la demo. Las preguntas están en D-070.
- Resend en plan gratuito: 100 emails al día y 3.000 al mes (D-046). Hay que revisarlo antes de los pilotos.
- Staging se pausa tras una semana sin uso (D-063). Si deja de responder, es eso: se reanuda desde el panel de Supabase con **Restore project** (guía de staging, paso 6).
- El proyecto de staging está conectado al repositorio de GitHub (comprobación "Supabase Preview", siempre omitida). No se sabe si fue a propósito; no hace nada. Se quita en el panel de Supabase, Settings → Integrations.
- En local, repetir muchas veces seguidas los tests de extremo a extremo agota los topes de intentos y de emails por hora, y fallan con "Demasiados intentos". Se arregla con `npm run db:reset` (D-065).
- Los textos legales son borradores (versión 2 en el 4.8): ningún usuario real puede registrarse hasta que los revise el abogado (D-060, P4-7).
- Staging está en la migración 22 de 52 (P4-4 y P5-5). Todo lo que falta, con las cifras de hoy, está en `docs/cambios/staging-al-dia.md` y `staging-fase-6.md`.
- **Pruebas gratuitas y borrado:** el 5.5 está hecho pero **nace apagado** en cada base de datos. Hasta encenderlo, una prueba caducada no se borra y `purge_at` es null. **No usar códigos de prueba con pilotos reales hasta encenderlo** (P6-4); en producción necesita un OK nuevo del propietario.
- **P-05 (pagos):** por delegación se eligió Stripe (P5-D5) y se contrata solo en la web (P5-D6); el propietario lo revisa al final de la Fase 6. Sigue sin haber cuenta ni claves (P5-3): el 5.15 está construido pero sin probar con el proveedor.
- Los agentes no pueden fusionar, instalar dependencias ni enlazar la CLI de Supabase con un proyecto en la nube: lo bloquea el clasificador de permisos. Por eso el carril A de la Fase 4 va apilado.
- Supabase en plan gratuito (D-063): sin copias de seguridad recuperables. Hay que revisar el plan antes del primer usuario real.
- Proteger `main` (GUIA-GIT §12) no es posible todavía: en un repositorio privado GitHub lo exige de pago (GitHub Pro, gratis con el Student Developer Pack). Mientras tanto protege el hook local que bloquea subir a `main`. Ya está activo: solo "Squash merge" y borrar la rama al fusionar.

## Ideas y deuda

Cosas que alguien ha visto y que no tocaban en su tarea. No se hacen sin convertirlas antes en tarea.

- **De la auditoría de flujos antiguos** (#226 a #271): la lectura de la suscripción antes de borrar la cuenta espera hasta 1,5 s y, si falla, deja los logos (mejor huérfanos que perder el logo con un borrado rechazado). Lo demás que había aquí (`fetchAllPages` repetido, `mergeTenantSettings` y `parseMembers` sin uso, set-ups en pausa) se cerró en #248. Accesibilidad y textos: lector de pantalla sin probar; «set-ups» en los textos legales (pregunta 28 del paquete del abogado); los barridos de aislamiento (tests 49 a 52) no prueban la lectura de un logo por su dirección pública (la hace el servicio de Storage) y, con el pago atrasado, comparan lo que hace cada función y su error, no el contenido de la respuesta; un tinte sobre otro tinte no entra en el cálculo de contraste de la marca.
- **De la Fase 5** (detalle en cada `docs/cambios/5.*`):
  - Carrera de dos códigos activos en la base de datos (D-5.7-5): `create_trial_invite` y `regenerate_invite_code` desactivan e insertan sin bloquear el negocio; la app toma el más nuevo. Cerrarla es una migración (índice único parcial o `for update`) con su test.
  - Caché de flags sin conexión: la clave de los flags y del consentimiento lleva el acceso al negocio (`useTenantAccess`: 'member', 'trial-ended' o 'paused'; D-5.8-6 y D-5.9-6), y el 5.9 migra la clave vieja de los flags al recuperar la caché del móvil (D-5.9-1). Si la clave vuelve a cambiar, hace falta otra migración igual; un `buster` tiraría también los entrenos guardados.
  - Con la prueba caducada o el negocio en pausa, el cliente no lee su `health_consents` (el RLS pasa por `is_member`): el perfil dice "sin permiso" y no puede retirarlo desde la app (sí con `withdraw_health_consent`). Arreglarlo es una migración (5.8 y 5.9).
  - La pantalla de pausa no distingue suspendido de cancelado (D-fase5-9).
  - `private.billing_events.payload` se guarda entero: el 5.15 debe guardar solo lo necesario y decidir cuánto tiempo (5.1).
  - `export_my_data` no incluye la suscripción del negocio (5.1) ni `trial_usages` (5.4): valorarlo con el abogado.
  - ARQUITECTURA §8 aún dice que el plan lo cambia el propietario a mano; ahora es con `private.apply_subscription_change` (5.1, zona protegida).
  - `plans` no lo lee `anon`: una página de precios pública sin sesión necesitaría ese permiso o sacar el nombre de i18n (5.1).
  - `supabase-tenancy-source.ts` pasa de 250 líneas (D-5.7-4).
  - Avisar por email o notificación antes de que acabe la prueba (5.8).
  - Unificar las preguntas de reembolsos de la v2 y la v3 cuando vuelva el abogado (5.10).

- Recordatorio de las 6 horas (D-151): si se cierra sesión con un entreno abierto, la notificación ya programada sigue y puede llegar igual. Cancelarla tendría que hacerse al cerrar sesión, y eso lo lleva `core/auth`, que no conoce `workouts`.
- Medidas en pulgadas: la pestaña "Entrenos" del coach (`workouts/coach/ClientWorkoutsTab.tsx`) aún convierte con `/ 2.54` a mano. Debería usar `formatLength` de `core/lib` (D-147).
- Pantalla del ejercicio: hasta que llega lo gris de la vez anterior (`usePreviousPerformance`), la serie enseña lo prescrito, y un toque de + en ese momento toma lo prescrito. Se nota poco en el móvil (sale del teléfono), pero se podría esperar a esa carga antes de pintar las series.
- Consentimiento de salud en `core/tenancy` (D-127, D-147): moverlo cuando se haga la pantalla de dar y retirar el permiso.

- Actividad del coach (PR 3.14): la marca "Nuevo" de cada entreno se guarda por dispositivo (`localStorage`). En otro ordenador o móvil, el coach vuelve a ver como nuevos los que ya abrió.

- Formato de las series: la pestaña "Entrenos" (PR 3.13, `workout-format.ts`) escribe el RPE como "(@8)" y el historial de `progress` (PR 3.15) lo pasa a RIR "(2)". Hay dos funciones que formatean lo mismo; conviene dejar una y decidir la notación.

- Entrenos (PR 3.2a): el cliente solo lee los ejercicios que están en sus rutinas. Uno elegido con "Cambiar ejercicio" (D-122) que no esté en ninguna no lo podrá leer por su nombre en el historial: el PR 3.8 tiene que ampliar `is_exercise_in_my_programs` (o añadir otra política) a los ejercicios de sus entrenos.

- Entrenos (PR 3.2a): si el móvil reutilizara el identificador de una serie para otro número o lado, `sync_workout` fallaría con un error de clave repetida y la subida se quedaría atascada. La app no debe hacerlo nunca; el PR 3.4 debería tener un test de ello. **Desde el PR 3.4b** una clave repetida (23505) se trata como rechazo (`invalid`) y no atasca la cola; desde el PR 3.5a cada serie tiene su identificador (`crypto.randomUUID`) desde que empieza el entreno y no se reutiliza.

- `docs/ARQUITECTURA.md` §5: el ejemplo de manifest no enseña `homeCards` (PR 2.18, D-114) ni lo que recibe una pestaña de la ficha (`ClientProfileTabProps`, PR 2.14a, D-109). Es zona protegida y ninguna de las dos tareas pedía tocarla: actualizarlo cuando el propietario lo apruebe.

- Tests que fallan a ratos (2026-11-15): con el ordenador cargado (dos servidores de la app abiertos), algunos tests unitarios antiguos agotan su tiempo (`SignupPage`, `JoinAfterSignup`, `ExercisePanel`) y `npm run check` falla sin que el código tenga nada mal; al repetir, pasan. Además, 1 de 5 pasadas completas de `npm run test:e2e` tuvo un fallo que no se pudo reproducir. Habría que mirar si conviene subir el límite de tiempo o bajar el número de tests a la vez. El 2026-11-17 falló una vez `profile.spec.ts` ("el perfil del cliente: nombre que ve su coach, libras e idioma", un `toHaveAttribute`); al repetirlo, pasó.
- En la pantalla de un código de coach que no existe (`/join`), dejar a la vista "Ya tengo cuenta" y "Soy coach", como en la primera pantalla (lo echó en falta el propietario al probar staging).
- Que el coach pueda elegir un código de invitación propio y fácil de recordar (D-050).
- Que el coach vea el email de sus clientes, si lo piden para distinguir nombres repetidos (D-059).
- Avisar por email al cliente cuando su coach lo da de baja o lo reactiva (D-055).
- Foto de perfil y cambiar el email de la cuenta (D-058).
- Recortar o encuadrar el logo dentro de la app (PR 1.16 no lo incluye).
- Borrar los archivos de logos que quedaran sueltos en Storage si, al cambiar el logo, falla el borrado del anterior (hoy solo se registra).
- Que los clientes vean la marca nueva al momento con la app abierta, sin tener que volver a ella (necesitaría una conexión en tiempo real).
- Borrar solas las cuentas que llevan días sin confirmar el email.
- Captcha en las pantallas sin sesión, si el tope de intentos por dirección IP no basta (D-052).
- Que el coach pueda apagar desde sus ajustes las funciones que no use (ARQUITECTURA §9).
- Alta de un segundo coach (`staff`) en el mismo negocio.
- Pasar a TypeScript 7 cuando el lint de TypeScript lo admita (DECISIONES D-022).
- Detectar con lint los textos escritos directamente en un componente (AGENTS.md, regla 7). Hoy se revisa a mano. Haría falta una librería nueva.
- Añadir reglas de accesibilidad al lint (etiquetas, botones de verdad). Haría falta una librería nueva.
- Zod ocupa buena parte del peso de la app. Si el tamaño llega a importar, valorar su variante ligera.
- Un test pgTAP que pruebe cada política de UPDATE por separado (`tenants_update` y `profiles_update`). Hoy, si se afloja una, la política de lectura sigue bloqueando (Postgres la aplica en los UPDATE con WHERE) y los tests no lo notan. No es un agujero, pero la segunda capa no está vigilada. (`members_update` ya no existe: desde el PR 1.8, dar de baja y reactivar van por función.)
- Los casos 15 a 19 y 28 de `docs/referencia/pruebas-aislamiento.sql` se escriben en los PR 2.1 (hecho: 15, 18 a medias y 28, para `exercises`), 2.5, 2.6 y 2.12: cada bloque de `docs/PROMPTS.md` §6 dice cuáles.
- Las listas cerradas de ejercicios (grupo, material y forma de medir) están escritas dos veces en la migración 8, una por tabla. Si cambian, hay que cambiar las dos (y el esquema Zod del PR 2.4).
- La copia del catálogo pasa por el tope de 1.000 ejercicios: si el catálogo crece y algún negocio está casi en el tope, la migración fallaría. Decidir entonces si las copias de la plataforma se lo saltan (D-090).
- Chat entre coach y cliente, y fotos del cliente guardadas para que el coach las vea (lo pidió el propietario al diseñar la Fase 2). El chat está fuera de la primera versión (ARQUITECTURA §14); las fotos usarán el consentimiento de D-126. Con el chat, "Comentar" un entreno abre el chat y el cliente ve que su coach le escribe "sobre tu entreno del lunes" (D-128).
- App de escritorio para el coach, además de la web y del móvil (D-116).
- Que el aviso del descanso baje la música un momento, si el PR 3.7 ve que el sistema no lo hace solo (D-123).
- Importar rutinas desde Excel. Antes, algo más sencillo: pegar una lista de texto ("Remo Gironda — 3 series") y que la app la convierta en ejercicios (D-088).
- Reordenar ejercicios, días y bloques arrastrando, además de con "Subir" y "Bajar". El propietario quiere valorarlo; haría falta una librería (D-080).
- Porcentaje del RM y tempo en la prescripción (D-076).
- Subir vídeos de ejercicios, en vez de solo un enlace (D-074).
- Seguir en otro dispositivo una rutina a medio editar: borrador guardado en la nube (D-079).
- Notas privadas del coach sobre un cliente. Dependen de P-12, porque acabarían guardando lesiones (D-087).
- Imprimir una rutina o exportarla a PDF, y compartir plantillas entre coaches (D-088).
- Que la semana pueda empezar en domingo, si lo piden los coaches de EE. UU. (D-075).
- La lista de ejercicios pide como mucho 1.000 filas (`max_rows` de la API). Primero van los activos, que nunca pasan de 1.000; con más de 1.000 entre activos y archivados, faltarían archivados. Se arreglaría pidiendo los archivados aparte o por páginas (D-091).
- Quitar tildes y mayúsculas para buscar está escrito dos veces, en `clients/model` y en `exercises/model`. Si lo necesita un tercer módulo, subirlo a `core/lib`.
- El desplegable `FilterSelect` y el campo de varias líneas `TextArea` viven en el módulo `exercises` (D-091 y D-092). Cuando otro módulo los necesite (el editor de rutinas, seguramente), subirlos a `core/ui`, con el visto bueno del propietario.
- Comprobar en la Fase 4 que "Ver vídeo" abre el navegador del sistema dentro de la app móvil (hoy abre una pestaña nueva, D-074).
- Crear varios ejercicios seguidos sin que el formulario se cierre ("Guardar y crear otro"), si los coaches lo piden (D-092).
- Buscar un ejercicio del catálogo también por su nombre en el otro idioma, si los coaches lo piden (hoy solo cuenta el que se ve, D-091).
- App de Android (PR 3.1a): en móviles con Android 7.0 y 7.1 sale todavía el icono de Capacitor (los PNG de `android/app/src/main/res/mipmap-*`); desde Android 8 sale el propio. Se cambia con el icono definitivo (Fase 4).
- Los tests de flujos completos dejan en la consola de Vite el aviso de React "Encountered two children with the same key" (visto en el PR 3.1a; ya pasaba antes, no lo causa ese PR). Buscar qué lista repite claves.
- En la primera ejecución del CI con los tests de flujos completos (PR 3.1b), dos pasaron solo al segundo intento: `archive.spec.ts` (dar de baja y reactivar) y `program-blocks.spec.ts` (añadir y ordenar bloques). En local pasan siempre. Si vuelven a fallar, mirar sus esperas.
- En la app instalada, los enlaces de invitación usarían `https://localhost` si no se pone `VITE_PUBLIC_APP_URL` al generarla. Ponerla cuando haya web publicada (P4-2).

## Registro de cambios

Lo más nuevo, arriba. Desde D-153 los cambios nuevos se registran en `docs/cambios/`, no aquí.

- 2026-12-21 — Auditoría de flujos antiguos (#226 a #271, 2026-12-21), sin pagos ni cuentas reales y con todo lo de seguridad solo endurecido: **entrenos** (#230 calentamientos renumerados con id nuevo, #231 `sync_workout` sin perder series, entrenos en pausa ni días faltados falsos, #234 `discard_workout` en pausa, #232 y #237 y #242 la cola de subidas: aparta lo dañado, entiende `paused`, no se reescribe sobre una lectura fallida y descartar encola antes de borrar, #233 «hoy» se recalcula, #235 no empezar sin saber cómo se mide cada ejercicio, #244 caché dañada); **cuenta y salud** (#236 borrar la cuenta exige cancelar la suscripción viva y el coach deja de ver la salud de quien se va sin borrar nada, #241 «Retirar permiso de salud», #243 el cliente dado de baja lee su propia fila de consentimiento); **clientes y ajustes** (#238 reactivar a quien está en prueba no gasta plaza y los ajustes se mezclan en SQL, #240 lista de miembros por páginas desde el servidor, #239 biblioteca paginada, errores con texto y ajustes con estados); **Resumen y radar** (#226, #227 purga y cuotas, #228 radar sin tope, #229 cuatro arreglos del Resumen); **sesión y arranque** (#246 al salir se borran los exportados y se cancelan los avisos locales, #247 cambiar de cuenta limpia lo del anterior y una invitación vieja no une sola, #249 recargar `/verify` sigue y la marca se limpia en tests); **rendimiento y deuda** (#248 un solo `fetchAllPages` en `core/lib` y los set-ups con el acceso en pausa se conservan, con la migración 52 `client_access_state`; #250 el Excel y las animaciones de `motion` se bajan al usarse: −13 % de JS al arrancar, `docs/cambios/perf-js-inicial.md`); **textos y accesibilidad** (#252 test inestable de Ajustes, #253 y #256 axe en pantallas privadas, públicas y diálogos y prueba de teclado —arreglada una trampa de teclado sin permiso de salud—, #254 quien cierra la app al confirmar el email se une solo con el mismo email, #255 textos es/en revisados con guía de estilo, #257 singular y plural, #258 las confirmaciones en línea se cierran con Escape, #259 nada se sale ni se corta a 375 px en es y en, #261 e2e de cambios sin guardar y de cerrar sesión con subidas pendientes, #262 sin jerga interna en los textos, #263 los nombres larguísimos ya no ensanchan la pantalla, #264 y #265 barridos automáticos de aislamiento entre negocios, sin sesión y de logos, sin fugas, #266 la marca del coach nunca rompe el contraste; **por revisar a la vista** porque cambia un poco la marca por defecto, D-marca-2, #268 la guía de staging es un único procedimiento, #269 a #271 barridos de aislamiento entre clientes de un negocio y con cliente de baja o en pausa, pago atrasado y negocio cancelado, sin fugas; se corrigió en los barridos un `update` que no habría visto una política demasiado abierta). Hay 52 migraciones y 52 archivos de tests de base de datos. El detalle de cada una está en su archivo de `docs/cambios/` (`auditoria-flujos-*.md`, `db-sync-workout-auditoria.md`, `db-discard-workout-pausa.md`, `db-auditoria-*.md`, `db-consentimiento-propio-archivado.md`, `retirar-permiso-salud-ex-coach.md`, `fix-radar-auditoria.md`).
- 2026-12-21 — Fase 7 fusionada (`7.7-resumen-fase-7.md`): diseño #217, 7.1 #219, 7.2 #218, 7.3 #220, 7.4 #222, 7.5 #224, 7.6 #221 y retoque #223. Flag `insights` encendido (`kill_switch`). Aparte, desde el resumen anterior: #212 a #216 (membership, dobles de test, 5.15c del cobro con su migración, ARQUITECTURA §8). Ahora hay 45 migraciones y 42 archivos de tests de base de datos. Sin cuentas ni pagos reales, producción sin tocar.
- 2026-12-20 — Fase 6 y 5.17 fusionados, todo apagado. PR críticos: 5.17 (#159), 6.5 (#163), 6.6 (#164), 6.8 (#165) y 6.9 (#168), y el 6.7 (#166), con el OK escrito del propietario del 2026-12-20. Ningún flag encendido, sin cuentas ni pagos reales, producción sin tocar. Ahora hay 41 migraciones y 39 archivos de tests de base de datos.
  - Fusionado también desde el lote de pulido: #197 a #210 (estructura de archivos largos: #197, #198, #202, #204, #208, #209, #210; error de carga solo sin datos: #199, #205, #206; tests: #200; Excel: #201; deuda de la base app: #203, #207).
  - El 5.17 no avisa por email a los 60 días (no hay proveedor de email): el borrado es a mano y el propietario avisa al coach antes (D-5.17-4).
- 2026-12-07 — Lote de pulido tras la Fase 6, fusionado el 7 de diciembre (hora de Madrid). Detalle en `docs/cambios/` (`pulido-*.md`, `tests-*.md`, `docs-resumen-pulido.md`):
  - Tests y estabilidad: #173, #176, #179, #187, #194, #195.
  - Fechas y zona horaria (el «hoy» del móvil): #181, #186.
  - Arreglos de producto: #170, #172, #175, #180, #182, #184, #185, #188, #193.
  - Textos, accesibilidad y aspecto: #174, #177, #189, #191, #192. Estructura de código: #190. Documentación: #171, #178, #183.
  - Deuda anotada: archivos de la app base protegidos (`core/`), algunas pantallas de rutina sin el aviso de error nuevo, tests de los botones de ejercicio, algún «hoy» dudoso, archivos muy largos y detalles de la exportación a Excel (en `docs/cambios/pulido-tests-pendientes.md`).
- 2026-12-07 — Resumen de la Fase 6 (6.13, `docs/cambios/6.13-resumen-fase-6.md`): fusionados 6.1 (#154), 6.2 (#156, pulido #161), 6.3 (#150), 6.4 (#151) y 6.12 (#167); abiertos entonces (fusionados el 2026-12-20) 6.5 (#163), 6.6 (#164), 6.8 (#165), 6.9 (#168) y 6.7 (#166); bloqueados Alumni (6.10, 6.11, 6.15), 6.14 y 6.16. Cierre de lo que podían hacer los agentes en la Fase 5: 5.5 (#149, #157), 5.12 (#153), 5.14 (#152, #160), 5.15 (#155, #162) y 5.16 (#158); 5.17 (#159, fusionado el 2026-12-20).
- 2026-11-30 — Resumen de la Fase 5 (5.13, `docs/cambios/5.13-resumen-fase-5.md`): fusionados 5.1 (#137), 5.2 (#139), 5.3 (#138), 5.4 (#142), 5.6 (#140), 5.7 (#144), 5.8 (#145), 5.9 (#146), 5.10 (#141) y 5.11 (#143), con las migraciones 28 a 31; 5.5 sin hacer (P5-D9 y P5-D10) y 5.12 (P5-D9); 5.14 a 5.17, bloqueados. Remate de iOS del 4.7 (#134) y arreglo del test de fechas (#135).
- 2026-11-30 — Resumen de la Fase 4 (4.11, `docs/cambios/4.11-resumen-fase-4.md`): fusionados 4.1 a 4.10 y los arreglos de la revisión (#130, #131 y #132, este con la migración 27); 4.12 y 4.13, bloqueados; staging sin aplicar (P4-4). Diseño de la Fase 5 (#127) y CI más barato: los cambios solo de documentación se saltan la base de datos y los e2e (#123, `docs/cambios/ci-ahorrar-minutos.md`).
- 2026-11-29 — Diseño de la Fase 4 (#112). PR 3.10b (#110) y 3.19 (#111) fusionados: la Fase 3 queda cerrada.

- 2026-11-24 — Rediseño UX 5 (#108, `docs/cambios/ux-5-ajustes.md`): 13 mejoras de la revisión visual del propietario (D-ux5-1 y D-ux5-2). Logo de la plataforma provisional.
- 2026-11-24 — PR 3.17 (#107): minilogros, racha, niveles y logros, calculados sin tablas nuevas (D-3.17-1 a 3). PR 3.11 (#106): historial del cliente y corregir un entreno cerrado (7 días) (D-3.11-1 a 3). PR 3.10 (#105): notas del día, set-up persistente y "¿Seguro?" (D-3.10-1 a 3).

- 2026-11-24 — Cierre del lote 3 (solo documentación, `docs/cambios/docs-resumen-lote-3.md`): se resumen 3.7 a 3.9b y el rediseño UX 1 a 4 aquí y en CONTEXTO; se marcan lo fusionado en PROMPTS §7 y se añaden 3.10b y 3.19 al plan.
- 2026-11-24 — PR 3.9b (#103): peso corporal y medidas en `/client/body`, lastre con total en las series de peso corporal (D-3.9b-1 a 7). PR 3.9a (#102): consentimiento de datos de salud (D-3.9a-1 a 4). PR 3.8 (#101): unilaterales, superseries, cambiar y saltar ejercicio (D-3.8-1 a 5). PR 3.7 (#90): cronómetro de descanso (D-3.7-1 a 4).
- 2026-11-22 a 23 — Rediseño UX 1 a 4 (#93 a #96, D-ux1-1 a D-ux4-1): sistema visual cálido, tipografía propia, navegación nueva y las pantallas de cliente, coach y acceso. El arreglo del e2e de bloques (#97) hace estable `program-blocks.spec.ts`.
- 2026-11-20 — Solo documentación (#92, D-ideas-1 a D-ideas-19, `docs/cambios/ideas-gemini-decisiones.md`): nutrición e IA después de los pilotos, pruebas gratuitas del coach en la Fase 5, planes de gimnasio y series de calentamiento (PR 3.19, pendiente).

- 2026-11-18 — Un archivo por tarea en `docs/cambios/` (D-153, solo documentación): los PR en paralelo ya no editan CONTEXTO, ESTADO ni DECISIONES. Se actualizan AGENTS.md, GUIA-GIT, PROMPTS §0, la plantilla de PR y `docs/cambios/README.md`.
- 2026-11-18 — PR 3.6c: dos móviles. En otro dispositivo sale "Este entreno está abierto en otro dispositivo" con "Seguir aquí", que une lo apuntado en los dos, y el móvil anterior deja de poder apuntar hasta recuperarlo (D-152).

- 2026-11-18 — PR 3.6b: recordatorio a las 6 horas con notificación local (`@capacitor/local-notifications`) y cierre solo a las 12 horas con "Guardamos tu entreno del lunes" (D-151). Arreglo: cerrar sin series hechas dejaba el entreno abierto en la nube. `android/` se sincroniza con los plugins, también el de `preferences`, que faltaba en los archivos generados.
- 2026-11-17 — PR 3.18 (descargar en Excel): exportación de entrenos en archivo .xlsx con `write-excel-file/universal` (D-135, D-150). Hoja "Día a día" cronológica inversa (fecha, rutina, día, ejercicios y series 45X8(1)), una hoja por rutina con la evolución de sus ejercicios a lo largo del tiempo, y hoja opcional "Peso corporal" solo si el cliente ha dado consentimiento de salud (D-126). Disponible en la sección Progreso del cliente y en la ficha del cliente para el coach. En web descarga directa y en móvil apertura de compartir/guardar (`core/native/share`).

- 2026-11-17 — PR 3.6a: el entreno se cierra solo con todas las series hechas (al ir al resumen o tras 20 s sin cambios); "Terminar entreno" lleva al resumen final (duración, series y ejercicios); "Descartar entreno" lo borra tras confirmar (por la cola, también sin conexión); y "Pendiente de subir" se ve mientras algo espera en la cola (D-149). Arreglo: sin conexión no se guardaba lo apuntado, porque TanStack Query dejaba en pausa lo que va al teléfono. Test de flujos completos nuevo, `e2e/workout-close.spec.ts`, con Diego. El 3.6b (recordatorio, 12 horas y dos móviles) queda para el siguiente PR.
- 2026-11-17 — Renumerada a D-148 la decisión de que los agentes fusionan solos (PR #81): se escribió como D-147 a la vez que el #80, que ya usaba D-147 para los arreglos de la revisión del PR 3.16. Dos lecciones, en `docs/GUIA-GIT.md` §15: antes de usar un número D-xxx se miran `main` y los PR abiertos, y nunca se fusiona con el CI en rojo (el #79 se fusionó así y dejó `main` en rojo hasta el #82).
- 2026-11-17 — Los agentes fusionan sin esperar al propietario (solo documentación, D-148, sustituye a D-068). Claude fusiona sus PR con el CI en verde; Gemini, los suyos con el comentario "VISTO BUENO DE CLAUDE" de su chat revisor. El propietario solo da su OK, escrito en el prompt, para lo crítico: producción, borrar datos, relajar RLS o permisos, pagos, secretos, historial de Git, reglas de oro y decisiones suyas. Chat revisor y final de los prompts de Gemini en `docs/PROMPTS.md` §0.
- 2026-11-17 — Arreglo del test de flujos completos `workout-log.spec.ts` ("Ana inicia el lunes…"), rojo en `main` desde el #79: desde el PR 3.5b el primer + pone lo gris de la vez anterior (D-120, D-146), y Ana ya tiene ese lunes en el seed (0 kg de lastre), pero el test seguía esperando lo prescrito (10). Pasaba o fallaba según si lo gris llegaba antes del clic (en local, 10; en el CI, 0). Ahora espera a que salga lo gris y compara con ese valor. Sin cambios en `src/`.
- 2026-11-17 — Arreglos de la revisión del PR 3.16 (Claude, D-147), que se fusionó sin revisión: `LineChart` sin colores hex de reserva ni textos fijos en español; teclado con patrón de grupo de radio, foco visible y resumen para el lector de pantalla; 44 px táctiles medidos en píxeles reales; `touch-action: pan-y`; selectores `ChoiceChips` con `aria-pressed` (desaparecen las clases `surface-raised` y `primary-contrast`, que no existen en el tema); peso y medidas leídos de `workouts` (D-127) solo al abrir su pestaña y sin tumbar los ejercicios si fallan; medidas con `formatLength` de `core/lib`; con medidas y sin peso se abre la primera medida.

- 2026-11-17 — PR 3.5b (apuntar un entreno, segunda parte, D-146): en gris, la vez anterior en esa serie (mismo día de la rutina o cualquiera), "Igual" para copiarla, desmarcar tocando la serie iluminada, "+ Serie" hasta 10, y al abrir la app con un entreno abierto, directo al ejercicio que toca (D-119). La vez anterior se vuelve a descargar tras subir un entreno. e2e con los criterios 4 a 7 (Bruno, en libras). Fusionados el 3.5a (#77) y el 3.5b (#79).

- 2026-11-17 — PR 3.5a (apuntar un entreno, primera parte, D-146): "Hoy toca" pasa de `programs` a `workouts` con "Iniciar entreno" o "Continuar entreno" (en la web, "Para entrenar, abre la app en tu móvil"), y cada día de "Entreno" enlaza a `/client/workout`. Resumen del día con anillos "1/3" y el total "6/20 series", un ejercicio por pantalla con "Ejercicio 1 de 7", puntos y deslizar, y series con − y + y teclado (peso en la unidad del cliente, RIR o RPE del negocio y "F"). Cada cambio se guarda en el teléfono y va a la cola. "Terminar entreno" provisional (cierra a mano). Test e2e `workout-log.spec.ts`. 728 tests unitarios.
- 2026-11-17 — PR 3.16 (gráficas de progreso, módulo `progress` y `src/core/ui`, Gemini): componente `LineChart` en SVG interactivo sin dependencias (D-135). Por ejercicio: selector de métricas (RM estimado, peso máximo, volumen y repeticiones), selector de periodo temporal (4 semanas, 3 meses, todo), cálculo del % de progreso por RM (D-129) y detalle del entreno seleccionado con series y notas al pulsar puntos de la gráfica. Pestaña "Peso y medidas" con gráfica de peso corporal y medidas disponible si hay consentimiento de salud (D-126, D-127). Decisión D-145 (Gemini).
- 2026-11-17 — Chats en paralelo y autonomía de Gemini (solo documentación). Lección del día: tres PR crearon a la vez `src/modules/workouts` y dos chats chocaron en la base local. Seis reglas nuevas en `docs/GUIA-GIT.md` §15 (worktree y rama por chat, nunca dos PR sobre la misma carpeta, base local de uno en uno, mirar `gh pr list` y `git worktree list` al empezar, integrar `main` con merge, avisar de las ramas que quedan detrás), resumidas en AGENTS.md §7. `docs/PROMPTS.md` §7 gana las columnas "Base local" y "Carpetas que toca" y una tabla de paralelos nueva. D-144: Gemini decide en sus PR, puede tocar cualquier carpeta, escribir migraciones y añadir librerías, y escribe sus D-xxx "(Gemini)"; Claude revisa antes de fusionar todo lo que toque `supabase/`, RLS o permisos. La plantilla de PR cambia "Dudas para Claude" por "Decisiones tomadas y dudas".

- 2026-11-17 — PR 3.4b (guardado en el móvil, módulo `workouts`): amplía el módulo que creó el PR 3.13, todavía sin pantallas del cliente. Su servicio (`services`, campo nuevo y opcional del manifest que `app/` monta con sesión, D-143) descarga al abrir o volver a la app con conexión la rutina vigente (con las claves de `programs`, así "Entreno" y "Hoy toca" también funcionan sin red) y la vez anterior de cada ejercicio (D-120: mismo día de la rutina; si no, cualquiera), y la guarda en el teléfono validada con Zod. Sube la cola con `sync_workout`; `not_allowed` avisa "No se pudo guardar: ya no tienes acceso a …" y cualquier otra regla o dato no válido se rechaza sin reintentar. Al cerrar sesión se borra del teléfono todo lo del usuario (`userKey`, `removeUser`). Probado en el navegador contra la base de datos local como Ana. 653 tests unitarios.
- 2026-11-17 — Fusionados los PR 3.13 (#70), 3.15 (#71, con el flag `progress` en #74) y 3.14 (#72), revisados por Claude. En el 3.14, la actividad del coach usa la fórmula única de RM y récords de `workouts/model` (D-129). Regla nueva: en la Fase 3 no se piden pruebas manuales PR a PR (PROMPTS §0).
- 2026-11-17 — Migración 22 (`20261117130000_progress_flag.sql`): flag `progress`, de tipo core, para el módulo del PR 3.15 (D-129). Test pgTAP 20. Pendiente de aplicar en staging.

- 2026-11-17 — PR 3.14 (actividad y avisos del coach en el inicio): tarjeta "Actividad" en el inicio del coach (`homeCards.coach`, orden 5 en el nuevo módulo `workouts`), con los últimos entrenos completados de los clientes ("Ana terminó Lunes · 2 récords · cambió 1 ejercicio · 1 nota"); los no abiertos se marcan con la chapa "Nuevo" y se recuerdan en el dispositivo (`localStorage`); al pulsar se marca como abierto y lleva al entreno. Estado vacío cuando no hay entrenos. En la tarjeta "Avisos" del coach (`CoachAlertsCard` en `programs`), dos nuevos avisos ordenados por prioridad: "Sin entrenar desde hace 7 días" y "Cambió <ejercicio> 3 veces en 4 semanas" que llevan a la ficha del cliente. 15 tests unitarios nuevos (636 en total) y build limpio.
- 2026-11-17 — PR 3.4a (guardado en el móvil, cimientos): `core/native` gana el almacén del teléfono (`getDeviceStore`, con `@capacitor/preferences` en la app y `localStorage` en el navegador, validado con Zod al leer), `onAppResume` y la cola de subida (`getUploadQueue`: en orden, sin duplicar, reintentos de 5 s a 5 min, rechazos que no se reintentan; 12 tests). En la app instalada, la caché de datos se guarda en el teléfono y se recupera antes de pintar (`app/query-persistence.ts`); en el navegador no cambia nada. `core/auth` entra con la sesión guardada cuando no hay red para renovar el token. Cerrar sesión con entrenos sin subir pregunta antes y vacía la cola. Librería `@capacitor/preferences` (D-135). Decisión D-143. 635 tests unitarios.
- 2026-11-17 — Arreglo de un test de flujos completos que fallaba a ratos: `program-client-tab.spec.ts` buscaba con `getByRole('status')` los avisos de asignar y reiniciar desde la ficha, pero al recargarse la rutina el `Spinner` ("Loading…") también tiene ese papel y a veces había dos. Ahora se buscan por su texto. Falló en el CI del #62 en los dos intentos; en local pasa 20 de 20 y la suite completa, 91 de 91. Sin cambios en `src/`.
- 2026-11-17 — PR 3.13 (pestaña "Entrenos" en la ficha): el coach ve los entrenos, el peso y las medidas de cada cliente. Módulo `workouts` (`src/modules/workouts/`), que aporta la pestaña a la ficha mediante su manifest (`clientProfileTabs`). Lista con fecha, día de la rutina, series hechas y marcas "En curso", "Editado" y "Faltado"; detalle de un entreno desplegable con series como en Excel ("45×8(1) / 45×7(1)"), flecha comparativa frente a la sesión anterior (↑ / ↓ / →), notas del día, set-up de la máquina, ejercicios cambiados, saltados y duración calculada; peso corporal y medidas si hay consentimiento de salud, o aviso explicativo si el cliente no lo ha concedido. Responsivo en móvil y escritorio. 25 tests unitarios. Decisiones D-124, D-126, D-127 y D-128.
- 2026-11-17 — Reparto Claude/Gemini (solo documentación): decisión D-142, que ajusta D-115. Columna "Quién", tabla de paralelo y cabecera para Gemini en `docs/PROMPTS.md`; revisión cruzada en §0 (Claude revisa los PR de Gemini y Gemini los de Claude); los entrenos inventados del seed salen del bloque del 3.3 (ya hecho) y pasan a ser el PR 3.3c, de Claude; "Dudas para Claude" y "Lo que tiene que saber el siguiente" en la plantilla de PR; trampas de Windows en `docs/GUIA-GIT.md` §14; reparto resumido en AGENTS.md §7.
- 2026-11-17 — Arreglo de dos tests de flujos completos que fallaban en el CI desde el 2026-11-17: se escribieron en lunes y daban por hecho que una rutina semanal empieza en lunes. Cualquier otro día la app hace primero la semana a medias (D-075), que es lo correcto. `home-cards.spec.ts` asigna ahora la rutina desde el lunes de esta semana (así acaba como mucho en 7 días) y `program-assign.spec.ts` acepta "Week 1 of 4" o "Starting week". Sin cambios en `src/`. 91 tests de flujos completos en verde en local.
- 2026-11-17 — PR 3.3c (seed): Ana (6 semanas), Bruno (3 ciclos de 8 días) y Diego (5 semanas, modo lista) tienen historial de entrenos hasta ayer: 45 entrenos cerrados, con progresión de 2,5 kg cada vez que repiten un día y un récord en la última. Ana y Bruno se saltan uno de cada siete días de entreno (6 días faltados). Ana y Bruno tienen el consentimiento de salud y su peso semanal; Ana, medidas, una nota del día y un set-up; Diego, sin consentimiento. Bruno usa el otro modo de "Igual". Para tener historial, las rutinas de Ana, Bruno y Diego empiezan antes (42, 24 y 35 días). Los tests pgTAP 09 y 16 dejan de suponer que el seed no tiene entrenos.
- 2026-11-17 — Cierre del PR 3.3: fusionados el 3.3a (#63) y el 3.3b (#64), con el visto bueno del propietario. Aplicadas en staging las migraciones 17 a 21; `supabase test db --linked`: 524 tests, `Result: PASS`.
- 2026-11-17 — PR 3.3b (base de datos: set-up y ajustes): migración 21. `client_exercise_setups` (uno por cliente y ejercicio, hasta 500 caracteres; lo escribe el cliente y lo lee el coach). Ajustes de entreno en `profiles`: descanso por defecto (2:00), arrancar solo, sonido, vibración y cómo funciona "Igual". Interruptor `achievementsEnabled` en `tenants.settings` (activado sin la clave) y `achievements_enabled()`. Decisión D-141. 26 tests pgTAP nuevos (524 en total). Regenera `src/core/supabase/database.types.ts`.
- 2026-11-17 — PR 3.3a (base de datos: datos de salud): migración 20. `health_consents` (por espacio, con fecha, versión del texto y retirada), `body_weights` y `body_measurements` (lista cerrada de D-127, con lado). Solo se escriben con el consentimiento dado (RLS y un trigger en las notas del día). `grant_health_consent` y `withdraw_health_consent`; retirarlo borra peso, medidas y notas del día, y queda en `audit_log`. El coach lee lo de sus clientes con consentimiento y no escribe. Decisión D-140. 35 tests pgTAP nuevos (498 en total). Regenera `src/core/supabase/database.types.ts`.
- 2026-11-17 — PR 3.2b (base de datos: el día saltado): migración 19. `program_missed_day_rules` guarda la regla de cada rutina de cliente ("se pierde", "se recupera en el siguiente descanso" o "se mueve todo") con el día desde el que vale; `set_missed_day_rule` la cambia el coach y queda en `audit_log`. `program_missed_days` guarda los días que faltó, del lado de las rutinas; los apunta la app del cliente con `record_missed_days` y la fecha del móvil. Solo con calendario. Decisión D-139. 28 tests pgTAP nuevos (463 en total). Regenera `src/core/supabase/database.types.ts`.
- 2026-11-17 — PR 3.2a (base de datos: entrenos): migraciones 17 y 18. Tablas `workouts`, `workout_exercises` (con su copia de lo prescrito, D-087) y `workout_sets` (una fila por serie y lado), con identificadores del móvil y RLS de solo lectura: el cliente lee los suyos, el coach los de su negocio, el dado de baja nada. `sync_workout` sube un entreno entero: no duplica, gana el cambio más reciente en cada fila, un cerrado sigue cerrado, marca "Editado" y no deja corregir pasados 7 días. `discard_workout` borra un entreno abierto. Flag `workouts` (core). La forma de medir de un ejercicio con series apuntadas tampoco cambia. Decisión D-138. 36 tests pgTAP nuevos (435 en total). Regenera `src/core/supabase/database.types.ts`.
- 2026-11-16 — PR 3.1b (tests de flujos completos en el CI): nuevo trabajo "Tests de flujos completos" en `ci.yml`. Arranca Supabase local (sin el panel, Realtime ni funciones), escribe `.env.local` con sus valores públicos y `VITE_ALLOW_WEB_WORKOUTS=true`, instala Chromium y ejecuta `npm run test:e2e`; si falla, guarda el informe 7 días. Cumple ARQUITECTURA §13, punto 3.
- 2026-11-16 — PR 3.1a (app de Android): proyecto `android/` con Capacitor 8.6, identificador provisional `app.athletecore.mobile`, icono propio y arranque oscuro. `npm run android:build` genera `build/athlete-core-staging.apk` contra staging; guía para el propietario en `android/README.md`. `core/native`: `isNativeApp()`, `canLogWorkouts()` y `startNativeShell()` (botón "atrás" y barra de estado que sigue la marca). `core/config`: `VITE_ALLOW_WEB_WORKOUTS`, ignorada en cualquier build. Zonas seguras (`--safe-top`, `--safe-bottom`) en las carcasas y el diálogo de asignar. Librerías `@capacitor/android` y `@capacitor/app` (D-135). Decisión D-137. 612 tests unitarios y los 91 de flujos completos en verde.
- 2026-11-16 — Diseño de la Fase 3: decisiones D-115 a D-136. Entrenar solo en la app del móvil (la web sirve para todo lo demás); la app de Android se adelanta al PR 3.1; guardado en el móvil sin conexión (cierra P-06); apuntar sin botón de "hecha", con − y +, teclado, gris de la vez anterior y "Igual"; cronómetro con alarma con la pantalla apagada; tres reglas del día saltado; consentimiento de datos de salud, peso y medidas (P-12 cerrado en parte); lo que ve el coach; progreso, gráficas, logros y Excel; los 100 primeros coaches; ideas de negocio en `docs/referencia/ideas-de-negocio.md` y la Fase 6. El plan de 18 PR en 5 lotes, en `docs/PROMPTS.md` §7. AGENTS.md §1, ARQUITECTURA §1, §12 y §14 y README cambiados con la aprobación del propietario. Solo documentación.
- 2026-11-16 — Lote 4 de la Fase 2 fusionado en `main` (#43 a #48) con el visto bueno del propietario, probado en la app. Abarca: base de datos para asignar (PR 2.12), asignar una plantilla a clientes (PR 2.13a), pestaña "Asignadas" (PR 2.13b), pestaña "Rutina" en la ficha del cliente (PR 2.14a), acciones de la rutina (PR 2.14b) y la vista de la rutina para el cliente en "Entreno" (PR 2.15).
- 2026-11-17 — Fix tests pgTAP en staging: el usuario temporal de la CLI de Supabase (`cli_login_postgres`) es miembro de `postgres` pero no asume el rol automáticamente ni tiene permisos sobre `extensions`, `auth` o tablas protegidas por RLS. Cada archivo de test asume `set local role postgres;`, concede `grant usage on schema extensions to public;` y sustituye los `reset role;` por `set local role postgres;`. Los 15 archivos de test y las 399 pruebas pgTAP pasan con `Result: PASS` tanto en local como en staging al 100%.
- 2026-11-17 — PR 2.18 (los inicios): un módulo declara en su manifest tarjetas para el inicio del coach o del cliente (`homeCards`, en `src/core/modules`), y las carcasas las pintan sin importar ningún módulo. programs aporta dos: en el inicio del coach, "Rutinas que mirar" (clientes sin rutina, con la rutina terminada y repitiéndose, o que termina en 7 días; cada línea lleva a su ficha; sin avisos, "Todos tus clientes tienen rutina"); en el del cliente, "Hoy toca", "Hoy: descanso" o el estado de su rutina, que lleva a "Entreno". Se quitan los textos provisionales de los dos inicios (D-114). **Cierra la Fase 2.**
- 2026-11-17 — PR 2.17 (superseries): "Agrupar con el siguiente" y "Desagrupar" en cada ejercicio del editor. Dos ejercicios seguidos con el mismo grupo son una "Superserie"; tres o más, un "Circuito". La lógica, en `model/supersets.ts`: tras cualquier cambio en un día (mover, quitar, sustituir, duplicar, pegar) los grupos quedan coherentes. La fila de números marca los agrupados con una raya, y el cliente ve la misma marca en su día. Sin cambios en la base de datos (D-113).
- 2026-11-17 — PR 2.16 (varios bloques): el editor enseña los bloques de la rutina (`model/blocks-editor.ts`, que envuelve a `editCycle`): añadir uno vacío o "Duplicar el anterior", nombre, duración con atajos (1, 2 y 4 semanas o vueltas), vueltas escritas o "Sin fecha de fin" solo en el último, ordenar, duplicar, copiar y pegar entre rutinas, y quitar con confirmación; tope de 12. El bloque abierto va en la dirección (`?block=2`). El cliente ve solo su bloque y "El siguiente bloque empieza el…". "Asignadas" y reiniciar desde un bloque ya lo soportaban (PR 2.13b y 2.14b); ahora se comprueban con una rutina de dos bloques (D-112).
- 2026-11-16 — PR 2.15 (el cliente ve su rutina): "Entreno" en la barra del cliente (`/client/program`). Con calendario, "Hoy toca" (o "Hoy: descanso") y los días del bloque con hoy marcado; en modo lista, sus días de entreno en orden. Cada día con sus ejercicios, su resumen y la nota del coach; cada ejercicio con sus series una a una, el descanso, la nota, las instrucciones y "Ver vídeo" (fuera de la app). Estados: sin rutina y "Tu rutina empieza el…". Todo en lectura. El módulo exercises da también las instrucciones y el vídeo (`ExerciseOption`); los textos de días, ejercicios y progreso pasan a `programs/shared/` (D-111). Cierra el lote 4.
- 2026-11-16 — PR 2.14b (las acciones de la pestaña "Rutina"): "Asignar una plantilla" (la ventana del PR 2.13 con el cliente ya elegido y un desplegable de plantillas), "Crear desde cero" (abre el editor), "Reiniciar desde una fecha" (fecha y bloque, por defecto el que iba), "Guardar como plantilla", "Terminar" y "Cancelar la próxima" (con confirmación). Con el cliente dado de baja no sale ninguna (D-110).
- 2026-11-16 — PR 2.14a (la pestaña "Rutina", en lectura): la ficha del cliente pinta las pestañas que declaran los módulos activos en su manifest, sin importarlos (`src/core/modules`: `ClientProfileTabsProvider`, `useClientProfileTabs`, `ClientProfileTabContent`; la carcasa del coach las reparte). La pestaña "Rutina" de programs: la rutina actual con por dónde va, el modo, la fecha de inicio y los días del bloque (hoy marcado), la próxima y las anteriores; "Editar" abre el editor, que dice "Rutina de Ana" y vuelve a su ficha. Con el cliente dado de baja, sin "Editar" y con el aviso (D-109).
- 2026-11-16 — PR 2.13b (la pestaña "Asignadas"): tercera pestaña en "Rutinas", junto a "Activas" y "Archivadas". Cada cliente activo con su rutina vigente (la semana o vuelta en que va y cuándo termina, el bloque si hay varios, "Modo lista" y el aviso si ya terminó y se repite), su próxima con la fecha, o "Sin rutina". Buscador por nombre y los 4 estados (D-108).
- 2026-11-16 — PR 2.13a (asignar una plantilla): el cálculo del calendario como lógica pura (`model/calendar.ts`: bloque, vuelta y día en que va una rutina, cuándo termina cada bloque, la semana a medias de un bloque semanal y el último bloque que se repite) y las rutinas abiertas de cada cliente (`model/assignments.ts`). "Asignar" en cada plantilla abre una ventana (a pantalla completa en el móvil): clientes activos con buscador, fecha de inicio, modo "Con calendario" o "Lista", y un resumen con cuándo empieza y termina y a quién se le sustituye la rutina (D-107). Sin la pestaña "Asignadas", que llega en el 2.13b.
- 2026-11-16 — PR 2.12 (base de datos: asignar): migraciones 15 y 16. `assign_program` copia una plantilla a uno o varios clientes y `create_client_program` crea una rutina vacía; `end_program`, `cancel_next_program`, `restart_program` y `save_program_as_template` gestionan la rutina después. Las reglas de vigente y próxima van en la base de datos, "hoy" lo dice el dispositivo del coach y todo deja constancia en `audit_log` (D-105). El seed asigna rutinas a Ana, Bruno, Diego, Elena y Fran. 59 tests pgTAP nuevos (399 en total). Regenera `src/core/supabase/database.types.ts`.
- 2026-11-16 — PR 2.11c (menú y días a la vista): en escritorio, el menú lateral del coach y la lista de días del editor acompañan al bajar por la página. Pedido por el propietario al probar el PR 2.11b.
- 2026-11-16 — PR 2.11b (un ejercicio cada vez): al probar el lote 3, el propietario vio que bajar por todos los ejercicios de un día cansa. Ahora hay una fila con los números de los ejercicios y debajo solo el elegido; en el móvil se pasa al de al lado deslizando. Al añadir, duplicar, pegar o mover, se ve el ejercicio afectado (D-106).
- 2026-11-15 — PR 2.11 (copiar y duplicar): duplicar un ejercicio; duplicar un día en otro del mismo ciclo, con confirmación si el destino tiene ejercicios; copiar un ejercicio o un día y pegarlo en otra rutina (se guarda en el dispositivo y se olvida al cerrar sesión); y duplicar una plantilla entera desde la lista ("Copia de …"). La lógica, en `model/copy.ts`. 7 tests unitarios y 2 de extremo a extremo nuevos. Detalles en D-104. Cierra el lote 3.

- 2026-11-15 — PR 2.10b (editor: el ajuste RIR o RPE y la carga): "Entrenamiento" en los Ajustes del coach, solo para el dueño, para elegir RIR o RPE (se guarda en `tenants.settings`; `useTenantSettings` y `useSaveTenantSettings` en `core/tenancy`); el editor ofrece la escala elegida sin convertir lo ya escrito; y la carga objetivo, escrita en kg o lb y guardada en kg ("Lastre" en los ejercicios de peso corporal). Toca `src/core/tenancy` (lo pedía el bloque) y los textos de `src/core/i18n`. 9 tests unitarios y 2 de extremo a extremo nuevos. Detalles en D-103.

- 2026-11-15 — PR 2.10a (editor: series y prescripción): en cada ejercicio, número de series (1 a 10), repeticiones fijas o en rango (o segundos, o metros, según la forma de medir), intensidad (RIR o al fallo) y descanso con atajos; "Series distintas" y "Todas iguales"; y el resumen de una línea, "3 × 8-12 · RIR 1 · 2:00", en `model/prescription.ts`. 17 tests unitarios y 2 de extremo a extremo nuevos. Detalles en D-102.

- 2026-11-15 — PR 2.9b (editor: sustituir, nota y archivados): "Sustituir" cambia un ejercicio por otro que se mide igual y conserva sus series, su descanso y su nota; la nota del ejercicio, que verá el cliente; la etiqueta "Archivado" en los que se archivaron después; y en el formulario de un ejercicio que está en una rutina, la forma de medir y "unilateral" quedan bloqueadas con el aviso de duplicarlo. 6 tests unitarios y 2 de extremo a extremo nuevos. Detalles en D-101.

- 2026-11-15 — PR 2.9a (editor: los ejercicios de cada día): dentro de un día de entreno, sus ejercicios en orden con el total arriba; "Añadir ejercicio" con el buscador y los filtros de "Ejercicios" sin salir de la rutina (el módulo exercises lo ofrece por su `index.ts`: `ExercisePicker` y `useExerciseOptions`); "Crear «lo escrito»" sin salir; cada ejercicio nuevo entra con 3 series vacías; "Subir", "Bajar" y "Quitar" (con confirmación si tiene algo escrito). El test de fronteras ya prueba `programs` → `exercises`. 10 tests unitarios, 2 de fronteras y 3 de extremo a extremo nuevos. Detalles en D-100.
- 2026-11-15 — Lote 2 de la Fase 2 fusionado en `main` (#30 a #35), a petición del propietario, que pidió hacerlo y fusionarlo en el mismo chat.
- 2026-11-15 — PR 2.8b (editor: que no se pierdan los cambios): con cambios sin guardar, salir a otra pantalla pide confirmación y cerrar la pestaña muestra el aviso del navegador; los cambios se quedan en el dispositivo y, al volver a abrir la rutina, se ofrece "Recuperar" o "Descartar"; se borran al cerrar sesión con `clearDeviceDrafts()` (toca `src/core/lib` y `src/core/tenancy`, D-099). Arregla además dos fallos del 2.8a: "Cambios guardados" se quedaba a la vista tras volver a cambiar algo, y salir mientras se guardaba dejaba la navegación a medias. 10 tests unitarios y 1 de extremo a extremo nuevos. Cierra el lote 2.
- 2026-11-15 — PR 2.8a (editor: los días del ciclo): `/coach/programs/<id>` con el ciclo (1 a 28 días; con 7, de lunes a domingo), cada día de entreno o de descanso con su nombre, subtítulo y lugar, y cuántos ejercicios y series tiene; "Guardar cambios" de una vez, sin perder los ejercicios ni las series; confirmación al acortar el ciclo o al marcar como descanso un día con ejercicios; aviso si se guardó desde otro dispositivo. En el móvil, la lista de días y, al tocar uno, ese día. "Nueva plantilla" abre el editor. 14 tests unitarios y 2 de extremo a extremo nuevos. Detalles en D-098.
- 2026-11-15 — PR 2.7 (rutinas: lista de plantillas): módulo `programs` con "Rutinas" en el menú del coach (entre Clientes y Ejercicios), la lista de plantillas con su ciclo y sus días de entreno, buscador, "Nueva plantilla", renombrar, archivar y recuperar; el esquema Zod del documento de una rutina en `model/`; y el flag `programs`. 18 tests unitarios y 4 de extremo a extremo nuevos. Detalles en D-097.
- 2026-11-15 — PR 2.6 (base de datos: guardar una rutina de una vez): `save_program` guarda la rutina entera o nada, conserva los identificadores, comprueba los topes de D-086 con un error distinto para cada uno y no pisa lo guardado desde otro dispositivo; `set_program_archived` archiva y recupera plantillas, con el tope de 300. 47 tests pgTAP nuevos. Detalles en D-096.
- 2026-11-15 — PR 2.5b (base de datos: ejercicios del día, series y seed): tablas `program_day_exercises` y `program_sets`, de solo lectura; el cliente pasa a leer los ejercicios de sus rutinas y ningún otro; la forma de medir de un ejercicio que está en una rutina ya no cambia (`exercise_in_use`). El seed trae las tres plantillas de `docs/referencia/rutinas-de-ejemplo.md` y 20 ejercicios propios de Iron Lab. 46 tests pgTAP nuevos (casos 15, 17, 18 y 19). Detalles en D-095. El test 09 borra antes las rutinas del seed.
- 2026-11-15 — PR 2.5a (base de datos: rutinas, bloques y días): tablas `programs`, `program_blocks` y `program_days`, de solo lectura desde la app (se escribirán con funciones), con RLS: el coach lee las de su negocio y el cliente, solo las suyas; un cliente dado de baja no lee nada. 45 tests pgTAP nuevos (casos 15, 16, 18, 19 y 28). Detalles en D-094. El propietario pidió hacer los PR 2.5 a 2.8 en el mismo chat.
- 2026-11-15 — Lote 1 de la Fase 2 fusionado en `main` (#24 a #28) con el visto bueno del propietario, que lo probó en la app. Antes se revisó entero desde cero y se arregló un test del panel de ejercicios que fallaba a ratos (esperar al foco).
- 2026-11-15 — PR 2.4b (archivar, recuperar, duplicar y restaurar): en el panel del ejercicio, "Duplicar" (copia propia con todo, "… (copia)", y abre su formulario), "Restaurar original" (solo en los del catálogo que han cambiado; con confirmación, porque quita las instrucciones y el vídeo) y "Archivar" o "Recuperar" (nunca se borra). La lista carga los datos del catálogo de cada ejercicio para saber si ha cambiado. Detalles en D-093. Sin migraciones. 17 tests unitarios nuevos (436 en total) y 1 de extremo a extremo (48). Cierra el lote 1.
- 2026-11-15 — PR 2.4a (crear y editar ejercicios): "Nuevo ejercicio", editar cualquier ejercicio pulsando su fila y "Crear «lo escrito»" cuando una búsqueda no encuentra nada. Formulario con nombre y forma de medir obligatorios, unilateral, grupo, material, instrucciones y enlace de vídeo (solo `https://`, D-074), validado con Zod con los límites de la migración 8. En el móvil sustituye a la lista; en escritorio, panel a su lado. Un ejercicio del catálogo editado sin tocar el nombre se sigue viendo en el idioma de cada uno. Detalles en D-092. Sin migraciones. 19 tests unitarios nuevos (419 en total) y 2 de extremo a extremo (47). El PR 2.4 se partió en dos, como preveía su bloque.

- 2026-11-15 — PR 2.3 (lista de ejercicios): módulo `exercises` con "Ejercicios" en el menú del coach (orden 30). `/coach/exercises` muestra los ejercicios del negocio por orden alfabético, con grupo, material y las etiquetas "Unilateral" y "Propio"; los del catálogo sin cambiar, en el idioma de la app (D-071). Pestañas "Activos" y "Archivados" con su número, buscador sin tildes ni mayúsculas y filtros de grupo, material y origen, combinables y hechos en la app (D-073); los 4 estados. Migración 10 con el flag `exercises` (D-089). Detalles en D-091. 26 tests unitarios nuevos (400 en total) y 2 de extremo a extremo (45). Solo lectura: crear, editar y archivar llegan en el PR 2.4.
- 2026-11-15 — PR 2.2 (los 120 ejercicios de la plataforma): migración 9 con las 120 filas de `docs/referencia/biblioteca-ejercicios.md` en `exercise_library`, tal cual (las filas salen del documento con un script), y la copia para los negocios que ya existen con `copy_exercise_library_to_all_tenants()`, que se puede repetir sin duplicar nada y no toca lo que el coach haya cambiado (D-090). Sin instrucciones ni vídeos (D-074). 11 tests pgTAP nuevos (202 en total); el test 09 usa ahora un catálogo propio de una fila. En local, Iron Lab y Norte Strength tienen 120 ejercicios cada uno.
- 2026-11-15 — PR 2.1 (base de datos: ejercicios): migración 8 con `exercise_library` (el catálogo de la plataforma, solo lectura, vacío hasta el PR 2.2) y `exercises` (los de cada negocio). Listas cerradas de D-072; el coach lee, crea y edita, nadie borra (D-073) y el cliente todavía no lee nada; cada negocio nuevo recibe la copia del catálogo con un trigger propio; tope de 1.000 sin archivar (D-086). 41 tests pgTAP nuevos (191 en total), con los casos 15, 18 (crear) y 28. Los detalles, en D-089. El flag `exercises` se deja para el PR 2.3.

- 2026-11-15 — Diseño de la Fase 2: decisiones D-069 a D-088 (catálogo de 120 ejercicios con una copia para cada negocio; rutinas por bloques con ciclos de 1 a 28 días; series una a una; plantillas que se copian a cada cliente; "Guardar cambios" de una vez; una rutina vigente por cliente; el cliente ve su rutina en lectura), la lista de los 18 PR en 5 lotes en `docs/PROMPTS.md` §6, la biblioteca y las rutinas de ejemplo en `docs/referencia/`, P-04 cerrado y P-02 provisional. Solo documentación: sin código ni migraciones. Queda pendiente que el propietario apruebe el cambio de ARQUITECTURA §8.
- 2026-11-14 — Fase 1 fusionada en `main`: los 18 PR (del 4 al 21), en orden y con "Squash and merge", por un agente con el visto bueno del propietario (D-068). En cada uno se comprobó que `main` quedaba con el contenido exacto de la rama. Dos tropiezos, ninguno del código: un test de una rama intermedia (`JoinAfterSignup`) que a veces falla por lentitud y pasó al repetirlo, y un fallo de Docker en el CI de GitHub que pasó al relanzarlo.
- 2026-11-14 — PR 1.17 (staging, terminado): proyecto `athlete-core-staging` en Fráncfort, plan gratuito, con las 7 migraciones, los datos inventados y los 150 tests pgTAP en verde. Emails por Resend desde `no-reply@athlete-core.com` (dominio en Cloudflare, con SPF, DKIM y DMARC). Probado por el propietario: registro y recuperar la contraseña con emails de verdad, en Gmail y en Outlook, sin caer en spam. El tope de intentos cuenta la IP real de cada conexión (D-052): no hizo falta ninguna migración. D-063 revisada: sin cambios. Guía corregida: Resend va antes que `config push`, y los tests en staging piden la contraseña de la base de datos. Cerrado P-01. Los agentes fusionan con el visto bueno del propietario (D-068).
- 2026-11-14 — PR 1.17 (staging, preparado): guía paso a paso en `supabase/README.md` (crear el proyecto en la UE, aplicar migraciones y datos inventados, configurar las cuentas con `config push`, conectar Resend, probar y reanudar si se pausa); las variables de staging en `.env.example`; `npm run dev:staging`. Comprobado en la CLI de Supabase 3.1 que los comandos de la guía existen. Falta seguirla con el propietario: necesita el dominio y las cuentas.
- 2026-11-14 — PR 1.16 (logo): en "Marca", subir, cambiar y quitar el logo (PNG, JPG o WebP de 2 MB como máximo), con vista previa antes de guardar. Se ve en la cabecera, el selector, "Mis espacios", la vista previa del código y el registro con marca; sin logo, o si no carga, las iniciales. Migración 7: espacio `logos` en Storage (público; solo el dueño escribe en la carpeta de su negocio; el propio Storage rechaza otros formatos y más de 2 MB), `set_logo` y `remove_logo`. 19 tests pgTAP nuevos (150 en total). El test de humo del idioma pasa a hacerse sin sesión: con sesión cambiaba el idioma de la cuenta de `coach.iron` y otro test que entraba a la vez la veía en español.
- 2026-11-14 — PR 1.15 (marca): "Marca" en los ajustes del coach, solo para el dueño: nombre del negocio (cambia también el de la marca), color principal y de acento (12 de la paleta o uno propio, escrito o con la rueda de colores), modo claro u oscuro, una vista previa que cambia antes de guardar y "Volver a los colores de ATHLETE CORE". Migración 6 con `update_brand`, que valida cada dato; `name` y `branding` ya no se cambian a mano (D-067). 14 tests pgTAP nuevos (131 en total).
- 2026-11-14 — PR 1.14 (espacios): con varios espacios y ninguno elegido en el dispositivo, el selector `/select` (primero el negocio propio, cada uno con su distintivo y "Coach" o "Cliente"); el elegido se recuerda en el dispositivo y se olvida al cerrar sesión (D-066). "Mis espacios" en el perfil y en los ajustes: cambiar de espacio, "Añadir un coach con código" y "Crear mi negocio". Al unirse a un coach o crear el negocio se entra en el espacio nuevo sin pasar un momento por la bienvenida (antes pasaba, y un test fallaba de vez en cuando por eso). `coach.iron@example.com` ve ahora el selector al entrar.
- 2026-11-14 — PR 1.13 (perfil y cuenta): "Perfil" en el menú del cliente y "Mi cuenta" en los Ajustes del coach, con nombre (lo ve el coach en su lista), idioma (se guarda en la cuenta: al entrar en otro dispositivo, la app se pone en ese idioma, y los emails llegan en él), kilos o libras, el email (solo se ve), cambiar la contraseña (pide la actual salvo a quien entró con un código; cierra los demás dispositivos y llega un aviso por email), los textos legales y "Cerrar sesión", que sale de la cabecera. El cliente ve "Powered by ATHLETE CORE". En el seed, todos los usuarios tienen la cuenta en inglés (lo esperan los tests) salvo carla, en español.
- 2026-11-14 — PR 1.12 (crear negocio): "¿Eres coach?" lleva al registro y, al confirmar, a crear el negocio (nombre y condiciones para coaches, en borrador); el coach llega a su zona con la marca de ATHLETE CORE y su nombre, y una tarjeta de primeros pasos que desaparece con su primer cliente. "Ajustes" en el menú del coach (de momento, vacío). Los tests unitarios esperan 3 segundos en vez de 1 (fallaban por lentitud con todos a la vez).
- 2026-11-14 — PR 1.11 (bajas): ficha del cliente con "Dar de baja" (con confirmación) y "Reactivar" (avisa si el plan está lleno); el cliente dado de baja ve "Ya no tienes acceso a …" con la marca de la plataforma y tres salidas; los espacios salen de `my_spaces` y se piden otra vez cada vez que se vuelve a la app, así una baja se nota con la app abierta.
- 2026-11-14 — PR 1.10 (módulo `clients`): el primer módulo del producto. `/coach/clients` con pestañas "Activos" y "Dados de baja", buscador, plazas del plan con aviso de plan lleno, etiqueta "Nuevo" y la tarjeta del código (copiar, compartir el enlace y regenerar con confirmación, solo el dueño). Flag `clients` en una migración. La lista de miembros, el código y el plan, en `core/tenancy`. Variable opcional `VITE_PUBLIC_APP_URL` para los enlaces.
- 2026-11-14 — PR 1.9b (unirse al crear la cuenta): el código se recuerda 7 días mientras se crea y se confirma la cuenta; esas pantallas se ven con la marca del coach; al terminar, el alta se hace sola; "/" retoma un alta a medias; cerrar sesión olvida el código.
- 2026-11-14 — PR 1.9a (unirse con código): primera pantalla `/start`; `/join?code=…` con la vista previa del coach pintada con su marca, con sesión y sin ella; "Unirme" con un mensaje para cada caso de D-054; `/welcome` con el código y "Crear mi negocio" (aviso "Disponible pronto" hasta el PR 1.12). En el PR 1.8, topes más altos por conexión para el wifi de un gimnasio (D-065).
- 2026-11-14 — PR 1.8 (base de datos): códigos de 8 caracteres sin los que se confunden; vista previa sin sesión; unirse con un resultado por caso y sin reactivar a los dados de baja; tope de 10 códigos equivocados; dar de baja y reactivar solo por función (comprueba el plan); `my_spaces`; `create_tenant` con condiciones para coaches y marca inicial. Seed con plan lleno, una coach que es también clienta y un cliente dado de baja. 117 tests pgTAP.
- 2026-11-14 — PR 1.7 (registro): `/signup` con nombre, email, contraseña y la casilla de los términos; `/verify` con el código; al confirmar vale siempre la última contraseña (D-043, con test de extremo a extremo); avisos de cuenta que ya existe o pendiente; textos legales en borrador; unidad de peso inicial según el dispositivo (D-058).
- 2026-11-14 — PR 1.6 (códigos por email): `/reset-password` (email, código y contraseña nueva; cierra las demás sesiones) y `/login/code` (entrar sin contraseña). Piezas comunes `EmailStep`, `CodeStep` y `NewPasswordStep`; "Enviar otro código" a los 60 segundos; tests de extremo a extremo que leen el código real de la bandeja local.
- 2026-11-14 — PR 1.5 (flags reales): `core/flags` lee `tenant_effective_features` del espacio activo; el módulo de ejemplo se monta en desarrollo sin flag. El router se crea una sola vez con todas las rutas y cada módulo va detrás de su flag (`ModuleGate`); la tenancy y los flags ya no ocultan las pantallas mientras cargan, esperan las guardas (`RequireProfile`, `RequireFlags`). Así una pantalla a medias no pierde lo escrito al cambiar la sesión o el espacio. Cerrar sesión ya no da error si falla el aviso al servidor: la sesión del dispositivo se borra antes.
- 2026-11-14 — PR 1.4 (tenancy real): `core/tenancy` lee los espacios del usuario de la base de datos, la marca del negocio se aplica al tema, guardas por rol (`RequireProfile`) en `/coach`, `/client` y `/welcome`, "/" lleva a cada uno a su sitio. Desaparecen los datos de ejemplo de tenancy y la barra de desarrollo.
- 2026-11-14 — PR 1.3 (sesión y login): `core/auth` con la sesión guardada en el dispositivo, `/login` con los mensajes de D-043, guardas `RequireAuth` y `RequireGuest`, cerrar sesión, aviso de sesión caducada, cierre a los 30 días sin uso, franja "Sin conexión", variables de Supabase obligatorias y tests de extremo a extremo contra Supabase local.
- 2026-11-14 — PR 1.2 (base de datos: cuentas y emails): confirmar el email es obligatorio, con código de 6 dígitos; las 4 plantillas de email en dos idiomas; el perfil nace con los datos del registro; `accept_terms`; `email_status` con tope de intentos; 24 tests pgTAP nuevos (77 en total).
- 2026-11-14 — Diseño de la Fase 1: decisiones D-036 a D-064 (primero el código del coach y después la cuenta, email verificado con código de 6 dígitos, dar de baja a un cliente, marca, perfil, protección de datos mínima y plan gratuito de Supabase), la lista de los 16 PR en `docs/PROMPTS.md` §5, P-09 y P-11 cerrados, D-035 completada, y ARQUITECTURA §7, §8 y §10 y el glosario de AGENTS.md actualizados con la aprobación del propietario.
- 2026-11-13 — PR 1.1 (base de datos): Supabase local con los comandos `db:*`, primera migración desde `esquema-base.sql` con privilegios por defecto cerrados (D-032), 53 tests pgTAP, seed con 2 coaches y 5 clientes, tipos generados y job "Base de datos" en el CI.
- 2026-11-13 — Fase 0 terminada: proyecto base, estructura de carpetas, calidad (ESLint con fronteras, Prettier, hooks de Git), `core/` mínimo con datos de ejemplo, carcasas de coach y de cliente, módulo `_template`, tests (Vitest y Playwright), `supabase init`, Capacitor y CI. Versiones y decisiones en `docs/DECISIONES.md` (D-021 a D-031).
- 2026-11-12 — Nombre de la app decidido: ATHLETE CORE (DECISIONES D-021).

- 2026-11-12 — Añadido `CONTEXTO.md` (resumen para cada chat nuevo) y la forma de trabajar con chats (`EMPEZAR-AQUI.md` Parte 3, `docs/PROMPTS.md` §0).
- 2026-11-12 — Kit inicial: reglas, arquitectura, guía de Git y esquema base de referencia.
