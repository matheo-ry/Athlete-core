import { defineModule } from '@/core/modules';

// Ficha del módulo insights (Fase 7, D-fase7-3): el copiloto del coach, sin IA.
// Solo tiene perfil coach y, por ahora, nada que enseñar: sin rutas, sin menú,
// sin pestañas ni tarjetas. La pestaña "Resumen" de la ficha llega en el 7.5.
export const insightsModule = defineModule({
  key: 'insights',
  routes: { coach: [], client: [] },
  nav: { coach: [], client: [] },
  i18n: {
    en: () => import('./i18n/en.json'),
    es: () => import('./i18n/es.json'),
  },
  clientProfileTabs: [],
  homeCards: { coach: [], client: [] },
});
