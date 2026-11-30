import { useMemo } from 'react';

import { collectNavItems } from '@/core/modules';
import type { ModuleNavItem } from '@/core/modules';
import type { Profile } from '@/core/tenancy';
import { developmentModuleKeys, registeredModules } from '@/modules';

import { useActiveModules } from './useActiveModules';

export interface ShellNavItem extends ModuleNavItem {
  /** `true` para que el enlace solo se marque activo en su ruta exacta. */
  end?: boolean;
  /** En gris y sin abrirse: con la prueba gratuita terminada (PR 5.8). */
  disabled?: boolean;
}

// La entrada de inicio la pone la carcasa. El resto del menú lo aportan los
// módulos activos a través de su manifest.
const HOME_ITEMS: Record<Profile, ShellNavItem> = {
  coach: { to: '/coach', labelKey: 'app.nav.coachHome', icon: 'home', order: 0, end: true },
  client: { to: '/client', labelKey: 'app.nav.clientHome', icon: 'calendar', order: 0, end: true },
};

// Las entradas fijas del final del menú: los ajustes y el perfil, que no son un módulo.
const END_ITEMS: Record<Profile, readonly ShellNavItem[]> = {
  coach: [
    { to: '/coach/settings', labelKey: 'app.nav.coachSettings', icon: 'settings', order: 1000 },
  ],
  client: [{ to: '/client/profile', labelKey: 'app.nav.clientProfile', icon: 'user', order: 1000 }],
};

export function useShellNav(profile: Profile): ShellNavItem[] {
  const modules = useActiveModules();
  return useMemo(
    () => [HOME_ITEMS[profile], ...collectNavItems(modules, profile), ...END_ITEMS[profile]],
    [modules, profile],
  );
}

/**
 * La barra del cliente con la prueba terminada (D-ideas-9, PR 5.8): el inicio
 * (la pantalla de cierre) y el perfil se abren; lo que aportan los módulos se
 * ve en gris y no se abre. Salen todos los módulos registrados, porque con la
 * prueba caducada no se pueden leer los flags del negocio.
 */
export function useTrialEndedNav(): ShellNavItem[] {
  return useMemo(
    () => [
      HOME_ITEMS.client,
      ...collectNavItems(
        registeredModules.filter((module) => !developmentModuleKeys.has(module.key)),
        'client',
      ).map((item) => ({ ...item, disabled: true })),
      ...END_ITEMS.client,
    ],
    [],
  );
}
