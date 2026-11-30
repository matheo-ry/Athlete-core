import { useEffect } from 'react';
import { useNavigate } from 'react-router';

import { listenToAppLinks } from '@/core/native';

/**
 * En la app instalada, un enlace `athletecore://join?code=XXXX` abre la
 * pantalla de unirse (D-fase4-16). Vive dentro del router para poder navegar;
 * en el navegador no hace nada.
 */
export function AppLinkListener() {
  const navigate = useNavigate();

  useEffect(() => listenToAppLinks((path) => void navigate(path)), [navigate]);

  return null;
}
