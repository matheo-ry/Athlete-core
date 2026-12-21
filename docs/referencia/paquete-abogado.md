# Paquete para el abogado

Para las tareas **P4-7**, **P5-4** y **P6-2** de `docs/PROMPTS.md`. Es el único archivo que le das al abogado junto con las tres carpetas de textos. Reúne las 12 preguntas de la v2, las 12 de la v3 y las 12 de la Fase 6 **sin repetir** las que se solapan. Los textos siguen siendo borradores y no están en la app salvo la v2.

Estado a 2026-12-07. **Nada se cobra ni se enciende con personas reales hasta que el abogado lo revise.**

## 1. Qué le das

| Parte | Dónde está | Estado en la app |
|---|---|---|
| **v2** · Privacidad, términos, condiciones para coaches y borrar la cuenta | `/legal/*` en la web y `docs/referencia/legal-para-el-abogado.md` (secciones 2 y 3: qué es propuesta y qué hace la app) | En la app, con marca de borrador. Sin revisar: ningún usuario real puede registrarse (D-060) |
| **v3** · Suscripción, reembolsos, pruebas gratuitas e IA | `docs/referencia/legal-v3/` | Solo documentos. Planes y cobro construidos pero sin cuentas ni claves; el borrado de pruebas nace apagado |
| **Fase 6** · Embajadores, pase para un amigo, cobros del coach, Alumni y normas de las tiendas | `docs/referencia/legal-fase-6/` | Solo documentos. Lo construido (PR abiertos) está apagado; Alumni no existe |
| **Qué hace de verdad la app** | `docs/referencia/privacidad-en-las-tiendas.md` §1 | Si el texto y la app no coinciden, gana la app y se corrige el texto |

## 2. Qué decidió Claude por delegación (para que el abogado lo vea como propuesta)

Estas cosas no las ha decidido el propietario; las revisa al final de la Fase 6 (`docs/cambios/revision-delegadas-fases-5-y-6.md`):

- Plazos de borrado de pruebas (7 días) y de negocios cancelados (90 días). **El aviso previo (a los 60 días) NO está decidido:** es una propuesta pendiente del propietario (P5-D9, como en la hoja de decisiones y en el panel).
- Planes y precios (provisionales), solo EUR y sin IVA, proveedor Stripe.
- Embajadores: 20 % durante 12 meses, como saldo y nunca en efectivo.
- Pase para un amigo: 7 días, un uso, uno cada 30 días.
- Cobros del coach en su propia cuenta, sin comisión; bloqueo por impago opcional y apagado.

## 3. Las preguntas, agrupadas y sin repetir

La referencia entre paréntesis es de dónde viene: **v2** `legal-para-el-abogado.md` §1, **v3** `legal-v3/preguntas-para-el-abogado.md`, **F6** `legal-fase-6/preguntas-para-el-abogado.md`.

### A. Quién es quién
1. **Identidad del responsable:** nombre, NIF y dirección; ¿hace falta DPD o basta un email? (v2-1)
2. **Responsable y encargado.** ATHLETE CORE es responsable de los datos de la cuenta y encargado de los de entrenamiento y salud, por cuenta de cada coach; ¿es correcto, también si un cliente tiene dos coaches? (v2-4)
3. **Acuerdo de encargado (art. 28):** brechas en 48 horas, subencargados con aviso previo, auditorías (v2-7).

### B. Datos personales y menores
4. **Base legal de los datos de salud** (consentimiento expreso por coach) y texto del consentimiento (v2-3).
5. **Edades:** 14 España, 13 Reino Unido y EE. UU., 16 resto de Europa y nunca menos de 13; cómo se comprueba y el consentimiento de los padres (v2-2). **Y si cambia algo** para usar la IA o mandarle fotos (v3-10) o porque invite un cliente (F6-5).
6. **Transferencias fuera de la UE** (Resend, Cloudflare, Google, Apple): mecanismo por proveedor y DPA (v2-5). Para Google como subencargado de la IA, qué comprobar (que no entrene, cuánto guarda, dónde) y si basta el aviso previo (v3-8).
7. **Conservación:** plazos de la v2 y de los clientes dados de baja que el coach no borra (v2-6); **negocio cancelado 90 días (el aviso a los 60 días no está decidido)** y si hay que avisar a los clientes (v3-4); **datos de facturación** (v3-5); qué conservar de los cobros si se borra la cuenta (F6-8).
8. **«Esta cuenta ya probó»** (`trial_usages`): base legal, responsable y plazo máximo (v3-6).
9. **Cookies y almacenamiento:** ¿basta explicarlo en la política? (v2-11). **Autoridad de control** si hay usuarios de otros países (v2-12).
10. **Quién invita a quién** (pase): base legal para guardar y enseñar al coach quién invitó a quién (F6-4).

### C. Planes, pagos e impuestos
11. **¿Coaches consumidores o profesionales?** Desistimiento de 14 días, renovaciones y reembolsos; ¿limitar la contratación a profesionales? (v2-8 y v3-1)
12. **Renovación automática y cambios de precio:** qué avisar y con cuánta antelación (v3-2).
13. **Suspensión por impago:** sus clientes dejan de entrar sin saber el motivo; ¿es correcto y hay que avisarles? (v3-3)
14. **Facturas e IVA** según quién emita las facturas (ATHLETE CORE o un vendedor registrado); se habla a la vez con el asesor fiscal (v3-5 y P5-2).
15. **Saldo a favor de embajadores:** obligaciones fiscales o contables; ¿se puede perder al darse de baja? (F6-1 y F6-2)
16. **Detectar abusos** comparando el medio de pago entre cuentas: ¿es válido y qué hay que informar? (F6-3)
17. **Cobros del coach a sus clientes** en su propia cuenta: qué responsabilidad queda (consumo, intermediación, DAC7) (F6-6); **bloqueo automático por impago:** licitud y aviso previo (F6-7).

### D. Pruebas gratuitas, IA y estimaciones
18. **Borrado a los 7 días** (construido, apagado en producción): ¿lo fija ATHLETE CORE en las condiciones o cada coach?, ¿hay que avisar por email antes de borrar? (v3-7)
19. **IA (no existe todavía):** consentimiento ampliado, si es separado del de salud, si cubre que el coach lea el chat, y qué pasa con las conversaciones al retirarlo (v3-9).
20. **Estimaciones** de la IA y del resumen de la prueba: ¿basta «estimación» y «no es consejo médico»? (v3-11)

### E. Términos y ley
21. **Ley y tribunales:** ley española y, para consumidores, los tribunales de su domicilio (v2-9).
22. **Responsabilidad sobre el entrenamiento y lesiones** (v2-10).
23. **Versión de los términos:** ¿pedir de nuevo la aceptación a todos al añadir estas secciones, o basta avisar? Los coaches de pago aceptarán las condiciones de suscripción antes de pagar (v3-12).

### F. Modo Alumni (bloqueado hasta P6-2)
24. **Responsable del tratamiento** de los datos de un alumni: ATHLETE CORE, el antiguo coach o ambos (F6-9).
25. **Consentimiento** necesario y qué pasa con los datos que el coach ya veía (F6-10).
26. **Normas de las tiendas:** ¿se puede ofrecer sin compra dentro de la app en iOS y Android? (F6-11; ver `legal-fase-6/normas-de-las-tiendas.md`)
27. **Desistimiento del alumni** como consumidor (F6-12).

### G. Redacción
28. **«set-ups» en el texto legal:** en la app en español decimos «ajustes de máquina»; los textos legales siguen diciendo «set-ups». ¿Se puede cambiar o definir sin alterar el sentido?

## 4. Al volver el abogado

Un agente pasa sus cambios a la app en `en` y `es`, quita las marcas de borrador y sube `TERMS_VERSION` (`src/core/auth`) para que todos acepten la versión definitiva (D-060). Hasta entonces no entra ningún usuario real, no se cobra a ningún coach (P5-7) y no se enciende ningún flag de la Fase 6.

## Decisiones

### D-paquete-abogado-1 · Un archivo que ordena, no que sustituye
- **Decisión:** las tres carpetas y sus archivos de preguntas no se editan; este archivo las agrupa y dice de dónde viene cada una.
- **Por qué:** el abogado lee mejor una lista sin repeticiones; los archivos originales quedan como fuente.
