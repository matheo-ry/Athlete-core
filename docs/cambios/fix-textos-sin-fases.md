# Textos sin fases ni jerga interna

Fecha: 2026-12-21 · Rama `fix/textos-sin-fases`

## Qué cambió

- La ficha del cliente, sin pestañas (con las funciones apagadas), enseñaba «…aparecerán aquí en las próximas fases». Se quita esa tarjeta y la clave `clients.detail.comingTabs` (es y en): no aportaba nada.
- Test nuevo `src/test/no-internal-jargon.test.ts`: falla si un texto de i18n menciona «Fase N», «próximas fases», una decisión `D-…` o un `PR N`.

## Lo que se revisó en los demás textos

No hay más menciones a fases, decisiones, PR ni nombres internos. Se dejan «piloto»/«fase piloto» en los textos legales (lo dicen a propósito y son del abogado) y el texto de `_template`, que no sale en la app publicada.

## Además

`e2e/a11y-public-dialogs.spec.ts` fallaba a veces en CI en «elegir espacio» (contraste 4,47): la segunda ventana no desactivaba las animaciones y axe medía a medio fundido. Ahora llama a `prepare`.

## Deuda

- El test solo mira i18n: un texto escrito a mano en el código lo vigila la regla de oro 7, no este test.
