# fix — UX del inicio del cliente y del entreno

- **Fecha:** 2026-11-30
- **PR:** rama `fix/ux-inicio-y-entreno` (PR A de la auditoría de UX y accesibilidad)

## Qué cambió

- "Hoy toca" y la pantalla de empezar el entreno ya no se quedan en blanco o cargando para siempre si falla la lectura de la rutina: enseñan un error con "Reintentar".
- "Iniciar entreno" y "Descartar entreno" avisan con un mensaje traducido si no se pueden guardar, en vez de no hacer nada. El inicio vive en el hook nuevo `workouts/client/useStartDay.ts`; "Descartar" pasa a su archivo, `DiscardWorkout.tsx`.
- Zonas táctiles y zoom de iOS en el entreno: el campo de ajustes de la máquina pasa a 44 px, las notas a `text-base` (con menos de 16 px iOS amplía la pantalla al escribir), y "Editar nota" y "Abrir entreno" (día de descanso) a 44 px. Fuera los `aria-label` que repetían su `<label>`.

## Decisiones

### D-fix-ux-inicio-1 · `useClientToday` mira si hay datos, no `isSuccess`
- **Decisión:** nuevo estado `{ status: 'error', retry }` solo cuando la consulta falla **y no hay datos**. Si falla una recarga pero hay copia (la guardada para usar sin conexión), se sigue usando la copia.
- **Por qué:** antes cualquier error (incluida una recarga fallida con copia) devolvía `loading`: la tarjeta desaparecía y "Entreno" giraba sin fin.

## Lo que debe saber el siguiente

- Desde el inicio, "Iniciar entreno" navega con `push` (atrás vuelve al inicio); desde "Entreno", con `replace`, como antes.
- Si `start()` devuelve `null` (sin espacio activo) ya no se navega a `/client/workout`.

## Deuda

- El PR B (`fix/ux-historial`) sigue con el historial y el diálogo de corrección (unidades, etiquetas, tamaños).
- `ExerciseScreen.tsx` sigue pasando de 250 líneas.
