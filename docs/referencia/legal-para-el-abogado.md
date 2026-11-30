# Textos legales: lo que tiene que revisar el abogado

Para la tarea **P4-7** de `docs/PROMPTS.md` §8. El propietario le da al abogado los tres textos de la app y este archivo.

- **Dónde leer los textos:** en la web, `/legal/privacy`, `/legal/terms`, `/legal/coach-terms` y `/legal/delete-account` (botón EN / ES arriba a la derecha). Los mismos textos están en `src/core/i18n/locales/es.json` y `en.json`, bajo `app.legal`.
- **Versión:** 2 (PR 4.8, noviembre de 2026). Todos dicen "Borrador pendiente de revisión legal".
- **Qué hace de verdad la app:** `docs/referencia/privacidad-en-las-tiendas.md` §1 tiene la tabla de cada dato, dónde se guarda y para qué. Si el texto y la app no coinciden, gana lo que hace la app y se corrige el texto.
- **Al volver con sus cambios:** un agente los pasa a la app en `en` y `es`, quita la marca de borrador y sube `TERMS_VERSION` (`src/core/auth`), para que todos acepten la versión definitiva (D-060). Hasta entonces no entra ningún usuario real.

## 1. Preguntas para el abogado

1. **Identidad del responsable.** ¿Con qué nombre, NIF y dirección aparece el titular (persona física o sociedad)? Hoy dice `[pendiente de revisión legal]` en la política y en los términos. ¿Hace falta un delegado de protección de datos (DPD) o basta con un email de contacto?
2. **Edad de los menores (D-126).** Hoy se pide tener 16 años o más. El propietario quiere admitir menores. La propuesta es: 14 años en España, 13 en el Reino Unido y en EE. UU., 16 en el resto de Europa y nunca menos de 13. ¿Es correcta? ¿Cómo se comprueba la edad en el registro (¿basta una casilla con el país?) y qué pasa con el consentimiento de los padres por debajo de esa edad? Las tiendas tienen la app como 18+ (`fichas-de-tienda.md` §6): ¿hay que cambiarlo?
3. **Base legal de los datos de salud.** El peso, las medidas y las notas del día (que pueden decir "me duele el hombro") se tratan con **consentimiento expreso**, pedido una vez por coach (D-126). ¿Es la base correcta, con el coach como responsable y ATHLETE CORE como encargado? ¿Vale el texto del consentimiento que sale en la app ("Tu peso, tus medidas y las notas que escribas…")?
4. **Papeles de responsable y encargado.** ATHLETE CORE se presenta como responsable de los datos de la cuenta y como encargado de los datos de entrenamiento y de salud, por cuenta de cada coach. ¿Es correcto? Si un cliente está con dos coaches, ¿hace falta decir algo más?
5. **Transferencias fuera de la UE.** Supabase y Sentry están en la UE. Resend (EE. UU.), Cloudflare (red mundial), Google y Apple pueden tratar datos fuera. El texto dice que las protegen las cláusulas contractuales tipo o el Marco de Privacidad de Datos UE-EE. UU. ¿Hay que nombrar el mecanismo de cada proveedor? ¿Hay que firmar algo con cada uno (sus DPA)?
6. **Plazos de conservación.** Ver la sección 2. ¿Son razonables? ¿Hay que fijar un plazo para los datos de un cliente dado de baja que el coach no borra nunca?
7. **Acuerdo de encargado (anexo de las condiciones para coaches).** ¿Cubre lo que pide el artículo 28 del RGPD? En particular: el plazo de aviso de una brecha (propuesto: 48 horas), la autorización general de subencargados con aviso previo y las auditorías ("te daremos la información que necesites").
8. **Reembolsos (Fase 5).** Hoy no hay pagos. Cuando lleguen los planes de pago para coaches (D-fase4-18): ¿qué hay que decir sobre el derecho de desistimiento de 14 días, las renovaciones y los reembolsos? ¿Los coaches son consumidores o profesionales?
9. **Ley y tribunales.** La propuesta es ley española y, para consumidores, los tribunales de su domicilio. ¿Correcto?
10. **Responsabilidad sobre el entrenamiento.** Los términos dicen que el coach decide el entrenamiento y que ATHLETE CORE no da consejo médico. ¿Es suficiente? ¿Hace falta algo sobre lesiones?
11. **Cookies y almacenamiento.** No hay cookies de seguimiento ni analítica; solo lo necesario (sesión, idioma, último espacio, entrenos sin subir). ¿Basta con explicarlo en la política, sin aviso de cookies (D-060)?
12. **Autoridad de control.** La política nombra la AEPD. ¿Vale si hay usuarios de otros países?

## 2. Qué partes del texto son propuesta

Son decisiones que no ha tomado nadie todavía. Están escritas para que el abogado tenga un texto completo que corregir (D-fase4-18).

| Texto | Sección | Propuesta | Qué es seguro |
|---|---|---|---|
| Privacidad y términos | Quién es responsable / El servicio | Nombre, NIF y dirección del titular | — (falta el dato) |
| Privacidad | Menores | Edades por país | Hoy, 16 años o más (la casilla del registro) |
| Privacidad | Proveedores | Cláusulas tipo o Marco UE-EE. UU. para las transferencias | La lista de proveedores y dónde está cada uno |
| Privacidad | Cuánto tiempo | Avisos de errores, 90 días; copias de seguridad, 30 días como mucho | IP, un día (`private.rate_limit_hits`); cuenta, mientras exista; lo de un cliente de baja, hasta que se borre (D-fase4-8, D-fase4-9) |
| Privacidad | Para qué | Interés legítimo para la seguridad y los errores | Contrato para el servicio; consentimiento para la salud (D-126) |
| Términos | Cambios y ley aplicable | Ley española y tribunales del consumidor | — |
| Términos | Precio | "Explicaremos el precio y los reembolsos antes de cobrar" | Hoy no hay pagos |
| Coaches | Anexo | Brechas en 48 horas; subencargados con aviso previo; información para auditorías | La lista de subencargados |
| Borrar tu cuenta | Qué no se borra | Copias de seguridad, 30 días | Lo que borra `delete_my_account` (D-4.3b-1, D-4.3b-2) |

**Plazos que dependen del propietario:** el plan gratuito de Supabase no tiene copias recuperables (D-063); con el plan Pro las guarda 7 días. Los avisos de errores de Sentry dependen del plan de Sentry (P4-1). Si el propietario cambia de plan, hay que revisar esos dos plazos.

## 3. Lo que el texto describe y ya existe en la app

Para que el abogado sepa que no es una promesa:

- Descargar mis datos, en JSON (D-fase4-10, PR 4.3b y 4.4b).
- Dejar a un coach desde "Mis espacios" (D-fase4-7, PR 4.3a y 4.4a).
- Borrar la cuenta con la contraseña; si es coach con clientes activos, primero tiene que darlos de baja (D-fase4-9, PR 4.3b y 4.4b).
- Borrar para siempre los datos de un cliente dado de baja, solo el coach dueño (D-fase4-8).
- Retirar el consentimiento de salud desde Perfil, que borra el peso, las medidas y las notas de ese espacio (D-126).
- Datos de cada coach aislados en la base de datos con reglas de Postgres (RLS).
- Sin analítica, publicidad ni cookies de seguimiento (D-060). Los avisos de errores van sin usuario, sin negocio y sin emails (D-fase4-12).
