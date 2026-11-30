# IA — BORRADOR para adelantar al abogado

> **BORRADOR pendiente de revisión legal.** **La IA no existe todavía en la app**: llegará con la nutrición, en una fase posterior (D-ideas-1, D-fase5-17). Se adelanta para que el abogado lo revise a la vez que lo demás, porque esa revisión y la cuenta de Google tardan.

Decisiones en las que se basa: D-ideas-1, D-ideas-8, D-ideas-12, D-ideas-16, D-ideas-19 y D-126.

---

## 1. Qué hará la IA (cuando exista)

- **Cliente:** registrar comidas con una foto o un texto (la IA estima las calorías y los macros, y el cliente las revisa antes de guardar) y hacer preguntas sencillas sobre sus propios datos. Si la pregunta es seria (dolor, lesión, salud, cambiar la rutina o la dieta), contesta "Eso háblalo con tu coach".
- **Coach:** preguntar sobre los datos de sus clientes ("¿quién ha bajado el volumen este mes?"). Solo ve los datos de su negocio.
- Lo que contesta la IA es siempre una **estimación editable**, nunca un consejo médico.

## 2. Google como subencargado (propuesta para la política de privacidad y el anexo de encargado)

2.1. Para la IA usamos **Gemini**, de **Google**, por su API **de pago**. Google actúa como **subencargado** del tratamiento de ATHLETE CORE (que a su vez es encargado del coach).

2.2. Solo se manda a Google lo necesario para contestar: la foto o el texto y los datos de la pregunta. No se manda el nombre ni el email del usuario.

2.3. **[Condiciones de Google, P5-6]** El propietario tiene que comprobar en las condiciones de la API de pago que Google **no usa esos datos para entrenar sus modelos**, cuánto tiempo los guarda y en qué región los trata. Si los trata fuera de la UE, ¿qué mecanismo de transferencia hay que citar? (pregunta 8).

2.4. La clave de Google nunca está en la app: la usa un servidor de ATHLETE CORE (una función de Supabase).

2.5. Hay topes de uso diarios para cuidar el coste; quien está en prueba tiene topes más bajos (D-ideas-8).

## 3. Consentimiento de salud ampliado (D-126)

3.1. Hoy el consentimiento de salud dice (borrador): "Tu peso, tus medidas y las notas que escribas (que pueden incluir molestias o lesiones) son solo entre tú y tu coach, para que pueda mejorar su servicio y su asesoramiento. ATHLETE CORE los guarda por encargo de tu coach y no los usa para nada más. Puedes retirar este permiso cuando quieras en tu Perfil".

3.2. _Propuesta de ampliación_ (se pediría aparte, la primera vez que se use la IA, sin marcar de antemano):

> "Para usar la IA, lo que le mandes (fotos de comida, textos y preguntas) y los datos que necesite para contestarte, incluidos tu peso, tus medidas y tus notas, se envían a Google, que los procesa por encargo nuestro para darte la respuesta y no los usa para nada más. Tu coach puede leer tus conversaciones con la IA. Puedes retirar este permiso cuando quieras en tu Perfil; sin él, puedes usar la app sin la IA."

3.3. Retirar este permiso no borra los datos que ya estén en la app, solo deja de mandarlos a la IA. **[¿Hay que borrar también las conversaciones con la IA al retirarlo? Pregunta 9]**

## 4. "Tu coach puede leer esta conversación" (D-ideas-19)

4.1. El coach puede leer el chat de su cliente con la IA. El cliente lo ve escrito en el propio chat, siempre visible: **"Tu coach puede leer esta conversación"**.

4.2. Lo cubre el consentimiento ampliado de §3.2. **[¿Basta con esto o hace falta otra base? Pregunta 9]**

## 5. Menores

5.1. **[Edad mínima para usar la IA: pregunta 10]** _Propuesta:_ la misma que para usar la app (pregunta 2 de la v2), sin regla aparte.
