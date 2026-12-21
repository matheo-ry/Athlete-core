# Test inestable de TrainingSection

- **Fecha:** 2026-12-21
- **Rama:** `fix/test-training-estable`

"si fallan los ajustes, avisa y deja reintentar…" fallaba a veces con "multiple elements Try again". Causa (medida: tras esperar, hay 2 botones "Reintentar"): el test hace fallar `getSettings` para todo el negocio y otra sección de Ajustes lee los mismos ajustes y también enseña su propio aviso de error con su botón. Cada sección avisa de lo suyo: no es un defecto de la pantalla. Según la rapidez de cada consulta, el segundo botón llegaba antes o después de la búsqueda.

Arreglo (solo el test): se busca el aviso y el botón dentro de la tarjeta "Entrenamiento" (`within`). El test sigue entero. Repetido 20 veces seguidas: 20/20 verdes.
