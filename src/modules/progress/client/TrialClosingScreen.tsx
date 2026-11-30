import { useState } from 'react';

import { useProfile } from '@/core/auth';
import { useLanguage } from '@/core/i18n';
import { useTenancy } from '@/core/tenancy';
import { ErrorState, Spinner } from '@/core/ui';

import { useTrialSummary } from '../api/useTrialSummary';
import { TrialClosingView } from './TrialClosingView';

/**
 * Lo que ve el cliente con la prueba caducada, en lugar de su inicio (PR 5.8).
 * La pinta la carcasa del cliente: con la prueba caducada, la base de datos ya
 * no le deja leer los flags del negocio y los módulos no se montan.
 */
export function TrialClosingScreen() {
  const { tenant } = useTenancy();
  const language = useLanguage();
  const profile = useProfile();
  const query = useTrialSummary();
  // La hora se fija al abrir: los días que quedan no cambian mientras se mira.
  const [now] = useState(() => Date.now());

  if (query.isPending) {
    return <Spinner />;
  }
  if (query.isError) {
    return <ErrorState onRetry={() => void query.refetch()} />;
  }
  return (
    <TrialClosingView
      coachName={tenant?.name ?? query.data.data.tenant_name}
      data={query.data.data}
      summary={query.data.summary}
      libraryNames={query.data.libraryNames}
      unit={profile.data?.weightUnit ?? 'kg'}
      language={language}
      now={now}
    />
  );
}
