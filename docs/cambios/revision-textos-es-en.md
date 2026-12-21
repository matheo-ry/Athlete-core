# Revisión de los textos de la app (es y en)

- **Fecha:** 2026-12-21
- **Rama:** `chore/revision-textos`

Solo cambian textos (`i18n/*.json`), no claves. Los textos legales no se han tocado.

## Guía de estilo corta

| Concepto | es | en | Evitar |
|---|---|---|---|
| Lo que se le asigna al cliente | rutina | program | plan, programa; en: routine |
| La del coach sin asignar | plantilla | template | |
| Una vez que se entrena | entreno | workout | sesión (es la de la cuenta), training |
| La actividad en general | entrenamiento | training | |
| `set` | serie | set | |
| Lo que se anota de cada máquina | ajuste (de máquina) | set-up | set-up en español |
| Quien entrena a otros | coach | coach | entrenador |
| Quien entrena | cliente | client | alumno |
| Día de entreno que pasó sin hacerse | faltado | missed | saltado |
| Ejercicio que se deja sin hacer | saltado | skipped | |
| Interruptores | activar / desactivar | turn on / off | encender, apagar |
| Personas con acceso al negocio | equipo | staff | staff en español |

- **es:** de tú, con España como referencia; sin anglicismos si hay palabra corriente (gimnasio, equipo, constancia). "email" se queda.
- **en:** en los formularios, "Enter…" (no "Write…").
- Puntos suspensivos con `…`. En botones, mayúscula solo en la primera palabra.
- Los `_one` no repiten un "1" que suene raro ("última semana", no "última 1 semana").

## Arreglos destacados

- "DIA" → "DÍA"; "Da igual mayúsculas…" → "Dan igual las mayúsculas…"; "Solo los ves tú y…" → "Solo tú y … podéis verlos".
- En inglés, "routine" y "program" se mezclaban en el progreso y en el Excel: queda "program". "Skipped" se usaba también para el día faltado: ahora "Missed".
- "{{coach}} has their account paused" → "{{coach}}'s account is paused".

## Deuda

- No se ha mirado a 375 px pantalla por pantalla.
- "Entrena cada {{days}} días", "Sin entrenar desde hace {{days}} días" y similares no tienen forma singular: hace falta que el código pase `count`.
- `app.legal.*` usa "set-ups": cambiarlo cuando se revise el texto legal.
- `clients.detail.comingTabs` ("en las próximas fases") habla de fases internas: revisar si la frase sigue haciendo falta.
