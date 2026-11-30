# Preguntas para el abogado (v3) — BORRADOR

> Para la tarea **P5-4**. Siguen a las 12 preguntas de la v2 (`docs/referencia/legal-para-el-abogado.md` §1), que siguen abiertas. Cada pregunta dice a qué archivo de esta carpeta afecta.

## Suscripción y reembolsos

1. **¿Los coaches son consumidores o profesionales?** Muchos son entrenadores autónomos o pequeños negocios, pero alguno puede contratar como particular. ¿Aplica el derecho de desistimiento de 14 días? Si puede aplicar, ¿cómo lo resolvemos al contratar (aceptar que el servicio empieza ya y pagar lo usado)? ¿Podemos limitar la contratación a profesionales? (`reembolsos.md` §2)
2. **Renovación automática y cambios de precio.** ¿Qué hay que avisar antes de cada renovación (sobre todo en el plan anual) y con cuánta antelación antes de subir un precio? ¿Vale un email? (`suscripcion-coaches.md` §3)
3. **Suspensión por impago.** Si el coach no paga, sus clientes dejan de entrar sin saber el motivo y no se borra nada (D-fase5-8, D-fase5-9). ¿Es correcto frente al coach y frente a sus clientes? ¿Hay que avisar a los clientes de algo? (`suscripcion-coaches.md` §6)
4. **Datos de un negocio cancelado (P5-D7).** La propuesta es guardarlos 90 días, avisar al coach a los 60 y borrarlo todo después. ¿Es un plazo razonable para un encargado del tratamiento al terminar el contrato (art. 28.3.g del RGPD)? ¿Hay que avisar también a los clientes antes de borrar? (`suscripcion-coaches.md` §7)
5. **Facturas e IVA.** ¿Qué tiene que decir el texto según quién emita las facturas: ATHLETE CORE o un proveedor que actúa como vendedor registrado (P5-D5)? ¿Cuánto tiempo hay que guardar los datos de facturación? Se habla a la vez con el asesor fiscal (P5-2). (`suscripcion-coaches.md` §8)

## Pruebas gratuitas

6. **"Esta cuenta ya probó" (`trial_usages`).** Para que una cuenta no repita prueba con el mismo coach guardamos dos identificadores (negocio y cuenta) sin nombre ni email, y **no** se borran con los datos de la prueba: solo al borrar la cuenta. ¿Es suficiente el interés legítimo como base? ¿Quién es responsable de ese registro, el coach o ATHLETE CORE? ¿Hay que dar un plazo máximo? (`pruebas-gratuitas.md` §4 y §6)
7. **Borrado a los 7 días (propuesta, pendiente de P5-D9 y P5-D10).** Si quien prueba no pasa a cliente en 7 días, se borrarían sus entrenos y datos de salud de ese espacio. Al ser el coach el responsable y nosotros el encargado, ¿podemos fijar ese borrado nosotros en las condiciones para coaches o lo tiene que decidir cada coach? ¿Hay que avisar por email antes de borrar? (`pruebas-gratuitas.md` §3)

## IA (adelanto, no existe todavía)

8. **Google como subencargado.** ¿Basta con añadir Google (API de pago de Gemini) a la lista de subencargados con el aviso previo del anexo de la v2? ¿Qué hay que comprobar en sus condiciones: que no entrena con los datos, cuánto los guarda y dónde (fuera de la UE: ¿cláusulas tipo o Marco UE-EE. UU.?)? (`ia.md` §2)
9. **Consentimiento ampliado para la IA.** ¿Vale el texto de `ia.md` §3.2 como consentimiento expreso para mandar datos de salud a la IA? ¿Tiene que ser separado del consentimiento de salud que ya existe? Que el coach lea el chat con la IA (D-ideas-19), ¿lo cubre ese consentimiento o necesita otro? Al retirarlo, ¿hay que borrar las conversaciones? (`ia.md` §3 y §4)
10. **Menores e IA.** ¿Hay una edad mínima distinta para usar la IA o para mandarle fotos? (`ia.md` §5)
11. **Estimaciones de la IA y del resumen de la prueba.** La IA estima calorías y macros, y la pantalla de cierre de la prueba proyecta el progreso a 4 semanas ("estimación", con un tope del 10 %, D-fase5-15). ¿Basta con decir "estimación" y "no es consejo médico", o hace falta algo más en los términos?

## General

12. **Orden de los cambios.** ¿Hay que pedir de nuevo la aceptación de los términos a todos los usuarios al añadir estas secciones (subir `TERMS_VERSION`, D-060), o basta con avisar? Los coaches de pago tendrán que aceptar las condiciones de suscripción antes de pagar, en cualquier caso.
