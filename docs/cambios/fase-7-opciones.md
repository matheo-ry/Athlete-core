# Fase 7 — opciones y preguntas para el propietario

- **Fecha:** 2026-12-07
- **PR:** rama `docs/produccion-y-fase-7` (solo documentación)

> **Esto no decide nada.** Son opciones y preguntas a partir de lo que ya está decidido. No existe `PROMPTS.md` §11 y no se crea hasta que el propietario conteste. Ningún agente construye nada de aquí.

## Qué trae este PR

- Este documento (solo opciones y preguntas, ninguna decisión).
- `docs/referencia/guia-produccion.md`: poner en marcha producción, solo para el propietario; enlazada desde `docs/referencia/guia-pilotos.md`.
- `supabase/README.md`: lista de migraciones y de tests al día (37 y 35); solo documentación.
- `src/core/ui/README.md`: componentes y estilos que faltaban.
- Lo que #171 ya había hecho (guía de staging, panel del propietario, hoja de decisiones delegadas, guía de pagos y READMEs de módulos) no se repite.

## De dónde se parte

- **Decidido y vigente:** los 100 primeros coaches se atienden con prioridad y siempre «para todos» (D-132); la marca es de todos los planes (D-133); las ideas de negocio son ideas, no decisiones (D-134, `docs/referencia/ideas-de-negocio.md`); nutrición e IA entran en el producto, pero después de los pilotos y con Gemini Flash Lite por API de pago (D-ideas-1); los vídeos 3D son «muy a futuro», con los primeros 100 coaches (D-ideas-3); el directorio público sigue en **no** hasta tener decenas de coaches (D-053, D-134).
- **Bloqueado esperando al propietario** (`docs/ESTADO.md`): Modo Alumni (6.10, 6.11, 6.15) por P6-2 (abogado y normas de pago de Apple y Google); 6.14 (cobros del coach a sus clientes) por P6-1 y P6-2; 6.16 (aplicar el saldo de embajadores a las facturas) por la cuenta del proveedor; y los OK P6-3 de los PR 5.17, 6.5, 6.6, 6.8 y 6.9.

Casi todo lo que podría ser la Fase 7 depende de dos cosas que solo tú puedes dar: **la cuenta del proveedor de pagos con Connect** (P6-1) y **la respuesta del abogado y de las tiendas** (P6-2).

## Opciones

| # | Opción | Qué es | De qué depende | Qué dice lo decidido |
|---|---|---|---|---|
| A | **Cerrar la Fase 6** | Dar los OK P6-3, encender los flags de uno en uno en staging y luego en producción | Tu OK escrito; P6-4 (borrado de pruebas) antes del pase para un amigo | D-fase6-5: PR críticos apagados hasta tu OK |
| B | **Cobros del coach a sus clientes (6.14)** | Que el coach cobre la cuota a sus clientes desde la app | P6-1 (cuenta con Connect en modo de prueba, `guia-cobros-coach.md`), P6-2 y 6.8 | D-fase6-11 (cobra en su propia cuenta, sin comisión nuestra) y D-fase6-12 (cliente que no paga) |
| C | **Modo Alumni** | El exalumno sigue por libre pagando y el coach se lleva una parte (6.10, 6.11, 6.15) | P6-2: normas de pago de Apple y Google y el abogado; cambia D-055 | D-fase6-13 (bloqueado; requisitos de rediseño) y D-134: aprobado **como idea** |
| D | **Saldo de embajadores en la factura (6.16)** | Que el saldo ganado descuente la cuota del coach | Cuenta del proveedor y 5.15 en uso real | D-fase6-9 (libro de saldo) y D-fase6-10 (embajadores) |
| E | **Nutrición** | Objetivos, diario y ajuste del plan | Pilotos funcionando; consentimiento ampliado (D-126) y revisión del abogado; cuenta de Gemini de pago (P5-6) | D-ideas-1 y D-ideas-6 |
| F | **Copiloto del coach sin IA** | Resumen calculado del cliente y radar de abandono ampliado | Nada de pagos; datos de los pilotos | D-ideas-4 |
| G | **Directorio «Encuentra tu coach»** | Página pública de coaches | Decenas de coaches; cambia D-053 | Sigue el **no** |
| H | **Vídeos 3D de técnica** | Botón «Ver técnica» dentro de la app | Servicio de vídeo fuera del plan gratuito; cambia D-074 | «Muy a futuro», con los primeros 100 |
| I | **Solo pulir y esperar a los pilotos** | Sin funciones nuevas hasta tener opiniones reales | Pilotos (P4-12) | Coherente con D-132 |

## Preguntas

1. **Pilotos primero o más funciones primero:** ¿prefieres no abrir la Fase 7 hasta tener a 3–5 coaches usando la app (opción I), o seguir construyendo mientras tanto?
2. **Orden de pagos:** si hay Fase 7, ¿B (cobros del coach), C (Alumni) o D (saldo en la factura) primero? B es la base de C y D es independiente.
3. **Alumni:** ¿quieres que el abogado y las normas de Apple y Google se resuelvan **antes** de decidir nada de C? (Es lo que pide D-134.) ¿Aceptas que, si las tiendas no lo permiten, C se reduzca a vender solo en la web?
4. **Conexión de pagos:** ¿abres ya la cuenta en modo de prueba con Connect (P6-1) para desbloquear B?
5. **OK P6-3:** ¿das ya el OK a los PR 6.5, 6.6, 6.8 y 6.9 (quedan apagados), o prefieres revisarlos con la hoja de decisiones delegadas (`docs/cambios/revision-delegadas-fases-5-y-6.md`) antes?
6. **Nutrición:** ¿quieres fijar un hito (por ejemplo, «cuando haya N coaches de pago») para empezarla, o dejarlo libre hasta después de los pilotos?
7. **Los 100 primeros coaches (D-132):** ¿el plazo corto de atención depende del plan o es igual para todos? D-132 dejó esa pregunta para la Fase 5; si ya se decidió, ¿dónde queda escrito?
8. **Directorio:** ¿cuántos coaches son «decenas» para ti, para dejar escrito el número que reabre el tema?
9. **Voto general:** a partir de los 100 coaches las mejoras se deciden por voto (D-132). ¿Cómo se votará (formulario, dentro de la app) y quién cuenta los votos?
10. **Qué se quedaría fuera:** de la lista, ¿algo que ya sabes que no quieres nunca (para sacarlo de `ideas-de-negocio.md`)?

## Lo que debe saber el siguiente

- Hasta que contestes, no hay Fase 7. Tampoco se crea `PROMPTS.md` §11.
- Si algo de arriba cambia con tus OK (por ejemplo, se fusionan los PR críticos), las dependencias de la tabla se simplifican.

## Deuda

- Ninguna nueva. Las decisiones D-fase6 de cada fila están en `docs/cambios/fase-6-diseno.md`.
