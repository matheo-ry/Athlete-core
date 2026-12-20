# Pulido — nombres de hoja del Excel

- **Fecha:** 2026-12-20
- **PR:** rama `fix/excel-nombre-hoja`
- **Encargo:** deuda del lote de pulido (Excel de entrenos).

## Qué cambió

- **Nombre de respaldo saneado:** cuando una rutina no tiene nombre, la hoja usa el texto traducido ("Routine", "Rutina"). Ese texto ahora se limpia igual que cualquier nombre (caracteres que Excel no admite, recorte a 31); si aun así quedara vacío, `Sheet`. Antes un respaldo con `/` o `:` habría roto el archivo.
- **Hojas fijas reservadas:** ninguna hoja de rutina puede llamarse como "Día a día" o "Peso corporal" (`translations.daily` y `bodyWeight`); si coincide, se le añade ` (2)`.
- **Sin distinguir mayúsculas:** Excel trata `Fuerza` y `FUERZA` como el mismo nombre, así que desduplicar también lo hace así.

## Tests (`export-excel.test.ts`)

- Rutina sin nombre en inglés sale como `Routine` en `buildRoutineSheets`.
- Respaldo con caracteres ilegales, largo o vacío.
- Rutinas llamadas como las hojas fijas (en otras mayúsculas) y rutinas que solo difieren en mayúsculas. Los tres fallan sin el arreglo.

## Decisiones

### D-pulido-excel-1 · Las hojas fijas se reservan siempre
- **Decisión:** se reservan "Día a día" y "Peso corporal" aunque esta exportación no lleve hoja de peso.
- **Por qué:** así el nombre de una rutina no cambia según haya o no registros de peso.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Los títulos de las hojas fijas (`daily`, `bodyWeight`) no pasan por `sanitizeSheetName`: son textos de i18n propios y no cambian por usuario.
