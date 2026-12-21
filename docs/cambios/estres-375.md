# A 375 px con nombres y notas larguísimos

- **Fecha:** 2026-12-21
- **Rama:** `test/estres-375`

`e2e/narrow-stress.spec.ts` recorre en español las pantallas y diálogos principales de coach y cliente con los nombres y notas más largos que admite la base (`e2e/stress-data.ts`).

## Qué estaba roto

- Un nombre sin espacios (rutina, día, ejercicio, cliente) ensanchaba la pantalla del cliente (hasta 1000 px) y el diálogo de asignar rutina.
- Con la pestaña activa de nombre largo ("Mis entrenos"), la barra inferior podía sacar "Perfil" fuera: ahora la etiqueta activa se recorta con "…" (lo vio el CI, con otra fuente).

## Decisiones

- **D-375-3** · Se arregla en la base (`src/index.css`): `overflow-wrap: anywhere` en `body`, y `break-word` en los botones para no partir sus etiquetas. Se quitan las clases `break-words` sueltas, que lo anulaban.
- **D-375-4** · La comprobación solo perdona lo que se sale dentro de un `overflow-x-auto`: antes un diálogo con scroll vertical escondía los cortes.

## Lo que debe saber el siguiente

- No hace falta `break-words` en un texto nuevo; si se usa, impide encoger la caja flex que lo contiene.
