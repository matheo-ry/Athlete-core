import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { AppProviders } from '@/app/providers';
import { showStartupError } from '@/app/startup-error';
import { createAppQueryClient } from '@/app/query-client';
import { AppRouter } from '@/app/router';
import { env } from '@/core/config';
import { initI18n, loadModuleTranslations } from '@/core/i18n';
import { initErrorReporting, logger, errorName } from '@/core/lib';
import { startNativeShell } from '@/core/native';
import { registeredModules } from '@/modules';

import './index.css';

async function bootstrap(): Promise<void> {
  const container = document.getElementById('root');
  if (container === null) {
    throw new Error('Root element #root not found');
  }

  // Avisos de errores (D-fase4-3): lo primero, para no perder los fallos del
  // arranque. Sin DSN no hace nada ni descarga Sentry.
  const release: unknown = import.meta.env.VITE_APP_RELEASE;
  await initErrorReporting({
    dsn: env.sentryDsn,
    environment: env.appEnv,
    release: typeof release === 'string' ? release : null,
  });

  // En la app del móvil: botón "atrás" y barra de estado. En el navegador, nada.
  startNativeShell();

  // Los textos tienen que estar cargados antes de pintar la primera pantalla.
  await initI18n();
  await loadModuleTranslations(registeredModules);
  // En la app del móvil, con lo que ya estaba guardado en el teléfono (D-118).
  const queryClient = await createAppQueryClient();

  createRoot(container).render(
    <StrictMode>
      <AppProviders queryClient={queryClient}>
        <AppRouter />
      </AppProviders>
    </StrictMode>,
  );
}

bootstrap().catch((error: unknown) => {
  logger.error('App failed to start', {
    errorName: errorName(error),
  });
  // En vez de una pantalla en blanco.
  showStartupError(document.getElementById('root'));
});
