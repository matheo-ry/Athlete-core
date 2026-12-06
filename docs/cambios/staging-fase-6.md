# 6.12 — Staging: migraciones de la Fase 6 (y del 5.17) pendientes

- **Fecha:** 2026-12-06
- **PR:** rama `docs/staging-fase-6` (solo documentación)
- **Estado:** **no aplicado.** Es tarea del propietario y solo después de su OK (P6-3). Producción no se ha tocado. Aquí no se ha ejecutado nada contra staging.

## Qué es esto

Continuación de `staging-fase-5.md`. Aquel documento listaba 10 migraciones pendientes en staging; desde entonces `main` ha ganado más, y la Fase 6 añade cuatro PR de base de datos que **siguen abiertos** hasta el OK del propietario (D-fase6-5). Este archivo dice qué migraciones quedarán por aplicar cuando todo eso se fusione, en qué orden y con qué comandos.

Los números de abajo se han leído con `gh pr list` y `git ls-tree` el 2026-12-06. Si cambian, manda el `--dry-run` (paso 3): lo que enseñe ese comando es la verdad.

## PR abiertos (en el orden de la pila)

| PR | Tarea | Rama → base | Migración | Estado |
|---|---|---|---|---|
| [159](https://github.com/matheo-ry/Athlete-core/pull/159) | 5.17 | `db/negocio-cancelado` → `main` | `20261206150000_purge_canceled_tenants.sql` | Abierto: **borra negocios enteros**, sin deshacer (D-148). OK del propietario. |
| [163](https://github.com/matheo-ry/Athlete-core/pull/163) | 6.5 | `db/pase-amigo` → `main` | `20261207100000_friend_pass.sql` | Abierto, crítico (permisos de acceso). Espera P6-3. |
| [164](https://github.com/matheo-ry/Athlete-core/pull/164) | 6.6 | `db/embajadores` → `db/pase-amigo` | `20261207110000_referrals_and_credit_ledger.sql` | Abierto, crítico (libro de saldo). Espera P6-3. |
| [165](https://github.com/matheo-ry/Athlete-core/pull/165) | 6.8 | `db/cobros-clientes` → `db/embajadores` | `20261207120000_client_payments.sql` | Abierto, crítico (pagos y acceso). Espera P6-3. |
| [166](https://github.com/matheo-ry/Athlete-core/pull/166) | 6.7 | `feat/pase-y-embajadores` → `db/embajadores` | ninguna (solo pantallas) | Abierto, apilado. Se fusiona después del 6.5 y el 6.6. |
| [168](https://github.com/matheo-ry/Athlete-core/pull/168) | 6.9 | `feat/cobros-clientes` → `db/cobros-clientes` | ninguna (solo pantallas) | Abierto, apilado sobre el 6.8. Crítico (acceso). Espera P6-3. |

Las ramas de 6.6 y 6.8 salen de la anterior: cada PR contiene también las migraciones de los de abajo hasta que estos se fusionen. Se fusionan **en este orden**: 6.5 → 6.6 → 6.7 → 6.8 → 6.9 (D-fase6-4), y el 5.17 cuando el propietario lo diga, sin depender de los demás.

## Migraciones que quedarán pendientes en staging

En este orden (el de las marcas de tiempo, que es el que aplica la CLI).

**Lo que `staging-fase-5.md` ya listaba** (las 10 primeras, `20261124100000` a `20261206100000`): se aplican igual, no se repiten aquí.

**Lo que ya está en `main` y se añadió después de aquel documento:**

| Migración | PR | Qué hace |
|---|---|---|
| `20261206110000_real_plans_and_prices.sql` | Fase 5 | Planes y precios reales |
| `20261206120000_billing_provider_functions.sql` | Fase 5 | Funciones que llamará el proveedor de pagos |
| `20261206130000_billing_portal.sql` | Fase 5 | Portal de facturación |
| `20261206140000_trial_purge_followups.sql` | Fase 5 | Ajustes del borrado de pruebas |
| `20261206160000_billing_hardening.sql` | Fase 5 | Endurecimiento de facturación |

**Lo de los PR abiertos** (solo cuando se fusionen):

| Migración | PR | Qué hace | Flag / ajuste (nace apagado) |
|---|---|---|---|
| `20261206150000_purge_canceled_tenants.sql` | 5.17 (159) | `canceled_at`, y funciones para borrar a mano los negocios cancelados hace más de 90 días. **No se programa con `pg_cron`.** | — |
| `20261207100000_friend_pass.sql` | 6.5 (163) | Pase de 7 días para un amigo y @usuario del coach | flag `friend_pass` + ajuste `tenants.friend_pass_enabled` |
| `20261207110000_referrals_and_credit_ledger.sql` | 6.6 (164) | Coaches embajadores y libro de saldo | flag `coach_referrals` |
| `20261207120000_client_payments.sql` | 6.8 (165) | Cuotas de los clientes y estado de pago | flag `client_payments` + ajuste `client_payments_block_unpaid` |

El 5.17 tiene una marca (`…150000`) **anterior** a `20261206160000_billing_hardening.sql`, que ya está en `main`. Si staging ya tuviera aplicada la `…160000` cuando se fusione el 5.17, la CLI la rechaza por estar «fuera de orden» y hace falta `--include-all` (paso 3 y 4). Si se aplica todo de una vez, no hace falta.

## Aviso: antes de fusionar cada PR abierto (D-fase6-4)

Cada PR abierto **debe actualizarse desde `main` antes de fusionarse** (merge, sin `push --force`) y, además:

1. **Reescribir las funciones que redefine** a partir de la última versión fusionada. Renombrar la migración no basta. Varias funciones se redefinen en más de un PR de esta pila: `purge_member_data` y `export_my_data` (6.5, 6.6 y 6.8). Además cada una toca las suyas: `create_trial_invite`, `preview_invite` y `join_tenant_with_code` (6.5) e `is_member`, `my_spaces` y `private.friend_pass_inviter_ok` (6.8; esta última también la redefine el 6.5), que pueden chocar con lo que se fusione antes en `main`. Git no avisa del choque: la última migración fusionada deshace a la otra sin que nadie lo vea.
2. Poner una marca de tiempo **posterior** a la última migración de `main`.
3. Regenerar los tipos (`database.types.ts`).
4. Que pasen **todos** los pgTAP.

Esto vale también para el 5.17 (PR 159).

## Pasos para el propietario (solo tras el OK P6-3)

Desde la carpeta del repositorio, con `main` actualizado y los PR que toquen ya fusionados:

```powershell
git pull
```

**1.** Tiene que salir **solo** `athlete-core-staging` (ref `udlqahiitcjsnldypqal`). Si sale otro, para.

```powershell
npx supabase projects list
```

**2.** Enlazar con staging.

```powershell
npx supabase link --project-ref udlqahiitcjsnldypqal
```

**3.** Simulación. No cambia nada. Tienen que salir las migraciones de las tablas de arriba y ninguna más. En la línea `Target`, «production» es el nombre que Supabase da a la rama principal de cualquier proyecto: lo que cuenta es el ref.

```powershell
npx supabase db push --remote --dry-run
```

Si dice que hay una migración anterior a la última aplicada (caso del 5.17), repetir con:

```powershell
npx supabase db push --remote --dry-run --include-all
```

**4.** Aplicar.

```powershell
npx supabase db push --remote --yes
```

(o con `--include-all` si el paso 3 lo pidió). **Nunca** `--include-seed`: el seed ya está cargado en staging y enciende cosas pensadas para local.

**5.** Contraseña de la base de datos, en una variable de la sesión (no en un archivo):

```powershell
$p = Read-Host "Contraseña de la base de datos" -AsSecureString
$env:SUPABASE_DB_PASSWORD = [System.Net.NetworkCredential]::new("", $p).Password
```

**6.** Tests de base de datos. Tiene que acabar en `Result: PASS`, y el número de archivos tiene que coincidir con los de `supabase/tests/` del `main` que se ha aplicado (`staging-fase-5.md` esperaba 29; la pila añade al menos tres: 37, 38 y 39).

```powershell
npx supabase test db --remote
```

## Qué hacer con cada flag

Todos nacen **apagados** y sin filas en `tenant_features`: no valen para nadie. No se enciende nada por defecto.

| Flag | Qué hacer en staging | Condición |
|---|---|---|
| `friend_pass` | Nada hasta que se pruebe. Para probar con un negocio inventado, `insert into public.tenant_features (tenant_id, feature_key, enabled) values ('<tenant>', 'friend_pass', true)` en el editor SQL, y el coach activa su interruptor en Ajustes → Compartir. | Exige el borrado automático **activo** en ese entorno (`select private.set_trial_purge(true);`, ver `staging-fase-5.md`): sin él `create_friend_pass` rechaza el pase (D-fase6-8). |
| `coach_referrals` | Igual que arriba, con `coach_referrals`. Sin proveedor de pagos conectado el saldo no se mueve (los apuntes los hará el 6.14). | Un negocio solo tiene código cuando está de pago. |
| `client_payments` | **No encender** hasta que exista el 6.14 (cuentas conectadas): sin él no hay cobros reales y el ajuste `client_payments_block_unpaid` no debe activarse. | Con flag y ajuste encendidos, un cliente con la cuota impagada deja de entrar (D-fase6-18). |

`purge_canceled_tenants` (5.17) no tiene flag: se ejecuta a mano, en seco primero (`select * from private.canceled_tenants_to_purge();`). En staging no hace falta ejecutarlo.

## Lo que debe saber el siguiente

- Cuando el propietario lo aplique, conviene un archivo `docs/cambios/staging-fase-6-aplicado.md` con la salida del `--dry-run`, del `push` y el `Result: PASS`.
- Hasta entonces, en staging no existen el pase, los embajadores, los cobros de clientes ni el borrado de negocios cancelados, y las pantallas del 6.7 se quedan sin datos que mostrar (con los flags apagados no aparecen).
- Ni este PR ni este documento aplican nada. La lista de PR cambia: volver a leer `gh pr list` antes de ejecutar.

## Decisiones

### D-6.12-1 · Documento aparte del de la Fase 5
- **Decisión:** `staging-fase-5.md` no se edita (una vez fusionado no se toca, D-153); este archivo lo continúa.
- **Por qué:** dos PR en paralelo no deben editar el mismo documento.

## Deuda

Ninguna.
