# Singular y plural en los textos con número

- **Fecha:** 2026-12-21
- **Rama:** `fix/plurales-con-count`

"Entrena cada 1 días" y parecidos ya salen en singular: claves `_one`/`_other` en es y en, y el código pasa `count`.

## Decisiones

- **D-plurales-1** · "Entrena cada X días (antes, cada Y)" lleva dos números: cada tramo es una clave aparte (`programs.home.everyDays`).
- **D-plurales-2** · `src/test/plural-forms.test.ts` exige plural a las variables de su lista `NUMERIC_VARIABLES` y que las llamadas `t('clave', …)` pasen `count`. Las excepciones van, con motivo, en `NO_PLURAL_NEEDED`.

## Lo que debe saber el siguiente

- Un texto nuevo con número: `_one` y `_other`, y `count` al llamar. Si la variable es nueva, apúntala en la lista.
- "set-ups" en los textos legales queda anotado en `docs/referencia/paquete-abogado.md` (pregunta 28).

## Deuda

- La comprobación de `count` no ve las claves construidas (`t(`programs.home.${kind}`)`).
