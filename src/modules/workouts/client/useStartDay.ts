import { useState } from 'react';
import { useNavigate } from 'react-router';

import { logger, errorName } from '@/core/lib';
import type { ProgramBlock, ProgramDay } from '@/modules/programs';

import { MissingExerciseInfoError, useStartWorkout } from '../api/useStartWorkout';

/**
 * "Iniciar entreno" desde el inicio o desde "Entreno": lo crea y abre la
 * pantalla del entreno. Si no se puede guardar, `failed` lo dice para que la
 * pantalla enseñe un aviso, en vez de que el botón vuelva sin más.
 * `replace`: desde "Entreno" la pantalla de empezar no queda en el historial.
 */
export function useStartDay({ replace }: { replace: boolean }) {
  const navigate = useNavigate();
  const starter = useStartWorkout();
  const [failure, setFailure] = useState<'generic' | 'missingInfo' | null>(null);

  const start = (programId: string, block: ProgramBlock, day: ProgramDay) => {
    setFailure(null);
    starter
      .start(programId, block, day)
      .then((workout) => {
        if (workout !== null) {
          void navigate('/client/workout', { replace });
        }
      })
      .catch((error: unknown) => {
        if (error instanceof MissingExerciseInfoError) {
          // Sin red y sin la información de algún ejercicio: se avisa para reintentar con conexión.
          setFailure('missingInfo');
          return;
        }
        logger.error('Could not start the workout', {
          errorName: errorName(error),
        });
        setFailure('generic');
      });
  };

  return {
    start,
    failed: failure !== null,
    /** La clave del aviso a enseñar cuando `failed`. */
    errorKey:
      failure === 'missingInfo' ? 'workouts.today.startMissingInfo' : 'workouts.today.startError',
    isDisabled: !starter.isReady || starter.isPending,
  };
}
