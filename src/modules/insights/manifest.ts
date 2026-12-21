import { defineModule } from '@/core/modules';

// Ficha del módulo insights (Fase 7, D-fase7-3): el copiloto del coach, sin IA.
// Solo tiene perfil coach: sin rutas, sin menú,
// sin tarjetas; solo la pestaña "Resumen" de la ficha (7.5).
export const insightsModule = defineModule({
  key: 'insights',
  routes: { coach: [], client: [] },
  nav: { coach: [], client: [] },
  i18n: {
    en: () => import('./i18n/en.json'),
    es: () => import('./i18n/es.json'),
  },
  // La pestaña "Resumen" de la ficha, la primera porque `insights` es el primer módulo
  // del registro (D-fase7-10). Sin el flag `insights` no se monta.
  clientProfileTabs: [
    {
      key: 'summary',
      labelKey: 'insights.clientTab.label',
      lazy: () =>
        import('./coach/ClientSummaryTab').then((tab) => ({ Component: tab.ClientSummaryTab })),
    },
  ],
  homeCards: { coach: [], client: [] },
});
