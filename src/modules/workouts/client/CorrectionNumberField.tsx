import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { WeightUnit } from '@/core/lib';
import { FIELD_LABEL_CLASS, fieldClassName } from '@/core/ui';

import { parseCorrectionInput } from '../model/workout-correction';
import type { CorrectionField } from '../model/workout-correction';

interface CorrectionNumberFieldProps {
  field: CorrectionField;
  label: string;
  /** Lo que se ve al abrir, ya en la unidad del cliente. */
  initial: string;
  unit: WeightUnit;
  placeholder?: string;
  onChange: (value: number | null) => void;
}

/**
 * Un número de una serie al corregir (D-124): con su etiqueta, 44 px de alto
 * y 16 px de letra (con menos, iOS amplía la pantalla al escribir). El texto
 * se guarda tal cual mientras se escribe ("80," o "80.") y solo se avisa del
 * cambio cuando es un número válido.
 */
export function CorrectionNumberField({
  field,
  label,
  initial,
  unit,
  placeholder,
  onChange,
}: CorrectionNumberFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const errorId = `${id}-error`;
  const [text, setText] = useState(initial);
  const [isInvalid, setIsInvalid] = useState(false);

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={FIELD_LABEL_CLASS}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={field === 'reps' ? 'numeric' : 'decimal'}
        value={text}
        placeholder={placeholder}
        aria-invalid={isInvalid ? true : undefined}
        aria-describedby={isInvalid ? errorId : undefined}
        className={fieldClassName(isInvalid, 'numeric min-h-11 px-3')}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const parsed = parseCorrectionInput(field, next, unit);
          setIsInvalid(!parsed.ok);
          if (parsed.ok) {
            onChange(parsed.value);
          }
        }}
      />
      {isInvalid ? (
        <p id={errorId} className="text-danger text-sm">
          {t('workouts.history.invalidNumber')}
        </p>
      ) : null}
    </div>
  );
}
