import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { useProfile } from '@/core/auth';
import { Icon, buttonClassName } from '@/core/ui';
import { useExerciseOptions } from '@/modules/exercises';

import { useSaveActiveWorkout } from '../api/useActiveWorkout';
import { useExerciseSetups } from '../api/useExerciseSetups';
import { useRestControls } from '../api/useRestControls';
import { usePreviousPerformance } from '../api/usePreviousPerformance';
import {
  addSet,
  addWarmupSet,
  changeSet,
  changeWarmupSet,
  copySides,
  removeWarmupSet,
  setDayNote,
  unmarkSet,
} from '../model/active-workout';
import type { ActiveWorkout } from '../model/active-workout';
import { canSkip, skipExercise, unskipExercise } from '../model/exercise-actions';
import {
  ADVANCE_AFTER_COPY_MS,
  ADVANCE_DELAY_MS,
  advanceTarget,
  completesRound,
  groupLabel,
} from '../model/superset-rounds';
import { DayNoteField } from './DayNoteField';
import { ExerciseActions, SkippedNotice } from './ExerciseActions';
import { ExerciseHeader } from './ExerciseHeader';
import { ExerciseNav } from './ExerciseNav';
import { ExerciseSets } from './ExerciseSets';
import { ExerciseStepper } from './ExerciseStepper';
import { ReplaceExercise } from './ReplaceExercise';
import { SetupField } from './SetupField';
import { useExerciseDrafts } from './useExerciseDrafts';
import { WarmupSection } from './WarmupSection';

/** Lo que hay que deslizar, en píxeles, para pasar de ejercicio. */
const SWIPE = 60;

/** Pasar solo al siguiente del grupo, cuando pasen `delay` ms sin tocar nada. */
interface PendingAdvance {
  from: number;
  to: number;
  delay: number;
  /** Cada cambio lo renueva: la cuenta vuelve a empezar. */
  version: number;
}

/**
 * Un ejercicio por pantalla (D-120): su nombre, "Ejercicio 3 de 7" con la
 * barra de ejercicios (hechos, el actual y los que faltan), deslizar al
 * siguiente o al anterior, y sus series. Cada cambio se guarda en el móvil al
 * instante y va a la cola de subida (D-118). En una superserie o un circuito,
 * al acabar la serie pasa al siguiente del grupo (D-121).
 */
export function ExerciseScreen({
  workout,
  position,
}: {
  workout: ActiveWorkout;
  position: number;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const options = useExerciseOptions();
  const save = useSaveActiveWorkout();
  const rest = useRestControls();
  const touchStart = useRef<number | null>(null);
  const [picking, setPicking] = useState(false);
  const wasPicking = useRef(false);
  const [advance, setAdvance] = useState<PendingAdvance | null>(null);
  const exercise = workout.exercises[position - 1];
  const previous = usePreviousPerformance(exercise?.exerciseId ?? '', workout.dayNumber);
  const { setups, saveSetup } = useExerciseSetups();
  const warmupSetsEnabled = useProfile().data?.warmupSetsEnabled ?? false;

  // Al cerrar el buscador de "Cambiar ejercicio" el botón que lo abrió vuelve a
  // existir: el foco regresa a él en vez de caer en el <body>.
  useEffect(() => {
    if (wasPicking.current && !picking) {
      document.querySelector<HTMLElement>('[data-replace-trigger]')?.focus();
    }
    wasPicking.current = picking;
  }, [picking]);

  const instructions = options.byId.get(exercise?.exerciseId ?? '')?.instructions ?? null;
  const currentSetup = setups[exercise?.exerciseId ?? ''] ?? '';
  const { setupDraft, setSetupDraft, noteDraft, setNoteDraft } = useExerciseDrafts(
    exercise,
    currentSetup,
  );

  const now = () => new Date().toISOString();

  useEffect(() => {
    if (advance === null || advance.from !== position) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setAdvance(null);
      void navigate(`?exercise=${String(advance.to)}`, { replace: true });
    }, advance.delay);
    return () => {
      clearTimeout(timer);
    };
  }, [advance, position, navigate]);

  if (exercise === undefined) {
    return null;
  }
  const count = workout.exercises.length;
  const go = (to: number) => {
    if (to >= 1 && to <= count) {
      void navigate(`?exercise=${String(to)}`, { replace: true });
    }
  };
  const nameOf = (id: string) => options.byId.get(id)?.name ?? '…';
  const group = groupLabel(workout, position);

  /** Guarda el cambio, arranca el descanso si acaba la ronda y decide a dónde seguir. */
  const apply = (next: ActiveWorkout, setNumber: number, delay: number) => {
    save.mutate(next);
    rest.afterSet({
      workoutId: workout.id,
      coachSeconds: exercise.restSeconds,
      roundCompleted: completesRound(workout, next, position, setNumber),
    });
    const to = advanceTarget(workout, next, position, setNumber);
    setAdvance((current) =>
      to !== null
        ? { from: position, to, delay, version: (current?.version ?? 0) + 1 }
        : current !== null && current.from === position
          ? { ...current, version: current.version + 1 }
          : current,
    );
  };

  if (picking) {
    return (
      <ReplaceExercise
        workout={workout}
        position={position}
        currentName={nameOf(exercise.exerciseId)}
        measurement={exercise.measurement}
        onClose={() => {
          setPicking(false);
        }}
      />
    );
  }

  return (
    <div
      className="flex flex-col gap-5"
      onTouchStart={(event) => {
        touchStart.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        const end = event.changedTouches[0]?.clientX;
        touchStart.current = null;
        if (start !== null && end !== undefined && Math.abs(end - start) > SWIPE) {
          go(end < start ? position + 1 : position - 1);
        }
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <Link to="?" className={buttonClassName('ghost', '-ml-3 pl-2')}>
          <Icon name="chevronLeft" className="size-5" />
          {t('workouts.workout.toSummary')}
        </Link>
        <p className="eyebrow">{t('workouts.workout.exerciseOf', { number: position, count })}</p>
      </div>
      <ExerciseNav workout={workout} position={position} />
      <ExerciseHeader
        exercise={exercise}
        name={nameOf(exercise.exerciseId)}
        replacesName={
          exercise.replacesExerciseId === null ? null : nameOf(exercise.replacesExerciseId)
        }
        group={group}
        instructions={instructions}
      >
        <SetupField
          exerciseRowId={exercise.id}
          currentSetup={currentSetup}
          draft={setupDraft}
          onDraftChange={setSetupDraft}
          onSave={(setup) => {
            void saveSetup(exercise.exerciseId, setup);
          }}
        />
      </ExerciseHeader>
      {exercise.isSkipped ? (
        <SkippedNotice
          onUndo={() => {
            save.mutate(unskipExercise(workout, position, now()));
          }}
        />
      ) : (
        <>
          <WarmupSection
            exercise={exercise}
            previous={previous}
            enabled={warmupSetsEnabled}
            onAdd={() => {
              save.mutate(addWarmupSet(workout, position, now(), () => crypto.randomUUID()));
            }}
            onChange={(setNumber, patch) => {
              save.mutate(changeWarmupSet(workout, position, setNumber, patch, now()));
            }}
            onCopy={(setNumber, prev) => {
              save.mutate(
                changeWarmupSet(
                  workout,
                  position,
                  setNumber,
                  {
                    weightKg: prev.weightKg,
                    reps: prev.reps,
                    durationSeconds: prev.durationSeconds,
                    distanceMeters: prev.distanceMeters,
                  },
                  now(),
                ),
              );
            }}
            onRemove={(setNumber) => {
              save.mutate(
                removeWarmupSet(workout, position, setNumber, now(), () => crypto.randomUUID()),
              );
            }}
          />
          <ExerciseSets
            exercise={exercise}
            previous={previous}
            sameButton={rest.sameButton}
            onCopy={(number, source) => {
              apply(
                copySides(workout, position, number, source, now()),
                number,
                ADVANCE_AFTER_COPY_MS,
              );
            }}
            onUnmark={(number) => {
              setAdvance(null);
              save.mutate(unmarkSet(workout, position, number, now()));
            }}
            onChange={(number, side, patch) => {
              apply(
                changeSet(workout, position, number, patch, now(), side),
                number,
                ADVANCE_DELAY_MS,
              );
            }}
            onAdd={() => {
              save.mutate(addSet(workout, position, now(), () => crypto.randomUUID()));
            }}
          />
          <ExerciseActions
            canSkip={canSkip(exercise)}
            onReplace={() => {
              setPicking(true);
            }}
            onSkip={() => {
              save.mutate(skipExercise(workout, position, now()));
            }}
          />
        </>
      )}
      <DayNoteField
        exerciseRowId={exercise.id}
        savedNote={exercise.dayNote}
        draft={noteDraft}
        onDraftChange={setNoteDraft}
        onSave={(note) => {
          save.mutate(setDayNote(workout, position, note, now()));
        }}
      />
      <ExerciseStepper position={position} count={count} onGo={go} />
    </div>
  );
}
