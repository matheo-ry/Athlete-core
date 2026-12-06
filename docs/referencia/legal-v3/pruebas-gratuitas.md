# Pruebas gratuitas del coach — BORRADOR

> **BORRADOR pendiente de revisión legal.** Lo que acepta quien entra en la app con un **código de prueba** de un coach. Iría en los términos de uso (`/legal/terms`), en la política de privacidad (`/legal/privacy`) y como aviso corto al usar el código.
>
> **Importante:** el borrado automático de §3 está **construido pero apagado** (PR 5.5): no funciona en producción. Lo decidió Claude por delegación del propietario (P5-D9 y P5-D10, `docs/cambios/fase-5-decisiones-delegadas.md`) y el propietario todavía lo tiene que revisar, igual que el abogado.

Decisiones en las que se basa: D-ideas-5, D-ideas-9, D-fase5-11, D-fase5-12, D-fase5-13 y D-fase5-14.

---

## 1. Qué es la prueba

1.1. Un coach puede darte un **código de prueba** para que pruebes su servicio gratis durante **7 a 10 días** (lo elige el coach). La prueba es entre tú y tu coach: ATHLETE CORE no te cobra nada.

1.2. Durante la prueba usas la app como cualquier cliente: ves tus rutinas, registras tus entrenos y, si das el consentimiento de salud, tu peso, tus medidas y tus notas. Tu coach ve lo mismo que ve de sus clientes.

1.3. Solo puedes hacer **una prueba con cada coach** con la misma cuenta. Con otro coach puedes hacer otra.

## 2. Al acabar la prueba

2.1. Cuando acaba, ya no puedes registrar entrenos ni ver los datos de ese coach. Verás un resumen de lo que hiciste (kilos levantados, días entrenados, tu progreso y una **estimación** de cómo podrías seguir; nunca una promesa) y cómo contactar con tu coach.

2.2. Tienes **7 días para decidir**. Si en ese tiempo escribes el **código normal** de tu coach (y tiene plaza), pasas a ser su cliente con la misma cuenta y **todos tus datos se conservan**.

2.3. Tu cuenta de ATHLETE CORE no se borra: puedes seguir usándola con otros coaches o crear tu propio negocio.

## 3. Borrado de los datos de la prueba (pendiente de revisión; apagado en producción)

3.1. Si no pasas a ser cliente, **se borran automáticamente** los datos de esa prueba: tus entrenos y tus datos de salud en el espacio de ese coach. El borrado es definitivo. Tienes siempre al menos 7 días completos, contados desde lo último que ocurra: el fin de tu prueba, la puesta en marcha del borrado, la vuelta del coach tras una pausa de su cuenta o tu reactivación. No se borra mientras la cuenta del coach está en pausa ni si el coach te dio de baja.

3.2. Es la única excepción a la regla general de la app, en la que un coach que da de baja a un cliente **guarda** sus datos (D-055). Se hace así porque una prueba que no sigue no tiene por qué dejar datos tuyos en manos del coach.

3.3. Mientras el borrado esté apagado, los datos de una prueba caducada se tratan como los de un cliente dado de baja: se guardan hasta que el coach los borra o hasta que tú borras tu cuenta.

## 4. Qué guardamos después: "esta cuenta ya probó"

4.1. Para que la misma cuenta no repita prueba con el mismo coach, guardamos **solo** dos identificadores internos: el del negocio del coach y el de tu cuenta, con la fecha. No guardamos tu nombre, tu email ni ningún dato de tus entrenos.

4.2. Este registro **no se borra** cuando el coach borra tus datos ni cuando se borran los datos de la prueba (§3). **Sí se borra** si borras tu cuenta.

4.3. Base legal propuesta: **interés legítimo** de ATHLETE CORE y del coach en evitar que la prueba gratuita se use sin fin. **[Confirmar con el abogado: pregunta 6]**

## 5. El contacto de tu coach

5.1. Al acabar la prueba verás el enlace de contacto que tu coach haya puesto (una web, un teléfono o un email). Es del coach, no de ATHLETE CORE.

## 6. Papeles

6.1. Durante la prueba, como en el resto de la app, el **coach** es responsable de tus datos de entrenamiento y de salud, y ATHLETE CORE los trata por su encargo. El registro de §4 lo usa ATHLETE CORE para que la prueba funcione. **[Confirmar papeles: pregunta 6]**
