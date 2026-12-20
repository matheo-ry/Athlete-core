import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { useTenantMembers } from '@/core/tenancy';
import { Button, buttonClassName, ErrorState, Spinner } from '@/core/ui';

import { useProgram } from '../api/useProgram';
import { ProgramEditor } from './ProgramEditor';

/**
 * `/coach/programs/:programId`: carga la rutina y abre el editor. Cada vez que
 * se guarda, el editor vuelve a empezar desde lo guardado (la clave es el
 * `updated_at`). La rutina de un cliente dice de quién es y vuelve a su
 * ficha (PR 2.14).
 */
export function ProgramEditorPage() {
  const { t } = useTranslation();
  const { programId = '' } = useParams();
  const program = useProgram(programId);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const members = useTenantMembers();
  const clientId = program.data?.clientId ?? null;
  const clientName =
    clientId === null
      ? null
      : (members.data?.find((member) => member.userId === clientId)?.displayName ?? '');

  return (
    <section className="flex flex-col gap-4">
      <Link
        to={clientId === null ? '/coach/programs' : `/coach/clients/${clientId}`}
        className={buttonClassName('ghost', 'self-start')}
      >
        {clientId === null
          ? t('programs.editor.backToList')
          : t('programs.editor.backToClient', { name: clientName })}
      </Link>
      {program.isPending ? <Spinner /> : null}
      {/* Un refetch fallido con datos ya cargados no esconde lo que se está viendo. */}
      {program.isError && program.data === undefined ? (
        <ErrorState onRetry={() => void program.refetch()} />
      ) : null}
      {program.data !== undefined ? (
        <>
          <header>
            {clientName === null ? null : (
              <p className="text-primary-readable text-sm font-semibold">
                {t('programs.editor.clientProgram', { name: clientName })}
              </p>
            )}
            <h1 className="text-3xl leading-[1.08] font-semibold break-words md:text-4xl">
              {program.data.name}
            </h1>
            <p className="text-muted">{t('programs.editor.description')}</p>
          </header>
          {/* Con la rutina ya cargada, un refetch fallido se avisa sin desmontar el editor. */}
          {program.isError ? (
            <div role="alert" className="flex flex-wrap items-center gap-3">
              <p className="text-danger text-sm font-medium">{t('programs.editor.refreshError')}</p>
              <Button variant="secondary" onClick={() => void program.refetch()}>
                {t('core.ui.retry')}
              </Button>
            </div>
          ) : null}
          <ProgramEditor
            key={program.data.updatedAt}
            saved={program.data}
            justSaved={
              savedAt !== null && Date.parse(savedAt) === Date.parse(program.data.updatedAt ?? '')
            }
            // Al guardar, useSaveProgram ya vuelve a pedir la rutina.
            onSaved={setSavedAt}
            onReload={() => void program.refetch()}
          />
        </>
      ) : null}
    </section>
  );
}
