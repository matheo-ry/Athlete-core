# Red de seguridad entre clientes del mismo negocio

Fecha: 2026-12-21 · Rama `test/aislamiento-entre-clientes` · Zona protegida `supabase/` (solo un test).

## Qué cambió

`supabase/tests/51_client_isolation_sweep.test.sql`: un coach y dos clientes. C2 intenta leer, insertar, cambiar, borrar y colgarse filas de C1 (y de lo que es solo del coach, plantillas incluidas) en todas las tablas con `tenant_id` y en `profiles`, llama a las funciones que reciben el negocio con los identificadores de C1, y prueba `sync_workout` con piezas de C1 dentro de un entreno propio.

**No salió ninguna fuga.** Se comprobó que las caza metiendo políticas, funciones y una tabla abiertas en una copia.

## Lo que debe saber el siguiente

- Tabla nueva con `tenant_id`: clasifícala en «Clasificación» (de qué cliente es o si es solo del coach) y añade su fila de C1; si no, falla.
- Lectura compartida a propósito: `tenant_features`. Los ejercicios solo los lee un cliente si están en sus rutinas; la marca (`tenants`) no lleva `tenant_id` y queda fuera.
- Función que contesta algo sobre quien llama: va en `own_answers` con su motivo.

## Decisiones (decididas por Claude por delegación)

- **D-aisla-3** · Del registro de auditoría se protege todo lo que no firme C2: sus propias acciones sí anotan.

## Deuda

- No prueba el aislamiento con un cliente dado de baja o en pausa como atacante.
