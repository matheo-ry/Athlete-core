# La marca del coach nunca rompe el contraste

- **Fecha:** 2026-12-21
- **Rama:** `test/axe-marcas-extremas`

`e2e/a11y-brand.spec.ts` pasa axe con amarillo, casi blanco, casi negro y rojo, en claro y oscuro, a 375 px. Sin degradados: sobre ellos axe no mide el contraste.

## Qué estaba roto

- El texto con el color del coach no se leía sobre la capa elevada ni sobre los fondos teñidos con ese color.
- El acento se usaba como texto sin ajustar, y había grises al 60 % y al 80 %.

## Decisiones

- **D-marca-1** · `brandToCssVars` ajusta `primary-readable`, `accent-readable` (nueva) y `muted` hasta 4,5:1 sobre todos los fondos, planos y teñidos (`primary-soft` al 16 %, brillo del fondo al 20 %).
- **D-marca-2** · Con la marca por defecto cambian un poco: el azul de texto en oscuro, el gris secundario en claro y el naranja de texto en claro (se oscurece).

## Lo que debe saber el siguiente

- Texto con color de marca: `text-primary-readable` o `text-accent-readable`, nunca `text-primary` ni `text-accent`. Sin `/60` sobre texto.
- Si sube el porcentaje de un fondo teñido, ajusta `SOFT_TINT` o `GLOW_TINT`.

## Deuda

- Un tinte sobre otro tinte (chip dentro de una tarjeta destacada) no está en el cálculo.
