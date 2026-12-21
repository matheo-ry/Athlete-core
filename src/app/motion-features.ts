import { domMax } from 'motion/react';

// Las funciones de animación de `motion` (animaciones de diseño incluidas, las que usa la
// barra de navegación) en su propio archivo: se bajan después de pintar la primera pantalla
// y no con ella (D-perf-1). Hasta que llegan, los `m.*` se ven bien, sin animar.
export const motionFeatures = domMax;
