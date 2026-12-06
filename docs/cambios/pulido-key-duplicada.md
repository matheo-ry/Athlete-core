# Aviso de React «two children with the same key» en Ajustes del coach

- **Fecha:** 2026-12-07
- **PR:** rama `fix/key-duplicada`

## Qué cambió

`CoachSettingsPage` pintaba tres secciones del dueño (`BrandSection`, `TrainingSection` y `ContactSection`) con la misma clave, `key={tenant.id}`. Son hermanas, así que React avisaba «Encountered two children with the same key» (se veía en los e2e). Cada una lleva ahora su clave (`brand-…`, `training-…`, `contact-…`). Se conserva el motivo de la clave: que cambiar de negocio reinicie el formulario.

## Decisiones

Ninguna.

## Lo que debe saber el siguiente

- Test nuevo (`CoachSettingsPage.test.tsx`): falla si React vuelve a avisar de una clave duplicada en esa página. Comprobado: sin el arreglo, falla.
- Otros `key={tenant.id}` del código (`TrialCodeCard` en la lista de clientes) no tienen hermanos con la misma clave.

## Deuda

Ninguna.
