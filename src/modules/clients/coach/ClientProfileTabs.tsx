import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SEGMENTED_GROUP_CLASS, segmentClassName } from '@/core/ui';

import { ClientProfileTabContent } from '@/core/modules';
import type { ClientProfileTab } from '@/core/modules';
import type { TenantMember } from '@/core/tenancy';

interface ClientProfileTabsProps {
  tabs: readonly ClientProfileTab[];
  client: TenantMember;
}

/**
 * Las pestañas de la ficha (PR 2.14): los botones, si hay más de una, y el
 * contenido de la elegida. Cada pestaña la aporta un módulo por su manifest.
 * La elegida va en `?tab=`: al volver atrás o recargar, sigue en la misma.
 */
export function ClientProfileTabs({ tabs, client }: ClientProfileTabsProps) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  // Un `?tab=` que no existe (dato de fuera) cae en la primera pestaña.
  const selected = tabs.find((tab) => tab.key === searchParams.get('tab')) ?? tabs[0];
  const selectTab = (key: string) => {
    // Se conservan los demás parámetros (como `?workout=`) y no se llena el historial.
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('tab', key);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label={t('clients.detail.tabsLabel')}
        className={SEGMENTED_GROUP_CLASS}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={tab === selected}
            onClick={() => selectTab(tab.key)}
            className={segmentClassName(tab === selected)}
          >
            {t(tab.labelKey)}
          </button>
        ))}
      </div>
      {selected === undefined ? null : (
        <ClientProfileTabContent
          tab={selected}
          clientId={client.userId}
          clientName={client.displayName}
          isActive={client.status === 'active'}
        />
      )}
    </div>
  );
}
