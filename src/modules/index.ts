import type { ModuleManifest } from '@/core/modules';

import { clientsModule } from './clients';
import { exercisesModule } from './exercises';
import { insightsModule } from './insights';
import { programsModule } from './programs';
import { progressModule } from './progress';
import { workoutsModule } from './workouts';

// REGISTRO DE MÓDULOS: la lista de funciones de la app. `app/` solo conoce los
// módulos a través de esta lista. Para añadir uno: impórtalo arriba y ponlo en
// `productModules` (ARQUITECTURA §15).

const productModules: readonly ModuleManifest[] = [
  // El primero: así su pestaña será la primera de la ficha del cliente (D-fase7-10).
  insightsModule,
  clientsModule,
  exercisesModule,
  programsModule,
  progressModule,
  workoutsModule,
];

// `_template` es un ejemplo para copiar, no una función del producto. Se importa
// de forma condicional para que en la compilación de producción
// (`import.meta.env.DEV` es `false`) ni siquiera se empaquete.
const developmentModules: readonly ModuleManifest[] = import.meta.env.DEV
  ? [(await import('./_template')).templateModule]
  : [];

// La pantalla de cierre de la prueba gratuita (PR 5.8, D-5.8-1). Con la prueba
// caducada la base de datos no deja leer los flags del negocio y ningún módulo
// se monta: la carcasa del cliente la pinta directamente, a través del registro.
export { TrialClosingScreen } from './progress';

export const registeredModules: readonly ModuleManifest[] = [
  ...productModules,
  ...developmentModules,
];

/**
 * Claves de los módulos de ejemplo. Se montan siempre en desarrollo, sin flag en
 * la base de datos: el catálogo de flags solo tiene funciones del producto.
 */
export const developmentModuleKeys: ReadonlySet<string> = new Set(
  developmentModules.map((module) => module.key),
);
