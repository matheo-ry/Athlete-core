# public

Archivos estáticos que se sirven tal cual, sin pasar por la compilación: el icono de la pestaña y, más adelante, el manifest de la app y sus iconos.

- **Qué va aquí:** archivos que deben tener una dirección fija (`/favicon.svg`).
- **Qué no va aquí:** imágenes que usa un componente (se importan desde `src/`) ni logos de coaches (van a Storage, por tenant).
- **`_redirects` y `_headers`:** los lee Cloudflare Pages al publicar (PR 4.2). `_redirects` sirve `index.html` en cualquier ruta para que recargar no dé 404; `_headers` pone las cabeceras de seguridad y la caché. Los comprueba `scripts/cloudflare-pages.test.mjs`. Guía: `docs/referencia/guia-cloudflare-pages.md`.
