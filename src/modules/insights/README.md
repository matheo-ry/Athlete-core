# insights — copiloto del coach (sin IA)

Resumen calculado de cada cliente en su ficha y avisos nuevos del radar de abandono (Fase 7, `docs/cambios/fase-7-diseno.md`). Todo se calcula en `model/` con lo que el coach ya lee con su sesión: sin tablas ni funciones nuevas (D-fase7-5).

- **Flag:** `insights`, tipo `kill_switch`, encendido para todos (D-fase7-4). Apagado: no hay pestaña "Resumen" y los avisos son los de siempre.
- **Perfil:** solo coach. Sin rutas ni menú; aportará una pestaña a la ficha del cliente (PR 7.5).
- **Depende de** `programs`, `workouts`, `progress` y `exercises`, solo por su `index.ts`. Nadie depende de `insights` (D-fase7-14).
- **Hoy (PR 7.1):** solo el esqueleto. La lógica llega en el 7.4 y la pestaña en el 7.5.
