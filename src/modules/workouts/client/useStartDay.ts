import { useState } from 'react';
import { useNavigate } from 'react-router';

import { logger } from '@/core/lib';
import type { ProgramBlock, ProgramDay } from '@/modules/programs';

import { useStartWorkout } from '../api/useStartWorkout';

/**
 * "Iniciar entreno" desde el inicio o desde "Entreno": lo crea y abre la
 * pantalla del entreno. Si no se puede guardar, `failed` lo dice para que la
 * pantalla enseñe un aviso, en vez de que el botón vuelva sin más.
 * `replace`: desde "Entreno" la pantalla de empezar no queda en el historial.
 */
export function useStartDay({ replace }: { replace: boolean }) {
  const navigate = useNavigate();
  const starter = useStartWorkout();
  const [failed, setFailed] = useState(false);

  const start = (programId: string, block: ProgramBlock, day: ProgramDay) => {
    setFailed(false);
    starter
      .start(programId, block, day)
      .then((workout) => {
        if (workout !== null) {
          void navigate('/client/workout', { replace });
        }
      })
      .catch((error: unknown) => {
        logger.error('Could not start the workout', {
          message: error instanceof Error ? error.message : String(error),
        });
        setFailed(true);
      });
  };

  return {
    start,
    failed,
    isDisabled: !starter.isReady || starter.isPending,
  };
}
