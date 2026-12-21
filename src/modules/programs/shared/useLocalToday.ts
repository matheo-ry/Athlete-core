import { useEffect, useState } from 'react';

import { onAppResume } from '@/core/native';

import { localToday } from '../model/calendar';

/** Ms hasta la próxima medianoche local (más un segundo de margen). */
function msUntilMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.max(next.getTime() - now.getTime(), 1_000);
}

/**
 * La fecha de hoy en el dispositivo, "AAAA-MM-DD", al día: se vuelve a calcular al
 * volver a la app (por la mañana, tras dejarla abierta toda la noche) y al pasar la
 * medianoche con la app a la vista. Calcularla una sola vez dejaba "Hoy toca" y los
 * días faltados con la fecha de ayer.
 */
export function useLocalToday(): string {
  const [today, setToday] = useState(() => localToday());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      setToday(localToday());
      timer = setTimeout(refresh, msUntilMidnight(new Date()));
    };
    // Sin volver a calcular ahora: el estado inicial ya es de este momento; solo se arma el
    // aviso de la medianoche y el de volver a la app.
    timer = setTimeout(refresh, msUntilMidnight(new Date()));
    const stopResume = onAppResume(refresh);
    return () => {
      clearTimeout(timer);
      stopResume();
    };
  }, []);

  return today;
}
