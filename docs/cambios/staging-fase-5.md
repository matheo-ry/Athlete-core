# 5.12 — Staging: migraciones de la Fase 5

- **Fecha:** 2026-12-06
- **PR:** rama `docs/staging-fase-5` (solo documentación)
- **Estado:** **no aplicado.** Queda como tarea del propietario (P4-4 y P5-5), de una sola vez. Producción no se ha tocado.

## Qué pasó

La CLI de Supabase del ordenador ve un solo proyecto, `athlete-core-staging` (ref `udlqahiitcjsnldypqal`), y está enlazado. Se hizo `supabase db push --linked --dry-run` (no cambia nada) y salieron **10 migraciones pendientes**. No se aplicó nada: el bloque 5.12 manda parar sin la contraseña de la base de datos (no hay `SUPABASE_DB_PASSWORD`), porque sin ella los tests no se pueden pasar y no se debe dejar staging a medias.

Este PR solo deja escritos los comandos y lo que tiene que salir.

## Migraciones pendientes en staging

En este orden. Con ellas, staging queda al día con `main`:

| Migración | PR | Qué hace |
|---|---|---|
| `20261124100000_workout_note.sql` | 3.10b | Nota final del entreno |
| `20261125100000_warmup_sets.sql` | 3.19 | Series de calentamiento |
| `20261129100000_leave_and_purge_client.sql` | 4.3a | `leave_coach` y `purge_client_data` |
| `20261129110000_delete_account_and_export.sql` | 4.3b | `delete_my_account` y `export_my_data` |
| `20261130100000_fix_delete_account.sql` | #132 | Arreglo de seguridad de `delete_my_account` |
| `20261130120000_plans_and_subscriptions.sql` | 5.1 | Precios en céntimos y suscripción del negocio |
| `20261130130000_tenant_status.sql` | 5.2 | El estado del negocio decide quién entra |
| `20261130140000_trials.sql` | 5.4 | Códigos de prueba y clientes en prueba |
| `20261130150000_billing_checkout_flag.sql` | 5.9 | Flag `billing_checkout` (apagado) |
| `20261206100000_purge_expired_trials.sql` | 5.5 | Borrado automático de pruebas (nace **apagado**) |

Si antes de aplicar se fusionan más migraciones (la del 5.14, por ejemplo, o las de la Fase 6), el `--dry-run` las enseñará también: se aplican todas, en orden.

## Pasos para el propietario (P4-4 y P5-5)

Desde la carpeta del repositorio, con `main` actualizado (`git pull`):

```powershell
npx supabase projects list
```

Tiene que salir **solo** `athlete-core-staging` con ref `udlqahiitcjsnldypqal`. Si sale otro, para.

```powershell
npx supabase link --project-ref udlqahiitcjsnldypqal
```

```powershell
npx supabase db push --remote --dry-run
```

Tienen que salir **las diez** migraciones de la tabla (más las que se hayan fusionado después) y ninguna más. En la línea `Target`, "production" es el nombre que Supabase da a la rama principal de cualquier proyecto: lo que cuenta es el ref de arriba.

```powershell
npx supabase db push --remote --yes
```

**No** se usa `--include-seed`: el seed ya está cargado en staging y el de ahora enciende cosas pensadas para local.

Para los tests hace falta la contraseña de la base de datos de staging, en una variable de la sesión (no en un archivo):

```powershell
$p = Read-Host "Contraseña de la base de datos" -AsSecureString
$env:SUPABASE_DB_PASSWORD = [System.Net.NetworkCredential]::new("", $p).Password
```

```powershell
npx supabase test db --remote
```

Tiene que acabar con **29 archivos** y `Result: PASS`.

## El borrado de pruebas queda apagado

El 5.5 nace apagado en cada entorno (D-5.5-1). Tras aplicar las migraciones, en staging **no se borra nada**. Encenderlo es opcional y solo en staging, con el OK de P5-D9 (que no cubre producción), desde el editor SQL del panel de staging:

```sql
select private.set_trial_purge(true);
```

Para comprobar que la tarea diaria existe:

```sql
select * from cron.job;
```

Si `pg_cron` no estuviera activo en staging, la migración no falla pero no hay tarea: se activa en **Database → Extensions**.

## Decisiones

### D-5.12-1 · Sin la contraseña, el PR solo documenta
- **Decisión:** el bloque pide parar si no hay sesión de la CLI o contraseña de la base de datos. Es lo que se hace.
- **Por qué:** aplicar sin poder comprobar con los tests dejaría staging en un estado que nadie ha verificado.

### D-5.12-2 · Sin `--include-seed`
- **Decisión:** el comando de §Pasos no lleva `--include-seed`.
- **Por qué:** staging ya tiene sus datos inventados; el seed actual incluye ajustes pensados para local, como encender el borrado de pruebas (D-5.5-1).

## Lo que debe saber el siguiente

- Cuando el propietario lo aplique, conviene un archivo `docs/cambios/staging-fase-5-aplicado.md` con la salida del `--dry-run`, del `push` y el `Result: PASS`.
- Hasta entonces en staging fallan dejar, borrar y exportar, y no existe nada de la Fase 5 (códigos de prueba, "Plan y facturación").

## Deuda

Ninguna.
