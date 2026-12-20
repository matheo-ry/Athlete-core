// El calendario de una rutina asignada (DECISIONES D-075, D-081 a D-083, D-125, D-139):
// dada su lista de bloques, la fecha de inicio, el bloque desde el que se
// cuenta y "hoy", dice en qué bloque, vuelta y día va, y cuándo termina cada
// bloque. No hay ninguna tarea programada: todo se calcula al leer.
//
// Las fechas son días de calendario, "AAAA-MM-DD", sin hora ni zona: "hoy" es
// la fecha del dispositivo (D-082). Se cuentan en días enteros con UTC para
// que los cambios de hora no muevan nada.
//
// Este archivo solo reexporta: cada parte vive en su archivo `calendar-*.ts`.

export * from './calendar-types';
export {
  addDays,
  daysBetween,
  formatWeekdayName,
  localToday,
  weekdayIndex,
} from './calendar-dates';
export { activeMissedDayRule, listPosition } from './calendar-rules';
export * from './calendar-schedule';
export * from './calendar-position';
export * from './calendar-missed-days';
