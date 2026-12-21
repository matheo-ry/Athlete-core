# Poner staging al día (guía única)

- **Fecha:** 2026-12-07
- **PR:** rama `docs/pulido-docs` (solo documentación)
- **Estado:** **no aplicado.** Lo hace el propietario (P4-4 y P5-5). Esta guía sustituye, para ejecutar, a `4.10-staging-fase-4.md`, `staging-fase-5.md` y `staging-fase-6.md`: esos archivos siguen explicando el porqué.

## Dónde está staging hoy

Staging (`athlete-core-staging`, ref `udlqahiitcjsnldypqal`) tiene aplicadas las migraciones **1 a 22** (`docs/cambios/staging-migracion-22.md`). `main` tiene **52**. Faltan **30** y los tests pasan de 20 a **50 archivos** (cifras verificadas el 2026-12-21, tras #265).

| Nº | Migración | Qué hace |
|---|---|---|
| 23 | `20261124100000_workout_note.sql` | Nota final del entreno |
| 24 | `20261125100000_warmup_sets.sql` | Series de calentamiento |
| 25 | `20261129100000_leave_and_purge_client.sql` | `leave_coach` y `purge_client_data` |
| 26 | `20261129110000_delete_account_and_export.sql` | `delete_my_account` y `export_my_data` |
| 27 | `20261130100000_fix_delete_account.sql` | Arreglo de seguridad de `delete_my_account` |
| 28 | `20261130120000_plans_and_subscriptions.sql` | Precios en céntimos y suscripción |
| 29 | `20261130130000_tenant_status.sql` | El estado del negocio decide quién entra |
| 30 | `20261130140000_trials.sql` | Códigos de prueba y clientes en prueba |
| 31 | `20261130150000_billing_checkout_flag.sql` | Flag `billing_checkout` (apagado) |
| 32 | `20261206100000_purge_expired_trials.sql` | Borrado de pruebas (**nace apagado**) |
| 33 | `20261206110000_real_plans_and_prices.sql` | Planes `free` 3, `starter` 15, `pro` 40, `studio` 100, `max` 500 y sus precios |
| 34 | `20261206120000_billing_provider_functions.sql` | Funciones que llaman las funciones Edge de cobro |
| 35 | `20261206130000_billing_portal.sql` | Portal de facturación |
| 36 | `20261206140000_trial_purge_followups.sql` | Ajustes del borrado de pruebas |
| 37 | `20261206160000_billing_hardening.sql` | Endurecimiento del cobro |
| 38 | `20261207100000_friend_pass.sql` | Pase de amigo (flag apagado) |
| 39 | `20261207110000_referrals_and_credit_ledger.sql` | Embajadores y saldo (flag apagado) |
| 40 | `20261207120000_client_payments.sql` | Cuotas de los clientes (flag apagado) |
| 41 | `20261207130000_purge_canceled_tenants.sql` | Borrado de negocios cancelados (a mano) |
| 42 | `20261207140000_billing_hardening_2.sql` | Más endurecimiento del cobro |
| 43 | `20261208100000_insights_flag.sql` | Flag `insights` (Fase 7) |
| 44 | `20261208110000_audit_fixes_6_7.sql` | Auditoría: purga y cuotas |
| 45 | `20261208120000_clients_trained_before.sql` | Auditoría: «entrenaba antes» del radar |
| 46 | `20261208130000_sync_workout_audit.sql` | Auditoría: subir entrenos sin perder series ni entrenos en pausa |
| 47 | `20261208140000_discard_workout_paused.sql` | Auditoría: descartar con el acceso en pausa |
| 48 | `20261209110000_audit_reactivate_and_settings.sql` | Auditoría: reactivar en prueba y ajustes en SQL |
| 49 | `20261209120000_audit_account_and_consent.sql` | Auditoría: borrar cuenta con suscripción viva; salud de quien se va |
| 50 | `20261209130000_list_tenant_members.sql` | Auditoría: lista de miembros por páginas |
| 51 | `20261209140000_health_consent_own_row.sql` | Auditoría: el cliente dado de baja lee su consentimiento |
| 52 | `20261209150000_client_access_state.sql` | Auditoría: saber si un cliente está activo o en pausa (set-ups sin perderse) |

Si ya se fusionaron más migraciones, el `--dry-run` las enseña también: se aplican todas, en orden.

## Pasos (en PowerShell, desde la carpeta del repositorio)

**0.** Con `main` actualizado:

```powershell
git pull
```

**1.** Tiene que aparecer `athlete-core-staging` con ref `udlqahiitcjsnldypqal`. Puede haber más proyectos en la lista; lo que cuenta es que el que lleve la marca de «enlazado» sea ese ref. Si el enlazado es otro, para.

```powershell
npx supabase projects list
```

**2.** Enlazar:

```powershell
npx supabase link --project-ref udlqahiitcjsnldypqal
```

**3.** Simulación (no cambia nada). Tienen que salir las de la tabla (30 hoy; si `main` ha ganado más migraciones desde que se escribió esta guía, saldrán más y es normal) y ninguna que no esté en `supabase/migrations/`. En `Target`, «production» es solo el nombre que Supabase da a la rama principal de cualquier proyecto: lo que cuenta es el ref.

```powershell
npx supabase db push --remote --dry-run
```

**4.** Aplicar. **Nunca `--include-seed`**: el seed ya está cargado en staging y enciende cosas pensadas para local.

```powershell
npx supabase db push --remote --yes
```

**5.** Contraseña de la base de datos de staging, solo en la sesión (no en un archivo):

```powershell
$p = Read-Host "Contraseña de la base de datos" -AsSecureString
$env:SUPABASE_DB_PASSWORD = [System.Net.NetworkCredential]::new("", $p).Password
```

**6.** Tests. Tiene que acabar con **50 archivos** y `Result: PASS`:

```powershell
npx supabase test db --remote
```

**7.** Que `pg_cron` esté activo (Database → Extensions) y que exista la tarea del borrado:

```sql
select * from cron.job;
```

Si sale **vacío**, no lo arregles a mano: avisa a un agente. Significa que `pg_cron` no estaba disponible cuando se aplicó la migración de la tarea programada.

## Después, cuando se fusionen los PR abiertos de la Fase 6

Con el OK P6-3 y el 5.17, la lista crece en cuatro migraciones (5.17 `20261207130000`, 6.5 `…7100000`, 6.6 `…7110000`, 6.8 `…7120000`) y los tests en cuatro archivos (34, 37, 38 y 39: **39 archivos** en total). Los pasos son los mismos; si staging ya tenía la 37, el paso 3 y el 4 llevan `--include-all` porque el 5.17 es anterior en fecha. Detalle y flags: `docs/cambios/staging-fase-6.md`.

## Qué cambia en staging al terminar

- Funcionan dejar a un coach, borrar datos y exportar (migraciones 25 a 27).
- Existen la Fase 5 (códigos de prueba, «Plan y facturación», estado del negocio) y las funciones de cobro, sin cuentas ni claves: el cobro real sigue apagado (`billing_checkout`).
- **El borrado de pruebas queda apagado.** Encenderlo en staging es opcional y solo con el OK de P5-D9 (no cubre producción): `select private.set_trial_purge(true);` en el editor SQL de staging.
- Cuando acabes, apunta la salida del `--dry-run`, del `push` y el `Result: PASS` en `docs/cambios/staging-al-dia-aplicado.md`.

## Si algo falla

- «Cannot connect»: staging está pausado (plan gratuito, D-063). **Restore project** en el panel.
- El `--dry-run` enseña más o menos de 30: para y avisa; no apliques.
- Un test falla: no sigas ni lo tapes. Copia la salida y avisa.

## Decisiones

### D-staging-al-dia-1 · Una guía para ejecutar, tres para entender
- **Decisión:** esta guía reúne las cifras de hoy (15 migraciones, 35 archivos de tests) y los tres archivos anteriores no se editan (D-153).
- **Por qué:** el propietario tenía que juntar tres documentos con cifras de momentos distintos.
