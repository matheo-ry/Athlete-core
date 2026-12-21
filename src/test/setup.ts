import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeAll, vi } from 'vitest';

import { DEFAULT_LANGUAGE, i18n, initI18n } from '@/core/i18n';
import { clearPendingInvite } from '@/core/tenancy/pending-invite';

// Se ejecuta antes de cada archivo de test.

// Las fechas "de hoy" dependen de la zona horaria: se fija una para que los
// tests den lo mismo en el portátil de cada persona y en el CI.
vi.stubEnv('TZ', 'Europe/Madrid');

// Los flujos largos (crear la cuenta, confirmar, unirse…) pasan por varias
// pantallas. Con todos los tests a la vez, alguna tarda más del segundo que
// Testing Library espera por defecto: 3 segundos evitan fallos por lentitud.
configure({ asyncUtilTimeout: 5000 });

beforeAll(async () => {
  await initI18n();
});

afterEach(async () => {
  cleanup();
  // Cada test empieza en inglés y sin nada guardado del test anterior.
  localStorage.clear();
  // Y sin la marca en memoria de "código recordado en esta ejecución".
  clearPendingInvite();
  await i18n.changeLanguage(DEFAULT_LANGUAGE);
});
