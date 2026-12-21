import type { ReactNode } from 'react';

import { Card, ErrorState, Spinner } from '@/core/ui';

interface SummarySectionProps {
  title: string;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  children: ReactNode;
}

/**
 * Una sección del resumen con sus cuatro estados (cargando, error, vacío y con datos; el
 * vacío lo pinta quien la usa dentro de `children`). Cada sección es independiente: si una
 * falla, las demás se siguen viendo (D-fase7-10).
 */
export function SummarySection({
  title,
  isPending,
  isError,
  onRetry,
  children,
}: SummarySectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <Card>
        {isPending ? (
          <Spinner />
        ) : isError ? (
          <ErrorState onRetry={onRetry} className="py-4" />
        ) : (
          children
        )}
      </Card>
    </section>
  );
}
