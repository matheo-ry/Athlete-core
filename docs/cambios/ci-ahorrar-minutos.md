# CI — gastar menos minutos de Actions

- **Fecha:** 2026-11-30
- **PR:** #123 (rama `ci/ahorrar-minutos`)

## Qué cambió

`.github/workflows/ci.yml` (zona protegida; lo pidió expresamente el propietario) pasa de 3 jobs en paralelo a: un job mínimo `changes` que mira qué archivos cambian, `check` (siempre) y `database-e2e`, que junta la base de datos y los e2e y se salta si el cambio es solo documentación. Además, `node_modules` se guarda en caché y el `npm ci` solo se ejecuta si cambia `package-lock.json`.

## Estimación de minutos

GitHub factura cada job redondeando **hacia arriba al minuto**. Medido en la ejecución 46324230910 (push a `main`, 2026-11-29):

Medido después en el propio PR #123 (ejecución 46326074262, con la caché de `node_modules` caliente) y en el PR de prueba #125 (solo un `.md`, ejecución 46326426811, con la caché fría):

| Job | Antes (real → facturado) | Después (real → facturado) |
|---|---|---|
| Qué ha cambiado | — | 4 s → 1 |
| npm run check | 3 min 34 s → 4 | 2 min 19 s → 3 (sin `npm ci`) |
| Base de datos | 2 min 9 s → 3 | dentro del siguiente |
| Tests de flujos completos | 7 min 34 s → 8 | 6 min 30 s → 7 (incluye RLS y tipos) |
| **Total por ejecución que toca código** | **15** | **11** (12-13 con la caché fría) |
| **Total por ejecución solo de docs** | **15** | **4** (5 con la caché fría: el #125 tardó 4 min en `check`) |

El tiempo de espera hasta tener el resultado baja de ~8 a ~6,5 min: `check` y `database-e2e` siguen en paralelo. Con la caché fría (primera ejecución de cada PR antes de que `main` tenga caché, o tras cambiar `package-lock.json`) se vuelve a pagar el `npm ci` (~1 min por job). Los PR leen la caché de `main`, así que tras fusionar este PR lo normal es caché caliente.

## Decisiones

### D-ci-ahorrar-minutos-1 · Filtro de rutas sin acciones de terceros
- **Decisión:** el job `changes` pide la lista de archivos a la API de GitHub con `gh` (ya viene en el runner) en lugar de usar `dorny/paths-filter`. Es "solo docs" si **todos** los archivos están en `docs/` o terminan en `.md`. Si la API falla, no hay archivos o hay demasiados (3000 en un PR, 300 en un push), se ejecuta todo.
- **Por qué:** cero dependencias nuevas y cero código de terceros con acceso al repositorio. El filtro es de lista blanca (lo que no es claramente documentación cuenta como código), así que nunca se salta una comprobación por error. `check` se ejecuta siempre porque Prettier también revisa los `.md` y `modules.test.ts` exige el `README.md` de cada módulo.
- **Revisar si:** se añaden más carpetas que no afectan a la app (por ejemplo, fichas de tienda) y se quiere ahorrar también ahí.

### D-ci-ahorrar-minutos-2 · Base de datos y e2e en un solo job
- **Decisión:** se arranca Supabase local una vez y, en orden, se ejecutan los tests de RLS (pgTAP), la comprobación de tipos y después los e2e.
- **Por qué:** los dos jobs instalaban dependencias y arrancaban Postgres con las mismas migraciones; ahora se hace una vez. Como los pasos van en orden, los e2e solo corren si pasan las migraciones, RLS y los tipos. Los tests pgTAP terminan todos en `rollback`, así que no ensucian los datos de los e2e.
- **Sustituye a:** los jobs separados `database` y `e2e` del PR 3.1b.

### D-ci-ahorrar-minutos-3 · Los e2e no esperan a `check`
- **Decisión:** `database-e2e` corre en paralelo con `check`, no detrás.
- **Por qué:** el hook `pre-push` ya ejecuta `npm run check` en local, así que `check` casi nunca falla en el CI y esperar a que termine solo añadiría ~3 min de espera a cada PR sin ahorrar minutos en la práctica.
- **Revisar si:** `check` empieza a fallar a menudo en el CI.

### D-ci-ahorrar-minutos-4 · Caché de `node_modules` con `actions/cache@v6`
- **Decisión:** se guarda `node_modules` con la clave sistema + versión de Node + hash de `package-lock.json`, y se salta `npm ci` si hay acierto. Sustituye a `cache: npm` de `setup-node` (que solo guardaba `~/.npm` y no evitaba la instalación).
- **Por qué:** `npm ci` costaba ~1 min en cada job. `actions/cache` es una acción oficial de GitHub, fijada por versión mayor como el resto. La caché de un PR solo la ven ese PR y sus reejecuciones; `main` no puede leerla, así que un PR no puede envenenar la caché de `main`.

## Lo que debe saber el siguiente

- El check del job pesado ahora se llama **"Base de datos y flujos completos"**. Si algún día se activa la protección de ramas con checks obligatorios, hay que marcar ese nombre (y "npm run check"). Un job saltado por `if` cuenta como correcto para los checks obligatorios.
- No se guardan en caché las imágenes Docker de Supabase: son varios GB, la caché de Actions tiene 10 GB por repositorio y `docker load` tarda casi lo mismo que la descarga.
- Si se añade un paso al job pesado que no necesita Supabase, va antes de "Arrancar Supabase local" para que falle pronto.

## Deuda

- Los navegadores de Playwright se descargan en cada ejecución (~15 s). Se podrían guardar en caché, pero `--with-deps` instala paquetes del sistema igualmente; el ahorro no llega a un minuto facturado.
